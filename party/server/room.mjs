// POP PARTY · sala ao vivo (um Durable Object por código de 4 letras).
// Quem conecta: o telão (role=tv), o painel do professor (role=prof) e os celulares dos alunos (role=player).
// O telão cria a sala com uma chave secreta; só quem tem a chave (telão e professor) manda comandos.
// O servidor é o juiz: guarda jogadores, roda a física do Rei da Arena e manda o resultado para todos.
// Modo celular (app Bike Pop Race): não há telão. Um celular cria a sala (role=player&host=1&key=…), vira o
// anfitrião (manda os comandos) e todos os celulares recebem a animação do lance para desenhar o 3D.
// Sem banco: o estado vive na memória da sala.
//
// Cliente → servidor
//   celular: join{name,char,cor,acc} · ready{v} · aim{angle,power} · ping{t}
//   telão/professor: cmd{do:'bot+'|'bot-'|'kick'|'start'|'skip'|'pause'|'resume'|'lobby', id?} · ping{t}
// Servidor → cliente
//   you{id,role} · state{...} · play{round,R,aims,frames,events,dur} · err{code,msg} · kicked · pong{t}
import {ARENA,startPositions,simulateRound,ranking,PREMIO,botAim,arenaR0,RODADAS_MAX} from '../src/arena-rules.js';

export const MAX_PLAYERS=34, MAX_CELULAR=12;
export const CODE_RE=/^[A-HJ-NP-Z2-9]{4}$/;
const KEY_RE=/^[A-Za-z0-9]{16,40}$/, PID_RE=/^[a-z0-9]{8,24}$/, COR_RE=/^#[0-9a-fA-F]{6}$/;
export const CHARS=['pipo','lumi','zap','mel','tuco','nina','rex','bolt'];
const CHAR_COR={pipo:'#ff3fa4',lumi:'#35e0ff',zap:'#ffd84a',mel:'#b57bff',tuco:'#7dff6b',nina:'#ff8a3d',rex:'#5a8cff',bolt:'#3dffc8'};
const CHAR_ACC={pipo:'bone',lumi:'fone',zap:'oculos',mel:'faixa',tuco:'nenhum',nina:'coroa',rex:'oculos',bolt:'bone'};
export const ACCS=['nenhum','bone','fone','oculos','faixa','coroa'];
const BOT_NOMES=['Ana','Bruno','Carla','Diego','Elisa','Fábio','Gabi','Hugo','Isa','João','Karen','Leo','Marta','Nico','Otávio','Paula','Rafa','Sofia','Téo','Vivi','Bia','Caio','Duda','Enzo','Flávia','Gustavo','Helena','Igor','Júlia','Lara','Mateus','Nanda','Pedro','Rita','Samuel'];
// Tempos (ms). Em teste a sala roda mais rápido (fast).
export const TEMPO={intro:8000,contagem:3600,mira:ARENA.tempoMira*1000,folgaLance:2600,encolhe:1600};

