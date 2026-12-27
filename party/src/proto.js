// POP PARTY · protótipo do telão (16:9): menu, sala com QR Code, escolha de personagem e uma partida completa do
// Rei da Arena contra jogadores virtuais. O "celular" aparece como painel ao lado (no jogo real é o celular do aluno).
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import qrcode from 'qrcode-generator';
import {ROSTER,CORES,ACESSORIOS,makeChar,animChar,setAnim} from './chars.js';
import {ARENA,startPositions,launchVel,stepArena,moving,ranking,PREMIO,botAim} from './arena-rules.js';

const $=id=>document.getElementById(id);
const W=1920,H=1080,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const wrap=$('wrap');let scale=1;
function fit(){scale=Math.min(innerWidth/W,innerHeight/H);wrap.style.transform=`translate(${(innerWidth-W*scale)/2}px,${(innerHeight-H*scale)/2}px) scale(${scale})`;if(renderer)applyQ()}
addEventListener('resize',fit);

// ===== Cena =====
const canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x2a0f4f,60,260);
const camera=new THREE.PerspectiveCamera(42,W/H,.1,1200);camera.position.set(0,16,22);
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.55}
// céu roxo neon com degradê
{const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;void main(){float h=v.y;vec3 top=vec3(.07,.03,.22),mid=vec3(.36,.1,.55),hor=vec3(.95,.3,.62),low=vec3(.12,.04,.25);
  vec3 c=h>0.?mix(hor,mix(mid,top,smoothstep(.15,.6,h)),smoothstep(0.,.18,h)):mix(hor,low,smoothstep(0.,-.25,h));
  float st=step(.9975,fract(sin(dot(floor(v.xz*300.),vec2(12.9898,78.233)))*43758.5453))*smoothstep(.2,.6,h);gl_FragColor=vec4(c+st,1.);}`});
 scene.add(new THREE.Mesh(new THREE.SphereGeometry(900,32,16),m))}
scene.add(new THREE.HemisphereLight(0xc9a8ff,0x2a1040,.9));
const sun=new THREE.DirectionalLight(0xfff0f8,2.2);sun.position.set(8,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
{const c=sun.shadow.camera;c.left=-13;c.right=13;c.top=13;c.bottom=-13;c.near=5;c.far=60}sun.shadow.bias=-.0005;scene.add(sun);
const rimL=new THREE.PointLight(0xff3fa4,60,40);rimL.position.set(-10,4,-6);scene.add(rimL);
const rimL2=new THREE.PointLight(0x35e0ff,60,40);rimL2.position.set(11,4,-4);scene.add(rimL2);
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

// ===== Bike City ao fundo: prédios neon, engrenagem gigante, roda de spinning =====
const city=new THREE.Group();scene.add(city);
{const winTex=canvasTex(64,128,(x,w,h)=>{x.fillStyle='#1a0d33';x.fillRect(0,0,w,h);for(let yy=4;yy<h;yy+=10)for(let xx=4;xx<w;xx+=10){const on=Math.random();x.fillStyle=on>.55?['#ff3fa4','#35e0ff','#ffd84a','#b57bff'][on*40%4|0]:'#2a1650';x.fillRect(xx,yy,6,6)}});
 winTex.wrapS=winTex.wrapT=THREE.RepeatWrapping;
 const bm=new THREE.MeshStandardMaterial({color:0x2a1a4a,emissive:0xffffff,emissiveMap:winTex,emissiveIntensity:.9,roughness:.6,map:winTex});
 const n=140,im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),bm,n);const m=new THREE.Matrix4(),q=new THREE.Quaternion();
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,r=55+Math.random()*120,h=12+Math.random()*55,w=5+Math.random()*9;m.compose(V(Math.cos(a)*r,-30+h/2,Math.sin(a)*r),q.setFromAxisAngle(V(0,1,0),-a),V(w,h,w));im.setMatrixAt(i,m)}
 city.add(im);
 // faixas neon nos topos
 const neon=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.06,6,4),new THREE.MeshBasicMaterial({color:0xff3fa4}),30);
 for(let i=0;i<30;i++){const a=Math.random()*Math.PI*2,r=70+Math.random()*90;m.compose(V(Math.cos(a)*r,10+Math.random()*25,Math.sin(a)*r),q.setFromEuler(new THREE.Euler(Math.PI/2,0,Math.PI/4)),V(4,4,4));neon.setMatrixAt(i,m);neon.setColorAt(i,new THREE.Color(['#ff3fa4','#35e0ff','#ffd84a','#7dff6b'][i%4]))}
 city.add(neon)}
// engrenagem gigante girando
const gear=new THREE.Group();{const gm=new THREE.MeshStandardMaterial({color:0x6b3fd6,metalness:.7,roughness:.3,emissive:0x2a0f5a,emissiveIntensity:.6});
 gear.add(new THREE.Mesh(new THREE.TorusGeometry(14,2.2,12,48),gm));for(let i=0;i<18;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(3,3.5,3.4),gm);const a=i/18*Math.PI*2;t.position.set(Math.cos(a)*16.4,Math.sin(a)*16.4,0);t.rotation.z=a;gear.add(t)}
 for(let i=0;i<5;i++){const s=new THREE.Mesh(new THREE.BoxGeometry(28,1.6,1.4),gm);s.rotation.z=i/5*Math.PI;gear.add(s)}
 gear.position.set(-46,8,-70);gear.rotation.y=.5;scene.add(gear)}
// roda de bike de spinning neon
const wheel=new THREE.Group();{const wm=new THREE.MeshBasicMaterial({color:0x35e0ff});wheel.add(new THREE.Mesh(new THREE.TorusGeometry(12,.35,8,64),wm));
 for(let i=0;i<24;i++){const s=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,24,4),new THREE.MeshBasicMaterial({color:0xb8f6ff,transparent:true,opacity:.6}));s.rotation.z=i/24*Math.PI;wheel.add(s)}
 wheel.position.set(52,10,-64);wheel.rotation.y=-.6;scene.add(wheel)}

// ===== Arena suspensa =====
const arena=new THREE.Group();scene.add(arena);
const topTex=canvasTex(1024,1024,(x,w,h)=>{const c=w/2;const g=x.createRadialGradient(c,c,40,c,c,c);g.addColorStop(0,'#e6d6ff');g.addColorStop(.7,'#b48cff');g.addColorStop(.93,'#9a6bff');g.addColorStop(.94,'#ffd84a');g.addColorStop(1,'#ffd84a');x.fillStyle=g;x.fillRect(0,0,w,h);
 // faixa de perigo na borda (rosa/amarelo)
 for(let i=0;i<48;i++){x.fillStyle=i%2?'#ff3fa4':'#ffd84a';x.beginPath();x.moveTo(c,c);x.arc(c,c,c,i/48*Math.PI*2,(i+1)/48*Math.PI*2);x.closePath();x.fill()}
 {const g2=x.createRadialGradient(c,c,40,c,c,c*.94);g2.addColorStop(0,'#e6d6ff');g2.addColorStop(1,'#a77bff');x.fillStyle=g2;x.beginPath();x.arc(c,c,c*.94,0,7);x.fill()}
 for(let i=1;i<9;i++){x.strokeStyle=i%2?'rgba(255,255,255,.18)':'rgba(255,63,164,.25)';x.lineWidth=6;x.beginPath();x.arc(c,c,i*56,0,7);x.stroke()}
 for(let i=0;i<16;i++){x.strokeStyle='rgba(255,255,255,.08)';x.lineWidth=4;x.beginPath();x.moveTo(c,c);x.lineTo(c+Math.cos(i/16*Math.PI*2)*c,c+Math.sin(i/16*Math.PI*2)*c);x.stroke()}
 x.font='italic 900 170px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillStyle='rgba(255,255,255,.22)';x.fillText('POP',c,c-10);x.font='900 60px system-ui';x.fillText('PARTY',c,c+110)});
const topMat=new THREE.MeshPhysicalMaterial({map:topTex,roughness:.35,clearcoat:.8,clearcoatRoughness:.2});
const top=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.6,96),[new THREE.MeshPhysicalMaterial({color:0x8a4dff,roughness:.35,clearcoat:.8,emissive:0x3a0f8a,emissiveIntensity:.5}),topMat,new THREE.MeshStandardMaterial({color:0x1a0b3a})]);
top.position.y=-.3;top.receiveShadow=true;arena.add(top);
const rim=new THREE.Mesh(new THREE.TorusGeometry(1,.035,10,128).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:0xff3fa4}));rim.position.y=.02;arena.add(rim);
const under=new THREE.Mesh(new THREE.ConeGeometry(1,1.4,64,1,true),new THREE.MeshStandardMaterial({color:0x2a0f5a,metalness:.5,roughness:.4,emissive:0x5a1fa0,emissiveIntensity:.4,side:THREE.DoubleSide}));
under.rotation.x=Math.PI;under.position.y=-1.3;arena.add(under);
// luzes da borda (pontos que pulsam)
const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshBasicMaterial({color:0xffffff}),64);arena.add(bulbs);
let arenaR=ARENA.raio0,arenaRT=ARENA.raio0;
function setArenaR(r){arenaR=r;top.scale.set(r,1,r);rim.scale.set(r,1,r);under.scale.set(r,r*.5,r);const m=new THREE.Matrix4();
 for(let i=0;i<64;i++){const a=i/64*Math.PI*2;m.makeTranslation(Math.cos(a)*(r+.12),.05,Math.sin(a)*(r+.12));bulbs.setMatrixAt(i,m)}bulbs.instanceMatrix.needsUpdate=true}
setArenaR(arenaR);
// nuvens/partículas flutuando embaixo
const motes=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:900},(_,i)=>i%3===1?-4-Math.random()*40:(Math.random()-.5)*160),3)),new THREE.PointsMaterial({color:0xffb8f0,size:.35,transparent:true,opacity:.7,depthWrite:false}));scene.add(motes);

// ===== Efeitos: faíscas de batida e confete =====
const sparks=[];const sparkGeo=new THREE.SphereGeometry(.08,6,4);
function burst(x,y,z,color,n=18,sp=6){for(let i=0;i<n;i++){const m=new THREE.Mesh(sparkGeo,new THREE.MeshBasicMaterial({color,transparent:true}));m.position.set(x,y,z);
 const a=Math.random()*Math.PI*2,e=Math.random()*1.2;m.userData={v:V(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)).multiplyScalar(sp*(.4+Math.random())),life:.6+Math.random()*.4};scene.add(m);sparks.push(m)}}
const CONF=420;const conf=new THREE.InstancedMesh(new THREE.PlaneGeometry(.18,.28),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),CONF);conf.visible=false;scene.add(conf);
const confS=[];for(let i=0;i<CONF;i++){confS.push({p:V(0,0,0),v:V(0,0,0),r:V(0,0,0),w:V(Math.random()*6,Math.random()*6,Math.random()*6)});conf.setColorAt(i,new THREE.Color(['#ff3fa4','#35e0ff','#ffd84a','#7dff6b','#b57bff','#ffffff'][i%6]))}
function confetti(at){conf.visible=true;confS.forEach(c=>{c.p.set(at.x+(Math.random()-.5)*6,at.y+8+Math.random()*6,at.z+(Math.random()-.5)*6);c.v.set((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4)})}
function stepFx(dt){for(let i=sparks.length-1;i>=0;i--){const s=sparks[i],u=s.userData;u.life-=dt;s.position.addScaledVector(u.v,dt);u.v.y-=12*dt;s.material.opacity=Math.max(0,u.life*1.6);if(u.life<=0){scene.remove(s);s.material.dispose();sparks.splice(i,1)}}
 if(conf.visible){const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();confS.forEach((c,i)=>{c.v.y=Math.max(c.v.y-3*dt,-2.2);c.p.addScaledVector(c.v,dt);c.r.addScaledVector(c.w,dt);if(c.p.y<-2){c.p.y+=14}m.compose(c.p,q.setFromEuler(e.set(c.r.x,c.r.y,c.r.z)),V(1,1,1));conf.setMatrixAt(i,m)});conf.instanceMatrix.needsUpdate=true}}

// ===== Jogadores =====
// No protótipo: "Você" (controle no painel do celular) + jogadores virtuais. No jogo real cada um é um celular.
const BOT_NOMES=['Ana','Bruno','Carla','Diego','Elisa','Fábio','Gabi','Hugo','Isa','João','Karen','Leo','Marta','Nina','Otávio'];
let players=[];const CHS=1.35; // tamanho dos bonecos no telão
const escH=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function addPlayer(p){const def=ROSTER.find(r=>r.id===p.char)||ROSTER[players.length%ROSTER.length];
 const mesh=makeChar(def,{cor:p.cor,acc:p.acc});mesh.scale.setScalar(CHS);scene.add(mesh);const pl={id:'p'+Math.random().toString(36).slice(2,7),coins:0,ready:!!p.bot,alive:true,outAt:0,...p,def,mesh};
 players.push(pl);return pl}
function rebuild(pl){scene.remove(pl.mesh);pl.def=ROSTER.find(r=>r.id===pl.char)||pl.def;const m=makeChar(pl.def,{cor:pl.cor,acc:pl.acc});m.scale.setScalar(CHS);m.position.copy(pl.mesh.position);m.rotation.copy(pl.mesh.rotation);pl.mesh=m;scene.add(m)}
function addBot(){if(players.length>=8)return;const used=new Set(players.map(p=>p.char));const def=ROSTER.find(r=>!used.has(r.id))||ROSTER[players.length%8];
 const nome=BOT_NOMES.filter(n=>!players.some(p=>p.name===n))[Math.random()*8|0]||'Bot';
 const pl=addPlayer({name:nome,char:def.id,cor:def.cor,acc:def.acc,bot:true});pl.mesh.position.set((Math.random()-.5)*2,0,arenaR+3);pl.walkIn=1;setAnim(pl.mesh,'wave');paintLobby();sfx('join')}

// ===== Telas =====
let mode='menu';
function show(id){for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!==id;mode=id}
// ----- Menu -----
const MODES=[
 {id:'board',t:'Jogar Tabuleiro',d:'Jornada Pop em Bike City: dado, casas, moedas e troféus.',ic:'🎲',etapa:'Etapa 5'},
 {id:'mini',t:'Minigames',d:'Disputas rápidas. Agora: Rei da Arena!',ic:'🎮',ok:true},
 {id:'teams',t:'Batalha de Equipes',d:'Até 6 equipes, todos jogam juntos.',ic:'🛡️',etapa:'Etapa 8'},
 {id:'champ',t:'Campeonato',d:'Pontos somados em várias disputas.',ic:'🏆',etapa:'Etapa 8'},
 {id:'cfg',t:'Configurações',d:'Qualidade gráfica, som e regras da sala.',ic:'⚙️',etapa:'Etapa 2'}];
$('modes').innerHTML=MODES.map(m=>`<button class="mode ${m.ok?'':'soon'}" data-mode="${m.id}" ${m.ok?'':'disabled'}><span class="ic">${m.ic}</span><b>${m.t}</b><small>${m.d}</small>${m.ok?'<em>JOGAR</em>':`<i>${m.etapa}</i>`}</button>`).join('');
// ----- Sala -----
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let roomCode='';
function openLobby(){roomCode=Array.from({length:4},()=>CODE_CH[Math.random()*CODE_CH.length|0]).join('');$('lCode').textContent=roomCode;
 const qr=qrcode(0,'M');qr.addData('https://bike-pop-race.renato-vilelas-personal.workers.dev/party/'+roomCode);qr.make();
 const n=qr.getModuleCount(),c=$('qr'),x=c.getContext('2d'),s=Math.floor(c.width/(n+4));x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#1a0d33';
 const o=(c.width-s*n)/2;for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))x.fillRect(o+k*s,o+r*s,s,s);
 for(const p of players)scene.remove(p.mesh);players=[];
 const me=addPlayer({name:'Você',char:'pipo',cor:ROSTER[0].cor,acc:ROSTER[0].acc,me:true});me.mesh.position.set(0,0,arenaR+3);me.walkIn=1;
 show('lobby');paintLobby();paintPick();camGoal='lobby';
 // jogadores virtuais entram aos poucos (modo demonstração)
 let k=0;clearInterval(botTimer);botTimer=setInterval(()=>{if(mode!=='lobby'||k++>=4){clearInterval(botTimer);return}addBot()},1300)}
let botTimer=null;
function lobbySpots(){const n=players.length;players.forEach((p,i)=>{p.spot=V((i-(n-1)/2)*1.55,0,1.2-(i%2)*1.3)})}
function paintLobby(){lobbySpots();$('lCount').textContent=players.length+' / 8';
 $('lList').innerHTML=players.map(p=>`<div class="pl ${p.ready?'ok':''}"><span class="av" style="background:${p.cor}">${escH(p.name[0])}</span><b>${escH(p.name)}${p.me?' <small>(você)</small>':''}${p.bot?' <small>🤖</small>':''}</b><span>${escH(p.def.nome)} · ${p.ready?'✅ pronto':'⏳ escolhendo'}</span></div>`).join('');
 const ready=players.filter(p=>p.ready).length;$('lStart').disabled=ready<2;$('lStart').textContent=ready<2?'Aguardando 2 jogadores prontos':'▶ Começar Rei da Arena ('+ready+')';$('lAdd').disabled=players.length>=8}
// ----- Painel do celular: escolha de personagem -----
function me(){return players.find(p=>p.me)}
function paintPick(){const p=me();if(!p)return;$('phone').hidden=false;$('phPick').hidden=false;$('phAim').hidden=true;$('phWait').hidden=true;
 $('pkChars').innerHTML=ROSTER.map(r=>`<button class="ch ${p.char===r.id?'on':''}" data-char="${r.id}" style="--c:${r.cor}"><span>${r.nome[0]}</span>${r.nome}</button>`).join('');
 $('pkCores').innerHTML=CORES.map(c=>`<button class="cor ${p.cor===c?'on':''}" data-cor="${c}" style="background:${c}"></button>`).join('');
 $('pkAcc').innerHTML=ACESSORIOS.map(([k,t])=>`<button class="acc ${p.acc===k?'on':''}" data-acc="${k}">${t}</button>`).join('');
 $('pkName').textContent=p.def.nome+' · '+p.def.desc;$('pkOk').textContent=p.ready?'✅ Pronto! (toque para mudar)':'Confirmar participação'}

// ===== Rei da Arena =====
const G={round:0,phase:'',t:0,aimT:0,bodies:[],slow:1,focus:null,simT:0,lastOut:null,res:null};
function startArena(){clearInterval(botTimer);players=players.filter(p=>p.ready||p.me);for(const p of players){p.ready=true}
 show('intro');camGoal='intro';sfx('whoosh')}
function beginMatch(){show('hud');G.round=0;setArenaR(ARENA.raio0);arenaRT=ARENA.raio0;
 const pos=startPositions(players.length,arenaR);players.forEach((p,i)=>{p.alive=true;p.outAt=0;p.x=pos[i].x;p.z=pos[i].z;p.mesh.position.set(p.x,0,p.z);p.mesh.rotation.y=Math.atan2(-p.x,-p.z);setAnim(p.mesh,'idle');p.mesh.visible=true});
 countdown(()=>nextRound())}
function countdown(done){const el=$('cd');el.hidden=false;let n=3;const tick=()=>{el.textContent=n>0?n:'JÁ!';el.className='cd pop'+(n>0?'':' go');void el.offsetWidth;el.classList.add('anim');sfx(n>0?'tick':'go');
 if(n-->0)setTimeout(tick,800);else setTimeout(()=>{el.hidden=true;done()},700)};tick()}
function nextRound(){G.round++;G.phase='aim';G.aimT=ARENA.tempoMira;camGoal='aim';
 for(const p of players){if(!p.alive)continue;p.aim=null;setAnim(p.mesh,'aim');if(p.bot)p.botDelay=.8+Math.random()*3}
 $('hRound').textContent='RODADA '+G.round;banner('Escolha direção e força!','Todos lançam ao mesmo tempo');
 const m=me();if(m&&m.alive){openAim()}else $('phone').hidden=true;paintAlive()}
function launch(){G.phase='go';G.simT=0;G.acc=0;G.slow=1;camGoal='go';
 G.bodies=players.filter(p=>p.alive).map(p=>{const a=p.aim||{angle:Math.atan2(-p.z,-p.x),power:0};const v=launchVel(a);return {id:p.id,x:p.x,z:p.z,vx:v.vx,vz:v.vz,m:1,out:false}});
 for(const p of players)if(p.alive){setAnim(p.mesh,'fly');p.arrow&&scene.remove(p.arrow);p.arrow=null}
 $('phone').hidden=true;sfx('launch')}
function revealAims(){G.phase='reveal';G.revealT=1.1;for(const p of players){if(!p.alive)continue;if(!p.aim)p.aim={angle:Math.atan2(-p.z,-p.x),power:.15};
  const len=1+p.aim.power*4.5,ar=new THREE.ArrowHelper(V(Math.cos(p.aim.angle),0,Math.sin(p.aim.angle)),V(p.x,.25,p.z),len,new THREE.Color(p.cor),.7,.5);ar.line.material.linewidth=3;scene.add(ar);p.arrow=ar}
 banner('LANÇAR!','',900);sfx('whoosh')}
function stepGame(dt){
 if(G.phase==='aim'){G.aimT-=dt;$('hTimer').textContent=Math.max(0,Math.ceil(G.aimT));$('hRing').style.setProperty('--p',Math.max(0,G.aimT/ARENA.tempoMira));
  for(const p of players){if(!p.alive||!p.bot||p.aim)continue;p.botDelay-=dt;if(p.botDelay<=0){p.aim=botAim({id:p.id,x:p.x,z:p.z},players.filter(o=>o.alive).map(o=>({id:o.id,x:o.x,z:o.z})),arenaR);paintAlive();sfx('lock')}}
  const allIn=players.filter(p=>p.alive).every(p=>p.aim&&(!p.me||p.locked));
  if(G.aimT<=0||allIn){const m=me();if(m&&m.alive&&!m.aim)m.aim=padAim();revealAims()}}
 else if(G.phase==='reveal'){G.revealT-=dt;if(G.revealT<=0)launch()}
 else if(G.phase==='go'){G.acc+=dt*G.slow;while(G.acc>=ARENA.h){G.acc-=ARENA.h;G.simT+=ARENA.h;const ev=stepArena(G.bodies,arenaR,G.simT);
   for(const e of ev){if(e.type==='hit'){burst(e.x,1,e.z,0xffd84a,Math.min(30,8+e.force*2),4+e.force*.4);sfx('hit');for(const id of [e.a,e.b]){const p=players.find(q=>q.id===id);p&&setAnim(p.mesh,'hit')}}
    if(e.type==='out'){const p=players.find(q=>q.id===e.id);p.alive=false;p.outAt=G.round*100+G.simT;p.fall={vx:e.vx,vz:e.vz,vy:2,t:0};setAnim(p.mesh,'fall');sfx('fall');
     const left=players.filter(q=>q.alive).length;feed('💥 '+p.name+' caiu da arena!');if(left<=2){G.slow=.28;G.focus=p;G.slowT=1.4;camGoal='focus'}paintAlive()}}
   for(const b of G.bodies){const p=players.find(q=>q.id===b.id);if(!b.out){p.x=b.x;p.z=b.z}}
   if(G.simT>ARENA.tempoMax||!moving(G.bodies)){G.phase='settle';G.settleT=.9;break}}
  if(G.slowT!=null){G.slowT-=dt;if(G.slowT<=0){G.slow=1;G.slowT=null;camGoal='go'}}}
 else if(G.phase==='settle'){G.settleT-=dt;if(G.settleT<=0){G.slow=1;G.slowT=null;const alive=players.filter(p=>p.alive);
  for(const p of alive)setAnim(p.mesh,'idle');
  if(alive.length<=1||G.round>=12)return endMatch();
  G.phase='shrink';arenaRT=Math.max(ARENA.raioMin,arenaR*ARENA.encolhe);banner('A arena encolheu!','',1200);sfx('shrink');G.shrinkT=1.3}}
 else if(G.phase==='shrink'){G.shrinkT-=dt;setArenaR(arenaR+(arenaRT-arenaR)*Math.min(1,dt*3));
  // quem ficou fora do novo raio escorrega para dentro
  for(const p of players)if(p.alive){const d=Math.hypot(p.x,p.z),lim=arenaRT-ARENA.raioBoneco*.6;if(d>lim){p.x*=lim/d;p.z*=lim/d}}
  if(G.shrinkT<=0){setArenaR(arenaRT);nextRound()}}
 // personagens
 for(const p of players){const m=p.mesh;
  if(p.fall){p.fall.t+=dt*G.slow;p.x+=p.fall.vx*dt*G.slow*.6;p.z+=p.fall.vz*dt*G.slow*.6;p.fall.vy-=18*dt*G.slow;m.position.y+=p.fall.vy*dt*G.slow;m.position.x=p.x;m.position.z=p.z;if(m.position.y<-40){m.visible=false;p.fall=null}continue}
  if(mode==='hud'&&p.alive){m.position.x=p.x;m.position.z=p.z;const b=G.bodies.find(q=>q.id===p.id);if(G.phase==='go'&&b&&Math.hypot(b.vx,b.vz)>.4)m.rotation.y=Math.atan2(b.vx,b.vz);
   else if(G.phase==='aim'&&p.me&&padState.drag){m.rotation.y=Math.atan2(Math.cos(padState.angle),Math.sin(padState.angle))}}}}
function endMatch(){G.phase='end';$('phone').hidden=true;const rk=ranking(players);G.res=rk;rk.forEach((p,i)=>{p.prize=PREMIO[i]||0;p.coins+=p.prize});
 const w=rk[0];G.focus=w;camGoal='win';w.mesh.visible=true;if(!w.alive){w.alive=true;w.fall=null;w.x=0;w.z=0;w.mesh.position.set(0,0,0)}
 setAnim(w.mesh,'cheer');for(const p of rk.slice(1))if(p.mesh.visible)setAnim(p.mesh,'sad');confetti(V(w.x,0,w.z));sfx('win');
 banner('🏆 '+w.name+' é o REI DA ARENA!','',2400);
 setTimeout(()=>{$('rList').innerHTML=rk.map((p,i)=>`<div class="rr ${p.me?'me':''}"><b>${i+1}º</b><span class="av" style="background:${p.cor}">${escH(p.name[0])}</span><span class="nm">${escH(p.name)}<small>${escH(p.def.nome)}</small></span><em>${i===0?'👑 sobreviveu':'caiu na rodada '+Math.floor(p.outAt/100)}</em><strong>+${p.prize} 🪙</strong></div>`).join('');show('result')},3200)}
function paintAlive(){$('hAlive').innerHTML=players.map(p=>`<span class="al ${p.alive?'':'out'} ${p.aim&&G.phase==='aim'?'lock':''}" style="--c:${p.cor}"><i>${escH(p.name[0])}</i>${escH(p.name)}${p.alive?(G.phase==='aim'?(p.aim?' ✔':' …'):''):' ✖'}</span>`).join('');
 $('hLeft').textContent=players.filter(p=>p.alive).length+' na arena'}
let feedT=null;function feed(t){const f=$('feed');f.textContent=t;f.classList.add('on');clearTimeout(feedT);feedT=setTimeout(()=>f.classList.remove('on'),2200)}
let banT=null;function banner(a,b,ms=1600){const el=$('banner');el.innerHTML=`<b>${a}</b>${b?`<small>${b}</small>`:''}`;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(banT);banT=setTimeout(()=>el.classList.remove('on'),ms)}

// ===== Controle de estilingue (painel do celular) =====
// Arraste a partir do seu personagem no mini mapa e solte: vai na direção contrária (estilingue). Distância = força.
const padState={drag:false,angle:0,power:0};const pad=$('pad'),pg=pad.getContext('2d');
function openAim(){const p=me();p.locked=false;padState.drag=false;padState.power=0;$('phone').hidden=false;$('phPick').hidden=true;$('phAim').hidden=false;$('phWait').hidden=true;$('aimOk').disabled=true;$('aimOk').textContent='Solte para mirar';drawPad()}
const PS=()=>pad.width/2/(arenaR+1);
function drawPad(){const w=pad.width,c=w/2,s=PS();pg.clearRect(0,0,w,w);
 pg.fillStyle='#2a1458';pg.beginPath();pg.arc(c,c,arenaR*s,0,7);pg.fill();pg.lineWidth=6;pg.strokeStyle='#ff3fa4';pg.stroke();
 for(const o of players){if(!o.alive)continue;const x=c+o.x*s,y=c+o.z*s;pg.fillStyle=o.cor;pg.beginPath();pg.arc(x,y,o.me?20:15,0,7);pg.fill();pg.lineWidth=o.me?5:2;pg.strokeStyle=o.me?'#fff':'#0b0616';pg.stroke();
  if(!o.me){pg.fillStyle='#0b0616';pg.font='900 15px system-ui';pg.textAlign='center';pg.textBaseline='middle';pg.fillText(o.name[0],x,y+1)}}
 const p=me();if(!p||!p.alive)return;const x=c+p.x*s,y=c+p.z*s;
 if(padState.power>0){const L=(30+padState.power*170);const ex=x+Math.cos(padState.angle)*L,ey=y+Math.sin(padState.angle)*L;
  if(padState.drag){pg.strokeStyle='rgba(255,255,255,.5)';pg.setLineDash([8,8]);pg.lineWidth=4;pg.beginPath();pg.moveTo(x,y);pg.lineTo(padState.px,padState.py);pg.stroke();pg.setLineDash([])}
  const col=padState.power>.75?'#ff3b3b':padState.power>.4?'#ffd84a':'#7dff6b';pg.strokeStyle=col;pg.lineWidth=10;pg.beginPath();pg.moveTo(x,y);pg.lineTo(ex,ey);pg.stroke();
  pg.fillStyle=col;pg.beginPath();const a=padState.angle;pg.moveTo(ex+Math.cos(a)*22,ey+Math.sin(a)*22);pg.lineTo(ex+Math.cos(a+2.4)*18,ey+Math.sin(a+2.4)*18);pg.lineTo(ex+Math.cos(a-2.4)*18,ey+Math.sin(a-2.4)*18);pg.fill()}
 $('powV').style.width=Math.round(padState.power*100)+'%';$('powT').textContent=Math.round(padState.power*100)+'%'}
function padXY(e){const r=pad.getBoundingClientRect();return [(e.clientX-r.left)/r.width*pad.width,(e.clientY-r.top)/r.height*pad.height]}
pad.addEventListener('pointerdown',e=>{if(G.phase!=='aim'||me()?.locked)return;e.preventDefault();pad.setPointerCapture(e.pointerId);padState.drag=true;padMove(e)});
pad.addEventListener('pointermove',e=>{if(padState.drag)padMove(e)});
pad.addEventListener('pointerup',()=>{if(!padState.drag)return;padState.drag=false;if(padState.power>.03){$('aimOk').disabled=false;$('aimOk').textContent='✅ Confirmar lançamento';sfx('lock')}drawPad()});
function padMove(e){const [px,py]=padXY(e);const p=me(),c=pad.width/2,s=PS();const x=c+p.x*s,y=c+p.z*s;const dx=x-px,dy=y-py;padState.px=px;padState.py=py;
 padState.angle=Math.atan2(dy,dx);padState.power=Math.min(1,Math.hypot(dx,dy)/(pad.width*.42));drawPad();if(navigator.vibrate)try{navigator.vibrate(3)}catch(x){}}
const padAim=()=>({angle:padState.angle,power:padState.power});
function lockAim(){const p=me();if(!p||G.phase!=='aim')return;p.aim=padAim();p.locked=true;$('phAim').hidden=true;$('phWait').hidden=false;$('phWaitT').textContent='Lançamento secreto confirmado! Aguarde os outros…';paintAlive()}

// ===== Câmera cinematográfica =====
let camGoal='menu';const cp=V(0,16,22),cl=V(0,0,0),wp=V(0,0,0),wl=V(0,0,0);let orbit=0;
function stepCam(dt){orbit+=dt;
 if(camGoal==='menu'){wp.set(Math.sin(orbit*.12)*24,9+Math.sin(orbit*.2)*2,Math.cos(orbit*.12)*24);wl.set(0,1,0)}
 else if(camGoal==='lobby'||camGoal==='intro'){wp.set(-1.2+Math.sin(orbit*.1)*1.5,4.6,17);wl.set(-1.2,1.6,0)}
 else if(camGoal==='aim'){wp.set(-2+Math.sin(orbit*.15)*3,9+arenaR*.55,8+arenaR*.95);wl.set(-1.5,0,0)}
 else if(camGoal==='go'){const al=players.filter(p=>p.alive&&p.mesh.visible);const cx=al.reduce((s,p)=>s+p.x,0)/Math.max(1,al.length),cz=al.reduce((s,p)=>s+p.z,0)/Math.max(1,al.length);wp.set(cx*.4-1.5,8+arenaR*.4,cz*.4+8+arenaR*.75);wl.set(cx*.6-1,0,cz*.6)}
 else if(camGoal==='focus'&&G.focus){const m=G.focus.mesh.position;wp.set(m.x*1.1+3,Math.max(2,m.y+3.5),m.z*1.1+6);wl.copy(m)}
 else if(camGoal==='win'&&G.focus){const m=G.focus.mesh.position;wp.set(m.x+Math.sin(orbit*.5)*5.5,m.y+2.6,m.z+Math.cos(orbit*.5)*5.5);wl.set(m.x,m.y+1.1,m.z)}
 const k=camGoal==='focus'?3:camGoal==='go'?2.4:1.6;cp.lerp(wp,Math.min(1,dt*k));cl.lerp(wl,Math.min(1,dt*k*1.4));camera.position.copy(cp);camera.lookAt(cl)}

// ===== Sons curtos (sintetizados, sem arquivos) =====
let actx=null,muted=false;
function sfx(k){if(muted)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime;
 const tone=(f,d,type='sine',v=.08,f2)=>{const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+d+.02)};
 ({tick:()=>tone(520,.15,'square',.05),go:()=>{tone(880,.35,'square',.06);tone(1320,.35,'sine',.05)},join:()=>{tone(660,.12);setTimeout(()=>tone(990,.15),90)},lock:()=>tone(1200,.08,'triangle',.06),
  whoosh:()=>tone(300,.4,'sawtooth',.03,1200),launch:()=>tone(200,.5,'sawtooth',.06,900),hit:()=>tone(160,.12,'square',.08,60),fall:()=>tone(800,.9,'sine',.06,90),shrink:()=>tone(400,.6,'triangle',.06,150),
  win:()=>{[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.4,'triangle',.07),i*140))}})[k]?.()}catch(e){}}

// ===== Cliques =====
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.mode==='mini')openLobby();
 if(b.id==='lAdd')addBot();
 if(b.id==='lStart')startArena();
 if(b.id==='lBack'||b.id==='rMenu'){for(const p of players)scene.remove(p.mesh);players=[];$('phone').hidden=true;conf.visible=false;show('menu');camGoal='menu';menuCast()}
 if(b.id==='iGo')beginMatch();
 if(b.id==='rAgain'){conf.visible=false;for(const p of players){p.mesh.visible=true;p.fall=null}startArena()}
 const p=me();
 if(p&&mode==='lobby'){if(d.char){p.char=d.char;const r=ROSTER.find(x=>x.id===d.char);p.cor=r.cor;p.acc=r.acc;rebuild(p);setAnim(p.mesh,'dance');p.ready=false}
  if(d.cor){p.cor=d.cor;rebuild(p);p.ready=false}if(d.acc){p.acc=d.acc;rebuild(p);p.ready=false}
  if(b.id==='pkOk'){p.ready=!p.ready;setAnim(p.mesh,p.ready?'cheer':'idle');sfx('join')}paintPick();paintLobby()}
 if(b.id==='aimOk')lockAim();
 if(b.id==='mute'){muted=!muted;b.textContent=muted?'🔇':'🔊'}
 if(b.id==='full'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}});

// ===== Elenco dançando no menu =====
function menuCast(){for(const p of players)scene.remove(p.mesh);players=[];
 ROSTER.forEach((r,i)=>{const m=makeChar(r);m.scale.setScalar(CHS);const a=i/ROSTER.length*Math.PI*2;m.position.set(Math.cos(a)*4.5,0,Math.sin(a)*4.5);m.rotation.y=Math.atan2(-m.position.x,-m.position.z)+Math.PI;setAnim(m,['dance','wave','cheer','dance'][i%4]);scene.add(m);players.push({mesh:m,menu:true,cor:r.cor,name:r.nome,def:r})})}

// ===== Qualidade automática e laço =====
const QS=[{n:'Alta',px:1,sh:true},{n:'Média',px:.8,sh:true},{n:'Econômica',px:.6,sh:false}];let qi=0,fpsAvg=60,slowT=0;
function applyQ(){sun.castShadow=QS[qi].sh;const px=Math.min(1.5,devicePixelRatio)*scale*QS[qi].px;renderer.setPixelRatio(1);renderer.setSize(Math.round(W*px),Math.round(H*px),false);canvas.style.width=W+'px';canvas.style.height=H+'px'}
let last=performance.now(),fT=0;window.__frames=0;
function loop(now){const raw=Math.min(.25,(now-last)/1000);last=now;const dt=Math.min(.05,raw);window.__frames++;
 fpsAvg=fpsAvg*.95+(1/Math.max(.001,raw))*.05;if(fpsAvg<40&&qi<QS.length-1){if((slowT+=raw)>3){qi++;slowT=0;applyQ()}}else slowT=0;
 stepGame(dt);
 // personagens: caminham até o lugar na sala, animação
 for(const p of players){const m=p.mesh;if(mode==='lobby'&&p.spot){const d=V(p.spot.x-m.position.x,0,p.spot.z-m.position.z);const L=d.length();
   if(L>.05){m.position.addScaledVector(d.normalize(),Math.min(L,dt*3.2));m.rotation.y=Math.atan2(d.x,d.z);m.userData.root.position.y=0;if(m.userData.anim!=='dance'&&m.userData.anim!=='cheer'&&m.userData.anim!=='wave')setAnim(m,'idle')}
   else{m.rotation.y+=(Math.atan2(camera.position.x-m.position.x,camera.position.z-m.position.z)-m.rotation.y)*Math.min(1,dt*4);if(m.userData.anim==='wave'&&m.userData.animT>2.2)setAnim(m,p.ready?'dance':'idle')}}
  if(m.userData.anim==='hit'&&m.userData.animT>.5)setAnim(m,G.phase==='go'?'fly':'idle');animChar(m,dt*(p.fall?G.slow:1))}
 gear.rotation.z+=dt*.15;wheel.rotation.z-=dt*.6;motes.rotation.y+=dt*.01;
 const pulse=.6+.4*Math.sin(now/300);rim.material.color.setHSL(.9+.05*Math.sin(now/900),1,.5+.15*pulse);
 stepFx(dt);stepCam(dt);renderer.render(scene,camera);
 if((fT+=raw)>.5){fT=0;$('fps').textContent=Math.round(fpsAvg)+' fps · '+QS[qi].n}
 if(G.phase==='aim'&&me()?.alive&&!me()?.locked)drawPad();
 requestAnimationFrame(loop)}
fit();applyQ();menuCast();show('menu');requestAnimationFrame(loop);
window.__party={G,players:()=>players,openLobby,addBot,startArena,beginMatch,ARENA,padState,lockAim,me};
