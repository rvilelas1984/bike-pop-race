// POP PARTY · modo celular (9:16), dentro do app Bike Pop Race e na web (/jogo).
// Tudo acontece na tela do celular: o 3D da arena e o controle de estilingue.
// Contra jogadores virtuais roda sem internet (a mesma sala do servidor roda dentro do celular).
// Com amigos: um celular cria a sala (código de 4 letras) e os outros entram; cada um vê o 3D no seu celular.
import * as THREE from 'three';
import {ROSTER,CORES,ACESSORIOS,makeChar,animChar,setAnim} from './chars.js';
import {ARENA} from './arena-rules.js';
import {connect,wsBase,CODE_RE,esc,SERVIDOR} from './net.js';
import {Party} from '../server/room.mjs';
import {createScene} from './scene.js';

const $=id=>document.getElementById(id);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const NO_APP=!!window.BikePopRace,ARQUIVO=location.protocol==='file:';
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',KEY_CH='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',PID_CH='abcdefghijkmnpqrstuvwxyz23456789';
const rnd=(n,ch)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>ch[b%ch.length]).join('');
let nomeRace='';try{nomeRace=JSON.parse(localStorage.getItem('bpr.name')||'""')}catch(e){}
const perfil={name:store.get('pp_nome')||nomeRace||'',char:store.get('pp_char')||'pipo',cor:store.get('pp_cor')||'',acc:store.get('pp_acc')||''};
if(!ROSTER.some(r=>r.id===perfil.char))perfil.char='pipo';
const def=c=>ROSTER.find(r=>r.id===(c||perfil.char))||ROSTER[0];
if(!perfil.cor)perfil.cor=def().cor;if(!perfil.acc)perfil.acc=def().acc;
let nBots=+store.get('pp_bots')||5;

// ===== 3D =====
const C=createScene($('gl'));const {renderer,scene,camera}=C;
const QS=[{px:1.5,sh:true},{px:1.1,sh:false},{px:.8,sh:false}];let qi=0,fpsAvg=60,slowT=0;
function resize(){const w=innerWidth,h=innerHeight;C.sun.castShadow=QS[qi].sh;renderer.setPixelRatio(Math.min(QS[qi].px,devicePixelRatio));renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<.8?52:42;camera.updateProjectionMatrix()}
addEventListener('resize',resize);
const CHS=1.25;
const P=new Map();let menuMeshes=[];const meRing=new THREE.Mesh(new THREE.TorusGeometry(.95,.07,8,40).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff}));meRing.visible=false;scene.add(meRing);
function buildMesh(p){if(p.mesh)scene.remove(p.mesh);const m=makeChar(def(p.s.char),{cor:p.s.cor,acc:p.s.acc});m.scale.setScalar(CHS);if(p.mesh){m.position.copy(p.mesh.position);m.rotation.copy(p.mesh.rotation)}p.mesh=m;p.look=p.s.char+p.s.cor+p.s.acc;scene.add(m)}
const emJogo=()=>[...P.values()].filter(p=>p.s.inGame);const vivos=()=>emJogo().filter(p=>!p.dead);
function limparJogadores(){for(const p of P.values())scene.remove(p.mesh);P.clear();meRing.visible=false;clearArrows();C.conf.visible=false}

// ===== Telas =====
let tela='';
function show(id){tela=id;for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!==id;$('labels').hidden=!(id==='lobby'||id==='hud');if(id==='home'||id==='pick')menuOn();else menuOff()}
let toastT=null;function toast(t,ms=3000){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),ms)}
$('voltarRace').hidden=!ARQUIVO;
function paintHome(){$('hNome').value=perfil.name;$('hAv').style.background=perfil.cor;$('hAv').textContent=def().nome[0];$('hChar').textContent=def().nome;
 $('nbots').innerHTML=[3,5,7,11].map(n=>`<button class="chip ${n===nBots?'on':''}" data-bots="${n}">${n}</button>`).join('')}
function nomeOk(){const n=$('hNome').value.replace(/\s+/g,' ').trim();if(n.length<2){toast('Digite seu nome (pelo menos 2 letras).');$('hNome').focus();return false}perfil.name=n.slice(0,14);store.set('pp_nome',perfil.name);return true}
// ----- personagem -----
const prevGrp={};
function paintPick(){
 $('pkChars').innerHTML=ROSTER.map(r=>`<button class="ch ${perfil.char===r.id?'on':''}" data-char="${r.id}" style="--c:${r.cor}"><span>${r.nome[0]}</span>${r.nome}</button>`).join('');
 $('pkCores').innerHTML=CORES.map(c=>`<button class="cor ${perfil.cor===c?'on':''}" data-cor="${c}" style="background:${c}" aria-label="cor"></button>`).join('');
 $('pkAcc').innerHTML=ACESSORIOS.map(([k,t])=>`<button class="acc ${perfil.acc===k?'on':''}" data-acc="${k}">${t}</button>`).join('');
 $('pkNome').textContent=def().nome+' · '+def().desc;menuOn()}
