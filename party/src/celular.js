// POP PARTY · celular do aluno (9:16): entra na sala, escolhe o personagem e vira o controle do jogo.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {ROSTER,CORES,ACESSORIOS,makeChar,animChar,setAnim} from './chars.js';
import {ARENA} from './arena-rules.js';
import {connect,wsBase,CODE_RE,esc} from './net.js';

const $=id=>document.getElementById(id);
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
let code=(location.pathname.match(/\/j\/([A-Za-z0-9]{4})/)?.[1]||new URLSearchParams(location.search).get('sala')||'').toUpperCase();
let pid=null,net=null,S=null,me=null,joined=false,fatal=null;
const perfil={name:store.get('pp_nome')||'',char:store.get('pp_char')||'pipo',cor:store.get('pp_cor')||'',acc:store.get('pp_acc')||''};
if(!ROSTER.some(r=>r.id===perfil.char))perfil.char='pipo';
const def=()=>ROSTER.find(r=>r.id===perfil.char)||ROSTER[0];
if(!perfil.cor)perfil.cor=def().cor;if(!perfil.acc)perfil.acc=def().acc;

// ===== Telas =====
let tela='';
function show(id){if(tela===id)return;tela=id;for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!==id;prev.on=id==='sPick';if(id==='sAim')padReset()}
function sair(msg){fatal=msg;$('fimT').textContent=msg;show('sFim')}

// ===== Entrar =====
$('jCode').value=code;$('jName').value=perfil.name;
if(code&&CODE_RE.test(code))$('jCodeRow').hidden=true;
$('jForm').addEventListener('submit',e=>{e.preventDefault();const c=$('jCode').value.trim().toUpperCase(),n=$('jName').value.replace(/\s+/g,' ').trim();
 if(!CODE_RE.test(c)){$('jErr').textContent='Código da sala tem 4 letras/números (veja no telão).';return}
 if(n.length<2){$('jErr').textContent='Digite seu nome (pelo menos 2 letras).';return}
 code=c;perfil.name=n.slice(0,14);store.set('pp_nome',perfil.name);$('jErr').textContent='';entrar()});
function entrar(){pid=store.get('pp_pid_'+code);if(!/^[a-z0-9]{8,24}$/.test(pid||'')){pid=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');store.set('pp_pid_'+code,pid)}
 history.replaceState(null,'','/j/'+code+location.search);
 net=connect(`${wsBase()}/ws/${code}?role=player&pid=${pid}`,{onMsg,onStatus});show('sPick');paintPick();acordado()}
function onStatus(st){$('net').hidden=st==='on'||st==='fim';$('net').textContent=st==='wait'?'Conectando…':'Sem conexão — tentando de novo…';
 if(st==='on')net.send({type:'join',...perfil})}
function onMsg(m){
 if(m.type==='kicked')return sair('O professor tirou você desta sala.');
 if(m.type==='err'){if(m.fatal)return sair(m.msg);return toast(m.msg)}
 if(m.type==='play'){if(m.outs?.includes(pid)){vib([80,60,200]);G.caiu=m.round}return}
 if(m.type==='state'){S=m;me=m.players.find(p=>p.id===pid)||null;joined=!!me;render()}}
// Tela do aparelho mantida acesa durante o jogo
let lock=null;async function acordado(){try{lock=await navigator.wakeLock?.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&net)acordado()});

// ===== Personagem =====
function paintPick(){
 $('pkChars').innerHTML=ROSTER.map(r=>`<button type="button" class="ch ${perfil.char===r.id?'on':''}" data-char="${r.id}" style="--c:${r.cor}"><span>${r.nome[0]}</span>${r.nome}</button>`).join('');
 $('pkCores').innerHTML=CORES.map(c=>`<button type="button" class="cor ${perfil.cor===c?'on':''}" data-cor="${c}" style="background:${c}" aria-label="cor"></button>`).join('');
 $('pkAcc').innerHTML=ACESSORIOS.map(([k,t])=>`<button type="button" class="acc ${perfil.acc===k?'on':''}" data-acc="${k}">${t}</button>`).join('');
 $('pkNome').textContent=perfil.name+' · '+def().nome;$('pkDesc').textContent=def().desc;
 const pronto=!!me?.ready;$('pkOk').textContent=pronto?'✅ Pronto! Olhe para o telão':'Estou pronto!';$('pkOk').classList.toggle('done',pronto);prev.rebuild()}