export function cleanName(v){return String(v??'').replace(/[\u0000-\u001f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,14)||'Jogador'}
const num=(v,lo,hi,d)=>{v=Number(v);return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d};
const r2=v=>Math.round(v*100)/100;

export class Party{
 constructor(state,env){this.state=state;this.fast=Number(env?.PARTY_FAST)||1;this.key=null;this.conns=new Set();this.players=new Map();this.kicked=new Set();
  this.mode='telao';this.hostPid=null;this.phase='lobby';this.round=0;this.R=ARENA.raio0;this.aims={};this.timer=null;this.paused=null;this.result=null;this.lastPlay=null;this.botSeq=0}
 // Cloudflare: transforma o pedido em WebSocket e entrega para attach().
 async fetch(req){const url=new URL(req.url);
  if(req.headers.get('upgrade')!=='websocket')return new Response('use websocket',{status:426});
  if(!this.key&&this.state?.storage){this.key=await this.state.storage.get('key')||null;if(this.key){this.mode=await this.state.storage.get('mode')||'telao';this.hostPid=await this.state.storage.get('host')||null}}
  const pair=new WebSocketPair();const [client,server]=Object.values(pair);server.accept();
  this.attach(server,Object.fromEntries(url.searchParams));return new Response(null,{status:101,webSocket:client})}
 send(ws,o){try{ws.send(typeof o==='string'?o:JSON.stringify(o))}catch(e){}}
 fail(ws,code,msg){this.send(ws,{type:'err',code,msg,fatal:true});try{ws.close(4000,code)}catch(e){}}
 attach(ws,q){const role=['tv','prof','player'].includes(q.role)?q.role:'player';
  if(role!=='player'){
   if(!KEY_RE.test(q.key||''))return this.fail(ws,'chave','Chave da sala inválida.');
   if(!this.key){if(role!=='tv')return this.fail(ws,'sem-sala','Abra a sala no telão primeiro.');this.key=q.key;this.state?.storage?.put('key',q.key)}
   else if(q.key!==this.key)return this.fail(ws,'ocupada','Este código já está em uso por outro telão.');
   if([...this.conns].filter(c=>c.role!=='player').length>=6)return this.fail(ws,'cheio','Muitos telões e painéis abertos nesta sala.')}
  let admin=role!=='player';
  if(role==='player'){
   if(!PID_RE.test(q.pid||''))return this.fail(ws,'pid','Recarregue a página.');
   if(q.host==='1'){if(!KEY_RE.test(q.key||''))return this.fail(ws,'chave','Chave da sala inválida.');
    if(!this.key){this.key=q.key;this.mode='celular';this.hostPid=q.pid;this.state?.storage?.put({key:q.key,mode:'celular',host:q.pid})}
    else if(q.key!==this.key)return this.fail(ws,'ocupada','Este código já está em uso.');
    admin=true}
   if(!this.key)return this.fail(ws,'sem-sala','Sala não encontrada. Confira o código.');
   if(this.kicked.has(q.pid))return this.fail(ws,'removido',this.mode==='celular'?'Quem criou a sala tirou você.':'O professor tirou você desta sala.')}
  const c={ws,role,admin,pid:role==='player'?q.pid:null};this.conns.add(c);
  ws.addEventListener('message',e=>this.onMsg(c,e.data));
  const bye=()=>this.onClose(c);ws.addEventListener('close',bye);ws.addEventListener('error',bye);
  const p=c.pid&&this.players.get(c.pid);if(p){p.on=true;this.broadcast()}
  this.send(ws,{type:'you',id:c.pid,role,admin,mode:this.mode});this.send(ws,this.stateMsg());
  if(this.lastPlay&&this.phase==='play'&&(role!=='player'||this.mode==='celular'))this.send(ws,this.lastPlay)}
 onClose(c){if(!this.conns.delete(c))return;
  if(c.pid&&![...this.conns].some(o=>o.pid===c.pid)){const p=this.players.get(c.pid);if(p){p.on=false;
   if(this.phase==='lobby'&&!p.ready){this.players.delete(c.pid)}this.broadcast()}}}
 onMsg(c,raw){if(typeof raw!=='string'||raw.length>3000)return;let m;try{m=JSON.parse(raw)}catch(e){return}
  if(m.type==='ping')return this.send(c.ws,{type:'pong',t:m.t});
  if(m.type==='cmd'&&(c.admin||this.semAnfitriao(c)))return this.cmd(c,m);
  if(c.role==='player')return this.playerMsg(c,m)}
 // Modo celular: se o anfitrião saiu, qualquer celular pode comandar.
 semAnfitriao(c){return this.mode==='celular'&&c.role==='player'&&![...this.conns].some(o=>o.admin&&o.ws!==c.ws)}
 max(){return this.mode==='celular'?MAX_CELULAR:MAX_PLAYERS}
 playerMsg(c,m){let p=this.players.get(c.pid);
  if(m.type==='join'){
   if(!p){if(this.players.size>=this.max())return this.send(c.ws,{type:'err',code:'cheia',msg:`Sala cheia (${this.max()} jogadores).`,fatal:true});
    p={id:c.pid,bot:false,ready:false,on:true,coins:0,inGame:false,alive:false,x:0,z:0,outAt:0};this.players.set(c.pid,p)}
   const locked=p.inGame&&this.phase!=='lobby'&&this.phase!=='end';
   p.name=cleanName(m.name);
   if(!locked){p.char=CHARS.includes(m.char)?m.char:p.char||CHARS[this.players.size%8];p.cor=COR_RE.test(m.cor||'')?m.cor.toLowerCase():p.cor||CHAR_COR[p.char];p.acc=ACCS.includes(m.acc)?m.acc:p.acc||CHAR_ACC[p.char]}
   return this.broadcast()}
  if(!p)return;
  if(m.type==='ready'&&(this.phase==='lobby'||this.phase==='end'||!p.inGame)){p.ready=!!m.v;return this.broadcast()}
  if(m.type==='aim'&&this.phase==='aim'&&p.inGame&&p.alive&&!this.aims[p.id]){
   this.aims[p.id]={angle:num(m.angle,-10,10,0),power:num(m.power,0,1,0)};p.aimed=true;
   if(this.alive().every(q=>this.aims[q.id]||!q.on))return this.resolve();
   return this.broadcast()}}
 cmd(c,m){const d=m.do;
  if(d==='bot+'){if(this.players.size>=this.max())return this.send(c.ws,{type:'err',msg:`Limite de ${this.max()} jogadores.`});
   const n=Math.min(this.max()-this.players.size,num(m.n,1,MAX_PLAYERS,1));for(let i=0;i<n;i++)this.addBot();return this.broadcast()}
  if(d==='bot-'){const b=[...this.players.values()].reverse().find(p=>p.bot&&!(p.inGame&&this.inMatch()));if(b)this.players.delete(b.id);return this.broadcast()}
  if(d==='kick'){const p=this.players.get(m.id);if(!p||p.id===c.pid)return;this.players.delete(p.id);
   if(!p.bot){this.kicked.add(p.id);for(const o of [...this.conns])if(o.pid===p.id){this.send(o.ws,{type:'kicked'});try{o.ws.close(4001,'kicked')}catch(e){}this.conns.delete(o)}}
   if(this.phase==='aim'&&this.alive().every(q=>this.aims[q.id]||!q.on))return this.resolve();
   if(this.inMatch()&&this.alive().length<=1&&this.phase!=='play')return this.end();
   return this.broadcast()}
  if(d==='start'&&(this.phase==='lobby'||this.phase==='end'))return this.startMatch(c);
  if(d==='skip'&&this.phase==='intro'&&!this.paused)return this.countdown();
  if(d==='pause'&&this.inMatch()&&!this.paused){if(this.timer){clearTimeout(this.timer.h);this.paused={fn:this.timer.fn,left:Math.max(0,this.timer.at-Date.now())};this.timer=null}else this.paused={fn:null,left:0};return this.broadcast()}
  if(d==='resume'&&this.paused){const p=this.paused;this.paused=null;if(p.fn)this.sched(p.left,p.fn);return this.broadcast()}
  if(d==='lobby'){this.stop();this.phase='lobby';this.result=null;for(const p of this.players.values()){p.inGame=false;p.alive=false;p.aimed=false}return this.broadcast()}}
 addBot(){const usados=new Set([...this.players.values()].map(p=>p.name));const livres=BOT_NOMES.filter(n=>!usados.has(n));
  const name=livres.length?livres[Math.floor(Math.random()*livres.length)]:'Bot '+(++this.botSeq);
  const id='bot'+(++this.botSeq)+Math.random().toString(36).slice(2,6),ch=CHARS[(this.players.size+this.botSeq)%8];
  this.players.set(id,{id,bot:true,name,char:ch,cor:CHAR_COR[ch],acc:CHAR_ACC[ch],ready:true,on:true,coins:0,inGame:false,alive:false,x:0,z:0,outAt:0})}
 inMatch(){return ['intro','countdown','aim','play','shrink'].includes(this.phase)}
 inGame(){return [...this.players.values()].filter(p=>p.inGame)}
 alive(){return this.inGame().filter(p=>p.alive)}
 sched(ms,fn){this.stop();const at=Date.now()+ms/this.fast;this.timer={fn,at,h:setTimeout(()=>{this.timer=null;fn.call(this)},ms/this.fast)}}
 stop(){if(this.timer)clearTimeout(this.timer.h);this.timer=null;this.paused=null}
 startMatch(c){const ps=[...this.players.values()].filter(p=>(p.bot||p.ready)&&p.on);
  if(ps.length<2)return this.send(c.ws,{type:'err',msg:'Precisa de pelo menos 2 jogadores prontos (alunos ou virtuais).'});
  for(const p of this.players.values()){p.inGame=false;p.alive=false;p.aimed=false}
  this.R=arenaR0(ps.length);const pos=startPositions(ps.length,this.R);
  ps.forEach((p,i)=>{p.inGame=true;p.alive=true;p.outAt=0;p.x=r2(pos[i].x);p.z=r2(pos[i].z)});
  this.round=0;this.result=null;this.lastPlay=null;this.phase='intro';this.sched(TEMPO.intro,this.countdown);this.broadcast()}
 countdown(){this.phase='countdown';this.sched(TEMPO.contagem,this.nextRound);this.broadcast()}
 nextRound(){this.round++;this.phase='aim';this.aims={};const al=this.alive();
  for(const p of this.inGame())p.aimed=false;
  for(const b of al)if(b.bot){this.aims[b.id]=botAim(b,al,this.R);b.aimed=true}
  this.sched(TEMPO.mira,this.resolve);this.broadcast()}
 resolve(){if(this.phase!=='aim')return;this.stop();this.phase='play';const al=this.alive();
  const bodies=al.map(p=>({id:p.id,x:p.x,z:p.z,vx:0,vz:0,m:1,out:false}));
  for(const p of al)if(!this.aims[p.id])this.aims[p.id]={angle:Math.atan2(-p.z,-p.x),power:0};
  const sim=simulateRound(bodies,this.aims,this.R);
  for(const b of bodies){const p=this.players.get(b.id);if(!p)continue;p.x=r2(b.x);p.z=r2(b.z);if(b.out){p.alive=false;p.outAt=this.round*100+b.outT}}
  const ids=bodies.map(b=>b.id);
  const aims={};for(const id of ids)aims[id]={angle:r2(this.aims[id].angle),power:r2(this.aims[id].power)};
  const play={type:'play',round:this.round,R:this.R,ids,aims,dur:r2(sim.dur),
   frames:sim.frames.map(f=>[r2(f.t),...f.b.map(([x,z,o])=>[r2(x),r2(z),o])]),
   events:sim.events.map(e=>e.type==='hit'?{type:'hit',t:r2(e.t),a:e.a,b:e.b,force:r2(e.force),x:r2(e.x),z:r2(e.z)}:{type:'out',t:r2(e.t),id:e.id,x:r2(e.x),z:r2(e.z),vx:r2(e.vx),vz:r2(e.vz)})};
  this.lastPlay=JSON.stringify(play);
  // Telões recebem a animação inteira; celulares só quem caiu.
  const outs=play.events.filter(e=>e.type==='out').map(e=>e.id);
  for(const c of this.conns)this.send(c.ws,c.role==='player'&&this.mode!=='celular'?{type:'play',round:this.round,outs,dur:play.dur}:this.lastPlay);
  const decisivo=outs.length&&this.alive().length<=1;
  this.sched(sim.dur*1000+TEMPO.folgaLance+(decisivo?1500:0),this.afterPlay);this.broadcast()}
 afterPlay(){const al=this.alive();if(al.length<=1||this.round>=RODADAS_MAX)return this.end();
  this.phase='shrink';this.R=r2(Math.max(ARENA.raioMin,this.R*ARENA.encolhe));
  for(const p of al){const d=Math.hypot(p.x,p.z),lim=this.R-ARENA.raioBoneco*.6;if(d>lim){p.x=r2(p.x*lim/d);p.z=r2(p.z*lim/d)}}
  this.sched(TEMPO.encolhe,this.nextRound);this.broadcast()}
 end(){this.stop();this.phase='end';const rk=ranking(this.inGame());
  this.result=rk.map((p,i)=>{const prize=PREMIO[i]||0;p.coins+=prize;return {id:p.id,pos:i+1,prize,round:p.alive?0:Math.floor(p.outAt/100)}});
  this.broadcast()}
 stateMsg(){return {type:'state',mode:this.mode,host:this.hostPid,phase:this.phase,round:this.round,R:this.R,paused:!!this.paused,max:this.max(),
  left:this.paused?this.paused.left*this.fast:this.timer?Math.max(0,(this.timer.at-Date.now())*this.fast):0,
  players:[...this.players.values()].map(p=>({id:p.id,name:p.name,char:p.char,cor:p.cor,acc:p.acc,bot:p.bot,ready:p.ready,on:p.on,coins:p.coins,inGame:p.inGame,alive:p.alive,aimed:!!p.aimed,x:p.x,z:p.z})),
  result:this.result}}
 broadcast(){const s=JSON.stringify(this.stateMsg());for(const c of this.conns)this.send(c.ws,s)}
}