function salvarPerfil(){store.set('pp_char',perfil.char);store.set('pp_cor',perfil.cor);store.set('pp_acc',perfil.acc);if(net&&S?.phase==='lobby')net.send({type:'join',...perfil,ready:true})}
// ----- menu 3D: seu personagem e a turma dançando -----
function menuOn(){menuOff();const eu=makeChar(def(),{cor:perfil.cor,acc:perfil.acc});eu.scale.setScalar(1.5);eu.position.set(0,0,1.2);setAnim(eu,'dance');scene.add(eu);menuMeshes.push(eu);
 ROSTER.filter(r=>r.id!==perfil.char).slice(0,6).forEach((r,i)=>{const m=makeChar(r);m.scale.setScalar(1.1);const a=-Math.PI*.85+i/5*Math.PI*.7;m.position.set(Math.cos(a)*4.2,0,Math.sin(a)*4.2+1);m.rotation.y=Math.atan2(-m.position.x,4-m.position.z)*.6;setAnim(m,['wave','dance','cheer'][i%3]);scene.add(m);menuMeshes.push(m)});
 for(const p of P.values())p.mesh.visible=false}
function menuOff(){for(const m of menuMeshes)scene.remove(m);menuMeshes=[]}

// ===== Conexão (internet) ou sala dentro do celular (contra virtuais) =====
let net=null,S=null,pid=null,admin=false,local=false,sala=null;
function sair(){for(const id of ['res','intro','aim','hWait','cd'])$(id).hidden=true;clearTimeout(G.resT);clearTimeout(G.cdT);if(net)net.close();net=null;S=null;local=false;limparJogadores();prevPhase='';G.phase='';$('net').hidden=true;show('home');paintHome()}
function jogarLocal(){if(!nomeOk())return;sair();local=true;pid='eu'+rnd(8,PID_CH);sala={code:'',key:rnd(24,KEY_CH)};
 const room=new Party(null,{});const ws={l:{},addEventListener(t,f){(this.l[t]||=[]).push(f)},send:s=>setTimeout(()=>{if(net===con)onMsg(JSON.parse(s))},0),close(){}};
 room.attach(ws,{role:'player',pid,host:'1',key:sala.key});
 const emit=(t,d)=>{for(const f of ws.l[t]||[])f({data:d})};
 const con={send:o=>{setTimeout(()=>emit('message',JSON.stringify(o)),0);return true},close(){room.stop();emit('close')}};net=con;
 net.send({type:'join',...perfil});net.send({type:'ready',v:true});net.send({type:'cmd',do:'bot+',n:nBots});net.send({type:'cmd',do:'start'});show('hud')}
function criarSala(){if(!nomeOk())return;sair();sala={code:rnd(4,CODE_CH),key:rnd(24,KEY_CH)};pid=pidDe(sala.code);abrir(`host=1&key=${sala.key}`)}
function entrarSala(code){if(!nomeOk())return;code=(code||'').toUpperCase().trim();if(!CODE_RE.test(code)){toast('O código tem 4 letras/números.');return}sair();sala={code};pid=pidDe(code);abrir('')}
function pidDe(code){let p=store.get('pp_pid_'+code);if(!/^[a-z0-9]{8,24}$/.test(p||'')){p=rnd(12,PID_CH);store.set('pp_pid_'+code,p)}return p}
function abrir(extra){show('lobby');$('lCode').textContent=sala.code;paintLobby();
 let con=null;con=connect(`${wsBase()}/ws/${sala.code}?role=player&pid=${pid}${extra?'&'+extra:''}`,{onMsg:m=>{if(con&&net===con)onMsg(m)},onStatus:st=>{if(!con||net!==con)return;
  $('net').hidden=st==='on'||st==='fim';$('net').textContent=st==='wait'?'Conectando…':'Sem internet — tentando de novo…';
  if(st==='on'){net.send({type:'join',...perfil});if(!S||S.phase==='lobby'||S.phase==='end')net.send({type:'ready',v:true})}}});net=con}
const cmd=(d,x={})=>net&&net.send({type:'cmd',do:d,...x});
function onMsg(m){
 if(m.type==='you'){admin=m.admin;return}
 if(m.type==='kicked'){sair();toast('Quem criou a sala tirou você.',4000);return}
 if(m.type==='err'){if(m.code==='ocupada'&&sala?.key){criarSala();return}if(m.fatal){sair();toast(m.msg,4500);return}return toast(m.msg)}
 if(m.type==='state')return onState(m);
 if(m.type==='play')return onPlay(m)}