let sendT=null;function salvar(){store.set('pp_char',perfil.char);store.set('pp_cor',perfil.cor);store.set('pp_acc',perfil.acc);clearTimeout(sendT);sendT=setTimeout(()=>net?.send({type:'join',...perfil}),150)}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(tela==='sPick'){
  if(d.char){perfil.char=d.char;perfil.cor=def().cor;perfil.acc=def().acc;vib(10);salvar();paintPick();prev.anim('dance')}
  if(d.cor){perfil.cor=d.cor;vib(10);salvar();paintPick()}
  if(d.acc){perfil.acc=d.acc;vib(10);salvar();paintPick();prev.anim('wave')}
  if(b.id==='pkOk'){const v=!me?.ready;net?.send({type:'join',...perfil});net?.send({type:'ready',v});vib(30);prev.anim(v?'cheer':'idle')}
  if(b.id==='pkNomeEd'){show('sJoin');$('jCodeRow').hidden=true}}
 if(b.id==='aimOk')confirmar();
 if(b.id==='fimBtn')location.reload()});

// ===== Prévia 3D do personagem =====
const prev={on:false,mesh:null,init(){const c=$('prev');this.r=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true});this.r.setPixelRatio(Math.min(2,devicePixelRatio));
  this.r.toneMapping=THREE.ACESFilmicToneMapping;this.sc=new THREE.Scene();const pm=new THREE.PMREMGenerator(this.r);this.sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;this.sc.environmentIntensity=.6;
  this.sc.add(new THREE.HemisphereLight(0xffffff,0x553388,1.2));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(3,5,4);this.sc.add(d);
  this.cam=new THREE.PerspectiveCamera(30,1,.1,50);this.cam.position.set(0,1.5,5.4);this.cam.lookAt(0,1,0);this.rebuild()},
 rebuild(){if(!this.r)return;const k=perfil.char+perfil.cor+perfil.acc;if(this.k===k)return;this.k=k;if(this.mesh)this.sc.remove(this.mesh);this.mesh=makeChar(def(),{cor:perfil.cor,acc:perfil.acc});this.mesh.userData.shadow&&(this.mesh.userData.shadow.visible=false);this.sc.add(this.mesh);setAnim(this.mesh,'dance')},
 anim(a){if(this.mesh)setAnim(this.mesh,a)},
 step(dt){if(!this.on||!this.r)return;const c=$('prev'),w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*this.r.getPixelRatio())){this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix()}
  this.mesh.rotation.y+=dt*.6;const u=this.mesh.userData;if(['wave','cheer'].includes(u.anim)&&u.animT>2)setAnim(this.mesh,'dance');animChar(this.mesh,dt);this.r.render(this.sc,this.cam)}};
try{prev.init()}catch(e){$('prev').hidden=true}

// ===== Estado da sala → tela =====
const G={caiu:0,aimSent:false,round:0};
function render(){if(fatal)return;if(!me){if(tela!=='sJoin')show('sPick');return}
 const ph=S.phase,dentro=me.inGame;$('coins').textContent=me.coins+' 🪙';
 if(ph==='lobby'){G.caiu=0;show('sPick');paintPick();$('pkInfo').textContent=prontos()+' prontos de '+S.players.length+' na sala';return}
 if(!dentro){espera('👀','Partida em andamento','Você entra na próxima! Assista no telão.');return}
 if(ph==='intro')return espera('📺','Olhe para o telão!','Explicando as regras do Rei da Arena…');
 if(ph==='countdown')return espera('🔥','Prepare-se!','A primeira rodada vai começar.');
 if(!me.alive&&ph!=='end')return espera('💥','Você caiu!','Torça pelos colegas no telão. Na próxima você ganha!');
 if(ph==='aim'){if(G.round!==S.round){G.round=S.round;G.aimSent=false;vib(40)}
  if(me.aimed||G.aimSent)return espera('🤫','Lançamento secreto confirmado!','Aguarde os outros jogadores…');
  G.aimEnd=performance.now()+S.left;$('aRound').textContent='Rodada '+S.round;show('sAim');drawPad();return}
 if(ph==='play')return espera('🚀','LANÇANDO!','Olhe para o telão!');
 if(ph==='shrink')return espera('⚠️','A arena encolheu!','Prepare a próxima mira.');
 if(ph==='end'){const r=S.result?.find(x=>x.id===pid);show('sEnd');
  $('eMedal').textContent=r?.pos===1?'👑':r?.pos<=3?'🏅':'🎉';$('ePos').textContent=r?r.pos+'º lugar':'Fim!';
  $('eTxt').textContent=r?.pos===1?'Você é o REI DA ARENA!':r?.round?'Você caiu na rodada '+r.round+'.':'Boa partida!';$('ePrize').textContent=r?'+'+r.prize+' 🪙':'';
  if(r&&G.fimVib!==S.round){G.fimVib=S.round;vib(r.pos===1?[100,50,100,50,300]:60)}return}}
const prontos=()=>S.players.filter(p=>(p.ready||p.bot)&&p.on).length;
function espera(ic,t,s){$('wIc').textContent=ic;$('wT').textContent=t;$('wS').textContent=s;show('sWait')}
let toastT=null;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3000)}