// ===== Estado da sala =====
let prevPhase='',prevRound=0;const G={phase:'',aimEnd:0,introEnd:0,play:null,t:0,ei:0,slow:1,slowT:null,focus:null,revealT:0,sent:false};
const eu=()=>P.get(pid);
function onState(s){S=s;const ids=new Set(s.players.map(p=>p.id));
 for(const [id,p] of P)if(!ids.has(id)){scene.remove(p.mesh);P.delete(id)}
 for(const sp of s.players){let p=P.get(sp.id);if(!p){p={s:sp,x:sp.x,z:sp.z,dead:false};P.set(sp.id,p);buildMesh(p);p.mesh.position.set((Math.random()-.5)*3,0,6);setAnim(p.mesh,'wave');if(tela==='lobby')sfx('join')}
  else{p.s=sp;if(p.look!==sp.char+sp.cor+sp.acc)buildMesh(p)}}
 const ph=s.phase,novo=ph!==prevPhase||(ph==='aim'&&s.round!==prevRound);prevPhase=ph;prevRound=s.round;
 if(novo)enterPhase(ph,s);
 if(ph==='aim')G.aimEnd=performance.now()+s.left;if(ph==='intro')G.introEnd=performance.now()+s.left;
 if(tela==='lobby')paintLobby();if(tela==='hud')paintHud()}
function enterPhase(ph,s){const me=eu();
 if(ph==='lobby'){C.conf.visible=false;clearArrows();G.phase='';for(const p of P.values()){p.dead=false;p.fall=null;p.mesh.visible=true}if(!local){show('lobby');cam='lobby'}return}
 if(['intro','countdown','aim','shrink','play'].includes(ph)&&(ph==='intro'||tela!=='hud')){C.conf.visible=false;C.setArenaR(s.R);RT=s.R;
  for(const p of P.values()){p.fall=null;p.dead=p.s.inGame&&!p.s.alive;p.mesh.visible=p.s.inGame&&!p.dead;p.x=p.s.x;p.z=p.s.z;p.mesh.position.set(p.x,0,p.z);p.mesh.rotation.y=Math.atan2(-p.x,-p.z);setAnim(p.mesh,'idle')}}
 if(ph==='intro'){show('hud');cam='aim';$('res').hidden=true;clearTimeout(G.resT);$('intro').hidden=false;$('iGo').hidden=!(admin||local);sfx('whoosh');paintHud();return}
 $('intro').hidden=true;$('res').hidden=true;
 if(ph==='countdown'){show('hud');cam='aim';countdown();return}
 if(ph==='aim'){show('hud');cam='aim';G.phase='aim';G.sent=false;clearArrows();C.setArenaR(s.R);RT=s.R;
  for(const p of vivos()){p.x=p.s.x;p.z=p.s.z;p.ax=p.x;p.az=p.z;setAnim(p.mesh,'aim')}
  banner('Rodada '+s.round,me?.alive?'Puxe para trás e solte!':'Torça pelos colegas!',1500);if(me?.alive)vib(40);mira.reset();return}
 if(ph==='shrink'){show('hud');G.phase='shrink';RT=s.R;banner('A arena encolheu!','',1200);sfx('shrink');for(const p of vivos())setAnim(p.mesh,'idle');return}
 if(ph==='play'){show('hud');return}
 if(ph==='end')return fim(s.result)}

// ===== Lance (animação calculada pela sala) =====
// Seta grossa (bem visível na tela pequena)
function seta(angle,x,z,len,color){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.92,depthTest:false});
 const haste=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.1,len-1.2),.14,.5),m);haste.position.x=Math.max(.1,len-1.2)/2;
 const ponta=new THREE.Mesh(new THREE.ConeGeometry(.85,1.25,16).rotateZ(-Math.PI/2),m);ponta.position.x=len-.62;g.add(haste,ponta);
 g.position.set(x,.45,z);g.rotation.y=-angle;g.renderOrder=5;haste.renderOrder=5;ponta.renderOrder=5;return g}
const arrows=[];function clearArrows(){for(const a of arrows)scene.remove(a);arrows.length=0}
function onPlay(m){if(!m.frames)return;show('hud');mira.esconde();G.play=m;G.phase='reveal';G.revealT=1;G.t=0;G.ei=0;G.slow=1;G.slowT=null;cam='aim';
 for(const id of m.ids){const p=P.get(id);if(p&&p.ax==null){p.ax=p.x;p.az=p.z}}
 m.frames.unshift([0,...m.ids.map(id=>{const p=P.get(id);return [p?.ax??0,p?.az??0,0]})]);
 clearArrows();for(const id of m.ids){const p=P.get(id),a=m.aims[id];if(!p||!a||a.power<=.01)continue;
  const ar=seta(a.angle,p.ax,p.az,1.2+a.power*4.5,new THREE.Color(p.s.cor));scene.add(ar);arrows.push(ar)}
 banner('LANÇAR!','',800);sfx('whoosh')}
function playStep(dt){const m=G.play;if(!m)return;
 if(G.phase==='reveal'){G.revealT-=dt;if(G.revealT<=0){G.phase='go';cam='go';clearArrows();sfx('launch');for(const id of m.ids){const p=P.get(id);p&&setAnim(p.mesh,'fly')}}return}
 if(G.phase!=='go')return;
 G.t+=dt*G.slow;const F=m.frames;let i=0;while(i<F.length-2&&F[i+1][0]<=G.t)i++;
 const a=F[i],b=F[Math.min(i+1,F.length-1)],k=b[0]>a[0]?Math.min(1,(G.t-a[0])/(b[0]-a[0])):1;
 m.ids.forEach((id,j)=>{const p=P.get(id);if(!p||p.fall||p.dead)return;const A=a[j+1],B=b[j+1];const nx=A[0]+(B[0]-A[0])*k,nz=A[1]+(B[1]-A[1])*k;
  const dx=nx-p.x,dz=nz-p.z;if(dx*dx+dz*dz>1e-5)p.mesh.rotation.y=Math.atan2(dx,dz);p.x=nx;p.z=nz});
 while(G.ei<m.events.length&&m.events[G.ei].t<=G.t){const e=m.events[G.ei++];
  if(e.type==='hit'){C.burst(e.x,1,e.z,0xffd84a,Math.min(24,8+e.force*2),4+e.force*.4);sfx('hit');for(const id of [e.a,e.b]){const p=P.get(id);p&&setAnim(p.mesh,'hit')}if(e.a===pid||e.b===pid)vib(30)}
  if(e.type==='out'){const p=P.get(e.id);if(!p)continue;p.x=e.x;p.z=e.z;p.dead=true;p.fall={vx:e.vx,vz:e.vz,vy:2};setAnim(p.mesh,'fall');sfx('fall');
   feed(e.id===pid?'💥 Você caiu!':'💥 '+p.s.name+' caiu!');if(e.id===pid)vib([80,60,200]);
   if(vivos().length<=2){G.slow=.3;G.focus=p;G.slowT=1.3;cam='focus'}paintHud()}}
 if(G.slowT!=null){G.slowT-=dt;if(G.slowT<=0){G.slow=1;G.slowT=null;cam='go'}}
 if(G.t>=m.dur+.5){G.phase='settle';G.slow=1;G.slowT=null;cam='aim';for(const p of vivos())setAnim(p.mesh,'idle')}}
function fim(result){G.phase='end';clearArrows();mira.esconde();if(!result?.length)return;const w=P.get(result[0].id);if(!w)return;
 G.focus=w;cam='win';if(w.dead||w.fall){w.dead=false;w.fall=null;w.x=0;w.z=0;w.mesh.position.set(0,0,0)}w.mesh.visible=true;setAnim(w.mesh,'cheer');
 for(const r of result.slice(1)){const p=P.get(r.id);if(p&&p.mesh.visible&&!p.fall)setAnim(p.mesh,'sad')}
 C.confetti(V(w.x,0,w.z));sfx('win');const minha=result.find(r=>r.id===pid);
 banner(w.s.id===pid?'👑 VOCÊ É O REI!':'🏆 '+w.s.name+' venceu!','',2400);vib(minha?.pos===1?[100,50,100,50,300]:60);
 clearTimeout(G.resT);G.resT=setTimeout(()=>{if(S?.phase!=='end')return;
  $('rMeu').textContent=minha?`Você ficou em ${minha.pos}º · +${minha.prize} 🪙`:'';
  $('rList').innerHTML=result.slice(0,8).map(r=>{const p=P.get(r.id);if(!p)return '';return `<div class="rr ${r.id===pid?'me':''}"><b>${r.pos}º</b><span class="av" style="background:${p.s.cor}">${esc(p.s.name[0])}</span><span class="nm">${esc(r.id===pid?'Você':p.s.name)}${p.s.bot?' 🤖':''}</span><strong>+${r.prize}🪙</strong></div>`}).join('');
  $('rAgain').hidden=!(admin||local);$('rWait').hidden=admin||local;$('res').hidden=false},3000)}