// ===== Estilingue =====
// Encoste em qualquer lugar do mapa, puxe o dedo para TRÁS e solte: você vai para o lado contrário.
const pad=$('pad'),pg=pad.getContext('2d');const A={drag:false,sx:0,sy:0,px:0,py:0,angle:0,power:0};
function padReset(){A.drag=false;A.power=0;$('aimOk').disabled=true;$('aimOk').textContent='Puxe para trás e solte';sizePad()}
function sizePad(){const r=pad.getBoundingClientRect(),d=Math.min(2,devicePixelRatio);const w=Math.round(r.width*d);if(pad.width!==w){pad.width=w;pad.height=w}}
function drawPad(){if(!S||!me)return;sizePad();const w=pad.width,c=w/2,R=S.R||ARENA.raio0,s=(w/2-8)/(R+.9);pg.clearRect(0,0,w,w);
 pg.fillStyle='#2a1458';pg.beginPath();pg.arc(c,c,R*s,0,7);pg.fill();pg.lineWidth=w*.014;pg.strokeStyle='#ff3fa4';pg.stroke();
 for(const o of S.players){if(!o.inGame||!o.alive||o.id===pid)continue;pg.fillStyle=o.cor;pg.beginPath();pg.arc(c+o.x*s,c+o.z*s,Math.max(6,.62*s),0,7);pg.fill();pg.lineWidth=2;pg.strokeStyle='#0b0616';pg.stroke()}
 const x=c+me.x*s,y=c+me.z*s;
 if(A.power>0){const L=(.8+A.power*4.5)*s,a=A.angle,ex=x+Math.cos(a)*L,ey=y+Math.sin(a)*L,col=A.power>.75?'#ff3b3b':A.power>.4?'#ffd84a':'#7dff6b';
  pg.strokeStyle=col;pg.lineWidth=w*.025;pg.lineCap='round';pg.beginPath();pg.moveTo(x,y);pg.lineTo(ex,ey);pg.stroke();
  pg.fillStyle=col;pg.beginPath();const k=w*.05;pg.moveTo(ex+Math.cos(a)*k,ey+Math.sin(a)*k);pg.lineTo(ex+Math.cos(a+2.4)*k,ey+Math.sin(a+2.4)*k);pg.lineTo(ex+Math.cos(a-2.4)*k,ey+Math.sin(a-2.4)*k);pg.fill()}
 pg.fillStyle=me.cor;pg.beginPath();pg.arc(x,y,Math.max(9,.75*s),0,7);pg.fill();pg.lineWidth=w*.014;pg.strokeStyle='#fff';pg.stroke();
 if(A.drag){pg.strokeStyle='rgba(255,255,255,.55)';pg.setLineDash([10,10]);pg.lineWidth=4;pg.beginPath();pg.moveTo(A.sx,A.sy);pg.lineTo(A.px,A.py);pg.stroke();pg.setLineDash([])}
 $('powV').style.width=Math.round(A.power*100)+'%';$('powT').textContent=A.power>0?Math.round(A.power*100)+'%':'força'}
const xy=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)/r.width*pad.width,(e.clientY-r.top)/r.height*pad.height]};
pad.addEventListener('pointerdown',e=>{if(tela!=='sAim')return;e.preventDefault();pad.setPointerCapture(e.pointerId);A.drag=true;[A.sx,A.sy]=xy(e);A.px=A.sx;A.py=A.sy;mover()});
pad.addEventListener('pointermove',e=>{if(!A.drag)return;[A.px,A.py]=xy(e);mover()});
const solta=()=>{if(!A.drag)return;A.drag=false;if(A.power>.05){$('aimOk').disabled=false;$('aimOk').textContent='✅ Confirmar lançamento';vib(20)}else A.power=0;drawPad()};
pad.addEventListener('pointerup',solta);pad.addEventListener('pointercancel',solta);
function mover(){const dx=A.sx-A.px,dy=A.sy-A.py,L=Math.hypot(dx,dy);if(L>4){A.angle=Math.atan2(dy,dx);const p=Math.min(1,L/(pad.width*.45));if(Math.floor(p*10)!==Math.floor(A.power*10))vib(5);A.power=p}else A.power=0;drawPad()}
function confirmar(){if(G.aimSent||A.power<=0)return;G.aimSent=true;net?.send({type:'aim',angle:A.angle,power:A.power});vib(40);espera('🤫','Lançamento secreto confirmado!','Aguarde os outros jogadores…')}

// ===== Laço =====
let last=performance.now();
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;prev.step(dt);
 if(tela==='sAim'&&S?.phase==='aim'){const l=Math.max(0,(G.aimEnd-now)/1000);$('aTimer').textContent=S.paused?'⏸':Math.ceil(l);
  // tempo acabando com a mira pronta: manda sozinho
  if(l<.35&&!G.aimSent&&A.power>.05&&!A.drag)confirmar()}
 requestAnimationFrame(loop)}
requestAnimationFrame(loop);
if(CODE_RE.test(code)&&perfil.name.length>=2)entrar();else show('sJoin');
window.__cel={get S(){return S},get me(){return me},get tela(){return tela},A,confirmar,get pid(){return pid}};