// ===== HUD =====
function paintHud(){if(!S)return;$('hRound').textContent=S.phase==='intro'||S.phase==='countdown'?'REI DA ARENA':'RODADA '+S.round;$('hLeft').textContent=vivos().length+' na arena';
 const me=eu();$('hMoedas').textContent=(me?.s?.coins??0)+' 🪙';
 const esperando=S.phase==='aim'&&me&&(!me.s?.alive||me.s.aimed||G.sent);
 $('hWait').hidden=!esperando;$('hWait').textContent=!me?.s?.alive?'Você caiu! Torça pelos colegas 👀':'Lançamento secreto! Aguarde os outros… '+emJogo().filter(p=>!p.dead&&p.s.aimed).length+'/'+vivos().length}
let feedT=null;function feed(t){const f=$('feed');f.textContent=t;f.classList.add('on');clearTimeout(feedT);feedT=setTimeout(()=>f.classList.remove('on'),2000)}
let banT=null;function banner(a,b,ms=1500){const el=$('banner');el.innerHTML=`<b>${esc(a)}</b>${b?`<small>${esc(b)}</small>`:''}`;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(banT);banT=setTimeout(()=>el.classList.remove('on'),ms)}
function countdown(){const el=$('cd');el.hidden=false;let n=3;clearTimeout(G.cdT);const tick=()=>{el.textContent=n>0?n:'JÁ!';el.className='cd'+(n>0?'':' go');void el.offsetWidth;el.classList.add('anim');sfx(n>0?'tick':'go');
 if(n-->0)G.cdT=setTimeout(tick,800);else G.cdT=setTimeout(()=>{el.hidden=true},700)};tick()}
// ----- sala -----
function paintLobby(){const list=[...P.values()];$('lCount').textContent=list.length+' / '+(S?.max||12);
 $('lList').innerHTML=list.map(p=>`<div class="pl ${p.s.on?'':'off'}"><span class="av" style="background:${p.s.cor}">${esc(p.s.name[0])}</span><b>${esc(p.s.id===pid?'Você':p.s.name)}${p.s.bot?' 🤖':''}${S?.host===p.s.id?' 👑':''}</b>${(admin&&p.s.id!==pid)?`<button class="x" data-kick="${esc(p.s.id)}">✕</button>`:''}</div>`).join('');
 const ok=list.filter(p=>(p.s.ready||p.s.bot)&&p.s.on).length;$('lHost').hidden=!admin;$('lGuest').hidden=admin;
 $('lStart').disabled=ok<2;$('lStart').textContent=ok<2?'Chame um amigo ou ponha virtuais':'▶ Começar ('+ok+')';$('lDel').disabled=!list.some(p=>p.s.bot);
 const k=list.length,row=4;list.forEach((p,i)=>{const r=Math.floor(i/row),n=Math.min(row,k-r*row);p.spot=V((i%row-(n-1)/2)*1.6,0,1-r*1.8)})}
function compartilhar(){const txt=`Bora jogar POP PARTY! 🎉 Sala ${sala.code}\nNo app Bike Pop Race: toque em POP PARTY e digite ${sala.code}.\nOu pelo navegador: ${SERVIDOR}/jogo/${sala.code}`;
 if(window.BikePopRace)window.BikePopRace.share(txt);else if(navigator.share)navigator.share({text:txt}).catch(()=>{});else location.href='https://wa.me/?text='+encodeURIComponent(txt)}

// ===== Estilingue na própria tela =====
// Encoste em qualquer lugar, puxe para TRÁS e solte: a seta mostra para onde você vai.
const ray=new THREE.Raycaster(),chao=new THREE.Plane(V(0,1,0),0),tmpV=V(0,0,0);
function noChao(x,y){ray.setFromCamera({x:x/innerWidth*2-1,y:-(y/innerHeight)*2+1},camera);return ray.ray.intersectPlane(chao,V(0,0,0))}
const mira={drag:false,sx:0,sy:0,angle:0,power:0,seta:null,
 reset(){this.drag=false;this.power=0;this.limpa();$('aim').hidden=!(eu()?.s?.alive);$('aimOk').disabled=true;$('aimOk').textContent='Puxe para trás e solte';this.barra()},
 esconde(){$('aim').hidden=true;this.limpa()},limpa(){if(this.seta){scene.remove(this.seta);this.seta=null}},
 barra(){$('powV').style.width=Math.round(this.power*100)+'%';$('powT').textContent=this.power>0?Math.round(this.power*100)+'%':'força'},
 ativo(){return S?.phase==='aim'&&eu()?.s?.alive&&!eu()?.s?.aimed&&!G.sent},
 down(e){if(!this.ativo())return;this.drag=true;this.sx=e.clientX;this.sy=e.clientY;this.fx=e.clientX;this.fy=e.clientY;this.power=0;dica.usou()},
 move(e){if(!this.drag)return;this.fx=e.clientX;this.fy=e.clientY;const a=noChao(this.sx,this.sy),b=noChao(e.clientX,e.clientY);if(!a||!b)return;
  const L=Math.hypot(e.clientX-this.sx,e.clientY-this.sy);if(L<6){this.power=0;this.limpa();this.barra();return}
  const p=Math.min(1,L/(Math.min(innerWidth,innerHeight)*.42));if(Math.floor(p*10)!==Math.floor(this.power*10))vib(5);this.power=p;this.angle=Math.atan2(a.z-b.z,a.x-b.x);this.desenha();this.barra()},
 up(){if(!this.drag)return;this.drag=false;elastico.solta(this.power);if(this.power>.05){$('aimOk').disabled=false;$('aimOk').textContent='✅ Confirmar lançamento';vib(20)}else{this.power=0;this.limpa();this.barra()}},
 desenha(){const me=eu();if(!me)return;this.limpa();const col=this.power>.75?0xff3b3b:this.power>.4?0xffd84a:0x7dff6b;
  this.seta=seta(this.angle,me.x,me.z,1.6+this.power*6,col);scene.add(this.seta);
  me.mesh.rotation.y=Math.atan2(Math.cos(this.angle),Math.sin(this.angle))},
 confirma(){if(G.sent||this.power<=.05||!this.ativo())return;G.sent=true;dica.acertou();net.send({type:'aim',angle:this.angle,power:this.power});vib(40);sfx('lock');this.esconde();paintHud()}};
// ----- Linha elástica: do seu boneco até o dedo, como a borracha de um estilingue -----
const elastico={svg:$('elastico'),t:0,soltando:0,
 passo(dt){const me=eu(),on=mira.drag&&me&&!me.dead;if(!on&&this.soltando<=0){this.svg.style.display='none';return}
  tmpV.set(me?me.x:0,.6,me?me.z:0).project(camera);const bx=(tmpV.x+1)/2*innerWidth,by=(1-tmpV.y)/2*innerHeight;
  let fx=mira.fx,fy=mira.fy;if(!on){this.soltando-=dt;const k=Math.max(0,this.soltando/.18);fx=bx+(this.rx-bx)*k;fy=by+(this.ry-by)*k}
  const p=on?mira.power:0,col=p>.75?'#ff3b3b':p>.4?'#ffd84a':'#7dff6b',w=Math.max(4,13-p*8),dx=fx-bx,dy=fy-by,L=Math.hypot(dx,dy)||1,nx=-dy/L*16,ny=dx/L*16;
  this.svg.style.display='block';this.svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
  this.svg.innerHTML=`<line x1="${bx+nx}" y1="${by+ny}" x2="${fx}" y2="${fy}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity=".9"/><line x1="${bx-nx}" y1="${by-ny}" x2="${fx}" y2="${fy}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity=".9"/>`+
   `<circle cx="${bx}" cy="${by}" r="9" fill="#fff" opacity=".85"/><circle cx="${fx}" cy="${fy}" r="${on?26:18}" fill="${col}" stroke="#fff" stroke-width="5"/>`},
 solta(p){if(p<=.05)return;this.rx=mira.fx;this.ry=mira.fy;this.soltando=.18;sfx('lock')}};
// ----- Mão animada: mostra o gesto até a pessoa acertar duas vezes -----
const dica={vezes:+store.get('pp_dica')||0,el:$('dica'),
 passo(){const me=eu();const ver=this.vezes<2&&mira.ativo()&&!mira.drag&&mira.power<=.05&&tela==='hud'&&!G.sent;this.el.hidden=!ver;if(!ver||!me)return;
  tmpV.set(me.x,.6,me.z).project(camera);const bx=(tmpV.x+1)/2*innerWidth,by=(1-tmpV.y)/2*innerHeight;
  // o gesto começa perto do boneco e puxa para baixo/trás (o boneco vai para cima)
  const sy=Math.min(innerHeight*.62,by+40);this.el.style.setProperty('--x',bx+'px');this.el.style.setProperty('--y',sy+'px');this.el.style.setProperty('--d',Math.min(150,innerHeight*.18)+'px')},
 usou(){},
 acertou(){this.vezes++;store.set('pp_dica',this.vezes)}};
const toque=$('touch');
toque.addEventListener('pointerdown',e=>{toque.setPointerCapture(e.pointerId);mira.down(e)});toque.addEventListener('pointermove',e=>mira.move(e));
toque.addEventListener('pointerup',()=>mira.up());toque.addEventListener('pointercancel',()=>mira.up());

// ===== Botões =====
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.bots){nBots=+d.bots;store.set('pp_bots',nBots);paintHome()}
 if(b.id==='goLocal')jogarLocal();if(b.id==='goCriar')criarSala();if(b.id==='goEntrar')entrarSala($('hCode').value);
 if(b.id==='goPick'||b.id==='hAv'){show('pick');paintPick()}
 if(d.char){perfil.char=d.char;perfil.cor=def().cor;perfil.acc=def().acc;vib(10);salvarPerfil();paintPick()}
 if(d.cor){perfil.cor=d.cor;vib(10);salvarPerfil();paintPick()}if(d.acc){perfil.acc=d.acc;vib(10);salvarPerfil();paintPick()}
 if(b.id==='pkOk'){if(S&&net&&!local){show('lobby');paintLobby()}else{show('home');paintHome()}}
 if(b.id==='lShare')compartilhar();if(b.id==='lAdd')cmd('bot+');if(b.id==='lDel')cmd('bot-');if(b.id==='lStart')cmd('start');
 if(b.id==='lPick'){show('pick');paintPick()}
 if(d.kick){const p=P.get(d.kick);if(p&&confirm('Tirar '+p.s.name+' da sala?'))cmd('kick',{id:d.kick})}
 if(b.id==='iGo')cmd('skip');if(b.id==='aimOk')mira.confirma();
 if(b.id==='rAgain'){$('res').hidden=true;cmd('start')}
 if(b.id==='lSair'||b.id==='rSair'||b.id==='hSair'){if(b.id==='hSair'&&!confirm('Sair da partida?'))return;sair()}
 if(b.id==='voltarRace')location.href='index.html'});
$('hNome').addEventListener('change',()=>nomeOk());

// ===== Câmera =====
let cam='menu',RT=ARENA.raio0,orbit=0;const cp=V(0,9,14),cl=V(0,1,0),wp=V(0,0,0),wl=V(0,0,0);
function stepCam(dt){orbit+=dt;const R=C.R,asp=camera.aspect,hf=2*Math.atan(Math.tan(camera.fov*Math.PI/360)*asp);
 if(cam==='menu'){wp.set(Math.sin(orbit*.15)*1.2,3.6,11);wl.set(0,-1.4,0)}
 else if(cam==='lobby'){const n=P.size,back=n>8?3:n>4?1.5:0;wp.set(Math.sin(orbit*.1),4.4+back*.6,14+back*1.8);wl.set(0,1.1,-back*.5)}
 else if(cam==='aim'||cam==='go'){const d=(R+.7)/Math.tan(hf/2);let cx=0,cz=0;if(cam==='go'){const al=vivos();cx=al.reduce((s,p)=>s+p.x,0)/Math.max(1,al.length)*.3;cz=al.reduce((s,p)=>s+p.z,0)/Math.max(1,al.length)*.3}
  wp.set(cx,d*.86,cz+d*.5);wl.set(cx,0,cz+R*.08)}
 else if(cam==='focus'&&G.focus){const m=G.focus.mesh.position;wp.set(m.x*1.1+2,Math.max(2,m.y+4),m.z*1.1+7);wl.copy(m)}
 else if(cam==='win'&&G.focus){const m=G.focus.mesh.position;wp.set(m.x+Math.sin(orbit*.5)*6.5,m.y+3.2,m.z+Math.cos(orbit*.5)*6.5);wl.set(m.x,m.y-1.2,m.z)}
 const k=cam==='focus'?3:cam==='go'?2.4:1.8;cp.lerp(wp,Math.min(1,dt*k));cl.lerp(wl,Math.min(1,dt*k*1.4));camera.position.copy(cp);camera.lookAt(cl)}
// ===== Nomes sobre os bonecos =====
const lab=new Map();
function stepLabels(){if($('labels').hidden)return;const seen=new Set();
 for(const [id,p] of P){if(!p.mesh.visible||(tela==='hud'&&!p.s.inGame))continue;seen.add(id);let el=lab.get(id);if(!el){el=document.createElement('span');$('labels').appendChild(el);lab.set(id,el)}
  const t=id===pid?'Você':p.s.name;if(el.textContent!==t)el.textContent=t;el.className=id===pid?'eu':'';el.style.borderColor=p.s.cor;
  tmpV.copy(p.mesh.position);tmpV.y+=2.35;tmpV.project(camera);if(tmpV.z>1){el.style.display='none';continue}el.style.display='';el.style.transform=`translate(${(tmpV.x+1)/2*innerWidth}px,${(1-tmpV.y)/2*innerHeight}px) translate(-50%,-100%)`}
 for(const [id,el] of lab)if(!seen.has(id)){el.remove();lab.delete(id)}}

// ===== Sons curtos =====
let actx=null;
function sfx(k){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime;
 const tone=(f,d,type='sine',v=.07,f2)=>{const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+d+.02)};
 ({tick:()=>tone(520,.15,'square',.05),go:()=>{tone(880,.35,'square',.06);tone(1320,.35,'sine',.05)},join:()=>{tone(660,.12);setTimeout(()=>tone(990,.15),90)},lock:()=>tone(1200,.08,'triangle',.06),
  whoosh:()=>tone(300,.4,'sawtooth',.03,1200),launch:()=>tone(200,.5,'sawtooth',.06,900),hit:()=>tone(160,.12,'square',.08,60),fall:()=>tone(800,.9,'sine',.06,90),shrink:()=>tone(400,.6,'triangle',.06,150),
  win:()=>{[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.4,'triangle',.07),i*140))}})[k]?.()}catch(e){}}

// ===== Laço =====
let last=performance.now();window.__frames=0;
function loop(now){const raw=Math.min(.25,(now-last)/1000);last=now;const dt=Math.min(.05,raw);window.__frames++;
 fpsAvg=fpsAvg*.95+(1/Math.max(.001,raw))*.05;if(fpsAvg<35&&qi<QS.length-1){if((slowT+=raw)>3){qi++;slowT=0;resize()}}else slowT=0;
 if(S?.phase==='play'||G.phase==='reveal'||G.phase==='go')playStep(dt);
 if(tela==='hud'){const aim=S?.phase==='aim';$('hRing').hidden=!aim;if(aim){const l=Math.max(0,(G.aimEnd-now)/1000);$('hTimer').textContent=Math.ceil(l);$('hRing').style.setProperty('--p',Math.min(1,l/ARENA.tempoMira));
   if(l<.35&&!G.sent&&mira.power>.05&&!mira.drag)mira.confirma()}
  if(S?.phase==='intro')$('iBar').style.width=Math.max(0,Math.min(100,(G.introEnd-now)/80))+'%'}
 if(S?.phase==='shrink'){C.setArenaR(C.R+(RT-C.R)*Math.min(1,dt*3));for(const p of vivos()){p.x+=(p.s.x-p.x)*Math.min(1,dt*4);p.z+=(p.s.z-p.z)*Math.min(1,dt*4)}}
 for(const p of P.values()){const m=p.mesh;if(tela==='home'||tela==='pick'){m.visible=false;continue}
  if(p.fall){const sl=G.slow;p.x+=p.fall.vx*dt*sl*.6;p.z+=p.fall.vz*dt*sl*.6;p.fall.vy-=18*dt*sl;m.position.y+=p.fall.vy*dt*sl;m.position.x=p.x;m.position.z=p.z;if(m.position.y<-40){m.visible=false;p.fall=null}animChar(m,dt*sl);continue}
  if(tela==='lobby'&&p.spot){m.visible=true;const d=V(p.spot.x-m.position.x,0,p.spot.z-m.position.z);const L=d.length();m.position.y=0;
   if(L>.05){m.position.addScaledVector(d.normalize(),Math.min(L,raw*4));m.rotation.y=Math.atan2(d.x,d.z);if(m.userData.anim!=='wave')setAnim(m,'idle')}
   else{m.rotation.y+=(Math.atan2(camera.position.x-m.position.x,camera.position.z-m.position.z)-m.rotation.y)*Math.min(1,dt*4);if(m.userData.anim==='wave'?m.userData.animT>2.2:m.userData.anim!=='dance')setAnim(m,'dance')}}
  else if(p.s.inGame&&!p.dead){m.position.x=p.x;m.position.z=p.z;m.position.y=0}
  if(m.userData.anim==='hit'&&m.userData.animT>.5)setAnim(m,G.phase==='go'?'fly':'idle');animChar(m,dt)}
 const me=eu();meRing.visible=tela==='hud'&&!!me&&me.s.inGame&&!me.dead&&me.mesh.visible;if(meRing.visible){meRing.position.set(me.x,.04,me.z);meRing.material.color.set(me.s.cor)}
 for(const m of menuMeshes){animChar(m,dt);if(m.userData.anim!=='dance'&&m.userData.animT>2.4)setAnim(m,'dance')}
 C.anim(dt,now);C.stepFx(dt);stepCam(dt);renderer.render(scene,camera);stepLabels();elastico.passo(dt);dica.passo();
 requestAnimationFrame(loop)}
resize();
const codeURL=(location.pathname.match(/\/jogo\/([A-Za-z0-9]{4})/)?.[1]||new URLSearchParams(location.search).get('sala')||'').toUpperCase();
show('home');paintHome();if(CODE_RE.test(codeURL)){$('hCode').value=codeURL;toast('Digite seu nome e toque em Entrar.')}
requestAnimationFrame(loop);
window.__jogo={get S(){return S},get tela(){return tela},get pid(){return pid},get admin(){return admin},get sala(){return sala},P,G,mira,cmd};
