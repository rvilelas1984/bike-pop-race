// POP PARTY · telão (16:9). Mostra a sala com QR Code, os personagens dos alunos e o Rei da Arena.
// Quem decide tudo é o servidor da sala; o telão só desenha (e tem os botões do professor).
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import qrcode from 'qrcode-generator';
import {ROSTER,makeChar,animChar,setAnim} from './chars.js';
import {ARENA} from './arena-rules.js';
import {connect,wsBase,CODE_RE,esc} from './net.js';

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


// ===== Jogadores (vêm do servidor) =====
const CHS=1.35; // tamanho dos bonecos no telão
const P=new Map(); // id → {s: dados do servidor, mesh, x,z (posição mostrada), dead, fall}
let S=null,prevPhase='',prevRound=0,menuMeshes=[];
const defOf=c=>ROSTER.find(r=>r.id===c)||ROSTER[0];
function buildMesh(p){if(p.mesh)scene.remove(p.mesh);const m=makeChar(defOf(p.s.char),{cor:p.s.cor,acc:p.s.acc});m.scale.setScalar(CHS);
 if(p.mesh){m.position.copy(p.mesh.position);m.rotation.copy(p.mesh.rotation)}p.mesh=m;p.look=p.s.char+p.s.cor+p.s.acc;scene.add(m)}
const inGame=()=>[...P.values()].filter(p=>p.s.inGame);
const vivos=()=>inGame().filter(p=>!p.dead);

// ===== Sala: código, chave e conexão =====
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',KEY_CH='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const rnd=(n,ch)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>ch[b%ch.length]).join('');
let sala=null;try{sala=JSON.parse(localStorage.getItem('pp_tv')||'null')}catch(e){}
function novaSala(){sala={code:rnd(4,CODE_CH),key:rnd(24,KEY_CH)};try{localStorage.setItem('pp_tv',JSON.stringify(sala))}catch(e){}}
if(!sala||!CODE_RE.test(sala.code||'')||!/^[A-Za-z0-9]{16,40}$/.test(sala.key||''))novaSala();
let net=null;
function conectar(){if(net)net.close();for(const p of P.values())scene.remove(p.mesh);P.clear();S=null;prevPhase='';
 net=connect(`${wsBase()}/ws/${sala.code}?role=tv&key=${sala.key}`,{onMsg,onStatus:st=>{const n=$('net');n.className='net '+st;n.textContent=st==='on'?'● online':st==='fim'?'● desconectado':'● conectando…'}});paintQR()}
const cmd=(d,extra={})=>net&&net.send({type:'cmd',do:d,...extra});
function onMsg(m){if(m.type==='state')return onState(m);if(m.type==='play')return onPlay(m);
 if(m.type==='err'){if(m.code==='ocupada'){novaSala();return conectar()}toast(m.msg)}}
function qrDraw(canvas,text){const qr=qrcode(0,'M');qr.addData(text);qr.make();const n=qr.getModuleCount(),x=canvas.getContext('2d'),s=Math.floor(canvas.width/(n+2)),o=(canvas.width-s*n)/2;
 x.fillStyle='#fff';x.fillRect(0,0,canvas.width,canvas.height);x.fillStyle='#1a0d33';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))x.fillRect(o+k*s,o+r*s,s,s)}
const joinURL=()=>`${location.origin}/j/${sala.code}${location.search}`;
const profURL=()=>`${location.origin}/prof/${sala.code}${location.search}#${sala.key}`;
function paintQR(){$('lCode').textContent=sala.code;$('lUrl').textContent=location.host+'/j/'+sala.code;qrDraw($('qr'),joinURL())}
let toastT=null;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),3500)}

// ===== Estado vindo do servidor =====
function onState(s){S=s;const ids=new Set(s.players.map(p=>p.id));
 for(const [id,p] of P)if(!ids.has(id)){scene.remove(p.mesh);P.delete(id)}
 for(const sp of s.players){let p=P.get(sp.id);
  if(!p){p={s:sp,x:sp.x,z:sp.z,dead:false};P.set(sp.id,p);buildMesh(p);p.mesh.position.set((Math.random()-.5)*4,0,8);p.mesh.visible=mode!=='menu';setAnim(p.mesh,'wave');if(mode==='lobby')sfx('join')}
  else{p.s=sp;if(p.look!==sp.char+sp.cor+sp.acc)buildMesh(p)}}
 const ph=s.phase,novo=ph!==prevPhase||(ph==='aim'&&s.round!==prevRound);prevPhase=ph;prevRound=s.round;
 $('paused').hidden=!s.paused;$('hPause').textContent=s.paused?'▶ Continuar':'⏸ Pausar';
 if(novo)enterPhase(ph,s);
 if(ph==='aim')G.aimEnd=performance.now()+s.left;
 if(ph==='intro')G.introEnd=performance.now()+s.left;
 if(mode==='lobby')paintLobby();if(mode==='hud')paintAlive()}
function enterPhase(ph,s){
 if(ph==='lobby'){conf.visible=false;clearArrows();G.phase='';for(const p of P.values()){p.dead=false;p.fall=null;p.mesh.visible=mode!=='menu';setAnim(p.mesh,p.s.ready?'dance':'idle')}
  if(mode!=='menu'||$('lobby').dataset.seen){show('lobby');camGoal='lobby'}return}
 $('lobby').dataset.seen=1;if(menuMeshes.length)menuOff();
 if(ph==='intro'||(['countdown','aim','shrink','play'].includes(ph)&&mode!=='hud')){conf.visible=false;setArenaR(s.R);arenaRT=s.R;
  for(const p of P.values()){p.fall=null;p.dead=p.s.inGame&&!p.s.alive;p.mesh.visible=p.s.inGame&&!p.dead;p.x=p.s.x;p.z=p.s.z;p.mesh.position.set(p.x,0,p.z);p.mesh.rotation.y=Math.atan2(-p.x,-p.z);setAnim(p.mesh,'idle')}}
 if(ph==='intro'){show('intro');camGoal='aim';sfx('whoosh');return}
 if(ph==='countdown'){show('hud');camGoal='aim';countdown();return}
 if(ph==='aim'){show('hud');camGoal='aim';G.phase='aim';clearArrows();setArenaR(s.R);arenaRT=s.R;
  for(const p of vivos()){p.x=p.s.x;p.z=p.s.z;p.ax=p.x;p.az=p.z;setAnim(p.mesh,'aim')}
  $('hRound').textContent='RODADA '+s.round;banner('Rodada '+s.round,'Mirem no celular! Todos lançam juntos',1800);return}
 if(ph==='shrink'){show('hud');G.phase='shrink';arenaRT=s.R;banner('A arena encolheu!','',1300);sfx('shrink');for(const p of vivos())setAnim(p.mesh,'idle');return}
 if(ph==='play'){show('hud');return}
 if(ph==='end')return endMatch(s.result)}

// ===== Lance: o servidor manda a animação já calculada =====
const G={phase:'',aimEnd:0,introEnd:0,play:null,t:0,ei:0,slow:1,slowT:null,focus:null,revealT:0};
const arrows=[];function clearArrows(){for(const a of arrows)scene.remove(a);arrows.length=0}
function onPlay(m){if(!m.frames)return;show('hud');G.play=m;G.phase='reveal';G.revealT=1.1;G.t=0;G.ei=0;G.slow=1;G.slowT=null;camGoal='aim';
 for(const id of m.ids){const p=P.get(id);if(!p)continue;if(p.ax==null){p.ax=p.x;p.az=p.z}}
 m.frames.unshift([0,...m.ids.map(id=>{const p=P.get(id);return [p?.ax??0,p?.az??0,0]})]);
 clearArrows();for(const id of m.ids){const p=P.get(id),a=m.aims[id];if(!p||!a)continue;if(a.power<=0.01)continue;
  const ar=new THREE.ArrowHelper(V(Math.cos(a.angle),0,Math.sin(a.angle)),V(p.ax,.3,p.az),1+a.power*4.5,new THREE.Color(p.s.cor),.7,.5);scene.add(ar);arrows.push(ar)}
 banner('LANÇAR!','',900);sfx('whoosh')}
function playStep(dt){const m=G.play;if(!m)return;
 if(G.phase==='reveal'){G.revealT-=dt;if(G.revealT<=0){G.phase='go';camGoal='go';clearArrows();sfx('launch');for(const id of m.ids){const p=P.get(id);p&&setAnim(p.mesh,'fly')}}return}
 if(G.phase!=='go')return;
 G.t+=dt*G.slow;const F=m.frames;let i=0;while(i<F.length-2&&F[i+1][0]<=G.t)i++;
 const a=F[i],b=F[Math.min(i+1,F.length-1)],k=b[0]>a[0]?Math.min(1,(G.t-a[0])/(b[0]-a[0])):1;
 m.ids.forEach((id,j)=>{const p=P.get(id);if(!p||p.fall||p.dead)return;const A=a[j+1],B=b[j+1];const nx=A[0]+(B[0]-A[0])*k,nz=A[1]+(B[1]-A[1])*k;
  const dx=nx-p.x,dz=nz-p.z;if(dx*dx+dz*dz>1e-5)p.mesh.rotation.y=Math.atan2(dx,dz);p.x=nx;p.z=nz});
 while(G.ei<m.events.length&&m.events[G.ei].t<=G.t){const e=m.events[G.ei++];
  if(e.type==='hit'){burst(e.x,1,e.z,0xffd84a,Math.min(30,8+e.force*2),4+e.force*.4);sfx('hit');for(const id of [e.a,e.b]){const p=P.get(id);p&&setAnim(p.mesh,'hit')}}
  if(e.type==='out'){const p=P.get(e.id);if(!p)continue;p.x=e.x;p.z=e.z;p.dead=true;p.fall={vx:e.vx,vz:e.vz,vy:2};setAnim(p.mesh,'fall');sfx('fall');feed('💥 '+p.s.name+' caiu da arena!');
   if(vivos().length<=2){G.slow=.28;G.focus=p;G.slowT=1.4;camGoal='focus'}if(mode==='hud')paintAlive()}}
 if(G.slowT!=null){G.slowT-=dt;if(G.slowT<=0){G.slow=1;G.slowT=null;camGoal='go'}}
 if(G.t>=m.dur+.5){G.phase='settle';G.slow=1;G.slowT=null;camGoal='aim';for(const p of vivos())setAnim(p.mesh,'idle')}}
function endMatch(result){G.phase='end';clearArrows();if(!result?.length)return;const w=P.get(result[0].id);if(!w)return;
 G.focus=w;camGoal='win';if(w.dead||w.fall){w.dead=false;w.fall=null;w.x=0;w.z=0;w.mesh.position.set(0,0,0)}w.mesh.visible=true;
 setAnim(w.mesh,'cheer');for(const r of result.slice(1)){const p=P.get(r.id);if(p&&p.mesh.visible&&!p.fall)setAnim(p.mesh,'sad')}
 confetti(V(w.x,0,w.z));sfx('win');show('hud');banner('🏆 '+w.s.name+' é o REI DA ARENA!','',2600);
 clearTimeout(G.resT);G.resT=setTimeout(()=>{if(S?.phase!=='end')return;
  $('rList').innerHTML=result.slice(0,10).map(r=>{const p=P.get(r.id);if(!p)return '';return `<div class="rr"><b>${r.pos}º</b><span class="av" style="background:${p.s.cor}">${esc(p.s.name[0])}</span><span class="nm">${esc(p.s.name)}${p.s.bot?' 🤖':''}<small>${esc(defOf(p.s.char).nome)}</small></span><em>${r.round?'caiu na rodada '+r.round:'👑 ficou na arena'}</em><strong>+${r.prize} 🪙</strong></div>`}).join('')+(result.length>10?`<p class="mais">… e mais ${result.length-10} jogadores</p>`:'');
  show('result')},3400)}

// ===== Telas =====
let mode='menu';
function show(id){for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!==id;mode=id;$('labels').hidden=!(id==='lobby'||id==='hud')}
const MODES=[
 {id:'board',t:'Jogar Tabuleiro',d:'Jornada Pop em Bike City: dado, casas, moedas e troféus.',ic:'🎲',etapa:'Em breve'},
 {id:'mini',t:'Minigames',d:'Disputas rápidas. Agora: Rei da Arena!',ic:'🎮',ok:true},
 {id:'teams',t:'Batalha de Equipes',d:'Até 6 equipes, todos jogam juntos.',ic:'🛡️',etapa:'Em breve'},
 {id:'champ',t:'Campeonato',d:'Pontos somados em várias disputas.',ic:'🏆',etapa:'Em breve'},
 {id:'cfg',t:'Configurações',d:'Qualidade gráfica, som e regras da sala.',ic:'⚙️',etapa:'Em breve'}];
$('modes').innerHTML=MODES.map(m=>`<button class="mode ${m.ok?'':'soon'}" data-mode="${m.id}" ${m.ok?'':'disabled'}><span class="ic">${m.ic}</span><b>${m.t}</b><small>${m.d}</small>${m.ok?'<em>JOGAR</em>':`<i>${m.etapa}</i>`}</button>`).join('');
function lobbySpots(){const list=[...P.values()];const n=list.length,row=9;list.forEach((p,i)=>{const r=Math.floor(i/row),inRow=Math.min(row,n-r*row),c=i%row;p.spot=V((c-(inRow-1)/2)*1.5+(r%2)*.4,0,1.6-r*1.7)})}
function paintLobby(){lobbySpots();const list=[...P.values()];const prontos=list.filter(p=>(p.s.ready||p.s.bot)&&p.s.on).length;
 $('lCount').textContent=list.length+' / '+(S?.max||34);$('lList').classList.toggle('many',list.length>10);
 $('lList').innerHTML=list.length?list.map(p=>`<div class="pl ${p.s.ready||p.s.bot?'ok':''} ${p.s.on?'':'off'}"><span class="av" style="background:${p.s.cor}">${esc(p.s.name[0])}</span><b>${esc(p.s.name)}${p.s.bot?' 🤖':''}</b><span>${esc(defOf(p.s.char).nome)} · ${!p.s.on?'📵 sem sinal':p.s.ready||p.s.bot?'✅ pronto':'⏳ escolhendo'}</span></div>`).join(''):'<p class="vazio">Ninguém na sala ainda.<br>Aponte a câmera do celular para o QR Code!</p>';
 $('lStart').disabled=prontos<2;$('lStart').textContent=prontos<2?'Aguardando 2 jogadores prontos':'▶ Começar Rei da Arena ('+prontos+')';
 $('lAdd').disabled=list.length>=(S?.max||34);$('lDel').disabled=!list.some(p=>p.s.bot)}
function paintAlive(){const list=inGame();$('hAlive').classList.toggle('many',list.length>12);
 $('hAlive').innerHTML=list.map(p=>`<span class="al ${p.dead?'out':''} ${G.phase==='aim'&&p.s.aimed?'lock':''} ${p.s.on?'':'off'}" style="--c:${p.s.cor}"><i>${esc(p.s.name[0])}</i>${esc(p.s.name)}${!p.dead&&S?.phase==='aim'?(p.s.aimed?' ✔':' …'):''}${p.dead?' ✖':''}</span>`).join('');
 $('hLeft').textContent=vivos().length+' na arena'}
let feedT=null;function feed(t){const f=$('feed');f.textContent=t;f.classList.add('on');clearTimeout(feedT);feedT=setTimeout(()=>f.classList.remove('on'),2200)}
let banT=null;function banner(a,b,ms=1600){const el=$('banner');el.innerHTML=`<b>${esc(a)}</b>${b?`<small>${esc(b)}</small>`:''}`;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');clearTimeout(banT);banT=setTimeout(()=>el.classList.remove('on'),ms)}
function countdown(){const el=$('cd');el.hidden=false;let n=3;clearTimeout(G.cdT);const tick=()=>{el.textContent=n>0?n:'JÁ!';el.className='cd'+(n>0?'':' go');void el.offsetWidth;el.classList.add('anim');sfx(n>0?'tick':'go');
 if(n-->0)G.cdT=setTimeout(tick,800);else G.cdT=setTimeout(()=>{el.hidden=true},700)};tick()}
// Nomes em cima dos bonecos
const labels=$('labels'),lab=new Map();const tmp=V(0,0,0);
function stepLabels(){if(labels.hidden)return;const seen=new Set();
 for(const [id,p] of P){if(!p.mesh.visible||(mode==='hud'&&!p.s.inGame))continue;seen.add(id);let el=lab.get(id);if(!el){el=document.createElement('span');labels.appendChild(el);lab.set(id,el)}
  const t=p.s.name;if(el.textContent!==t)el.textContent=t;el.style.borderColor=p.s.cor;
  tmp.copy(p.mesh.position);tmp.y+=2.55;tmp.project(camera);if(tmp.z>1){el.style.display='none';continue}el.style.display='';el.style.transform=`translate(${(tmp.x+1)/2*W}px,${(1-tmp.y)/2*H}px) translate(-50%,-100%)`}
 for(const [id,el] of lab)if(!seen.has(id)){el.remove();lab.delete(id)}}

// ===== Câmera cinematográfica =====
let camGoal='menu';const cp=V(0,16,22),cl=V(0,0,0),wp=V(0,0,0),wl=V(0,0,0);let orbit=0;
function stepCam(dt){orbit+=dt;const R=arenaR;
 if(camGoal==='menu'){wp.set(Math.sin(orbit*.12)*24,9+Math.sin(orbit*.2)*2,Math.cos(orbit*.12)*24);wl.set(0,1,0)}
 else if(camGoal==='lobby'){const n=P.size,back=n>18?5:n>9?3:0;wp.set(Math.sin(orbit*.1)*1.5,4.8+back*.5,15+back);wl.set(0,1.4,-back*.4)}
 else if(camGoal==='aim'){wp.set(Math.sin(orbit*.15)*3,6+R*.75,5+R*1.15);wl.set(0,0,.5)}
 else if(camGoal==='go'){const al=vivos();const cx=al.reduce((s,p)=>s+p.x,0)/Math.max(1,al.length),cz=al.reduce((s,p)=>s+p.z,0)/Math.max(1,al.length);wp.set(cx*.4,5.5+R*.6,cz*.4+5+R*.95);wl.set(cx*.6,0,cz*.6)}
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


// ===== Botões do telão (também dá para controlar pelo painel do professor) =====
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.mode==='mini'){menuOff();show('lobby');camGoal='lobby';$('lobby').dataset.seen=1;paintLobby()}
 if(b.id==='lAdd')cmd('bot+');if(b.id==='lDel')cmd('bot-');
 if(b.id==='lStart'||b.id==='rAgain')cmd('start');
 if(b.id==='iSkip')cmd('skip');
 if(b.id==='hPause')cmd(S?.paused?'resume':'pause');
 if(b.id==='rLobby'||b.id==='hStop'){if(b.id==='hStop'&&!confirm('Encerrar a partida e voltar para a sala?'))return;cmd('lobby')}
 if(b.id==='lBack'){show('menu');camGoal='menu';delete $('lobby').dataset.seen;menuOn()}
 if(b.id==='lNova'){if(!confirm('Criar uma sala nova? Quem está nesta sala terá que entrar de novo.'))return;novaSala();conectar();paintLobby()}
 if(b.id==='lProf'){qrDraw($('qrProf'),profURL());$('profUrl').textContent=location.host+'/prof/'+sala.code;$('profBox').hidden=false}
 if(b.id==='profClose')$('profBox').hidden=true;
 if(b.id==='mute'){muted=!muted;b.textContent=muted?'🔇':'🔊'}
 if(b.id==='full'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}});
// Controle remoto do box (setas + OK): foco nos botões visíveis
addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 const bs=[...document.querySelectorAll('button')].filter(b=>!b.disabled&&b.offsetParent);if(!bs.length)return;const i=bs.indexOf(document.activeElement);
 const n=(i+(e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs[i<0?0:n].focus();e.preventDefault()});

// ===== Elenco dançando no menu =====
function menuOn(){menuOff();ROSTER.forEach((r,i)=>{const m=makeChar(r);m.scale.setScalar(CHS);const a=i/ROSTER.length*Math.PI*2;m.position.set(Math.cos(a)*4.5,0,Math.sin(a)*4.5);m.rotation.y=Math.atan2(-m.position.x,-m.position.z)+Math.PI;setAnim(m,['dance','wave','cheer','dance'][i%4]);scene.add(m);menuMeshes.push(m)});
 for(const p of P.values())p.mesh.visible=false}
function menuOff(){for(const m of menuMeshes)scene.remove(m);menuMeshes=[];for(const p of P.values())p.mesh.visible=!(p.s.inGame&&p.dead)}

// ===== Qualidade automática e laço =====
const QS=[{n:'Alta',px:1,sh:true},{n:'Média',px:.8,sh:true},{n:'Econômica',px:.6,sh:false}];let qi=0,fpsAvg=60,slowT=0;
function applyQ(){sun.castShadow=QS[qi].sh;const px=Math.min(1.5,devicePixelRatio)*scale*QS[qi].px;renderer.setPixelRatio(1);renderer.setSize(Math.round(W*px),Math.round(H*px),false);canvas.style.width=W+'px';canvas.style.height=H+'px'}
let last=performance.now(),fT=0;window.__frames=0;
function loop(now){const raw=Math.min(.25,(now-last)/1000);last=now;const dt=Math.min(.05,raw);window.__frames++;
 fpsAvg=fpsAvg*.95+(1/Math.max(.001,raw))*.05;if(fpsAvg<40&&qi<QS.length-1){if((slowT+=raw)>3){qi++;slowT=0;applyQ()}}else slowT=0;
 if(S?.phase==='play'||G.phase==='reveal'||G.phase==='go')playStep(dt);
 if(G.phase==='aim'&&S?.phase==='aim'){const l=Math.max(0,(G.aimEnd-now)/1000);$('hTimer').textContent=S.paused?'⏸':Math.ceil(l);$('hRing').style.setProperty('--p',Math.min(1,l/ARENA.tempoMira))}
 else $('hRing').style.setProperty('--p',0);
 $('hRing').hidden=S?.phase!=='aim';
 if(mode==='intro'&&S?.phase==='intro')$('iBar').style.width=Math.max(0,Math.min(100,(G.introEnd-now)/80))+'%';
 if(G.phase==='shrink'||S?.phase==='shrink'){setArenaR(arenaR+(arenaRT-arenaR)*Math.min(1,dt*3));for(const p of vivos()){p.x+=(p.s.x-p.x)*Math.min(1,dt*4);p.z+=(p.s.z-p.z)*Math.min(1,dt*4)}}
 for(const p of P.values()){const m=p.mesh;
  if(p.fall){const sl=G.slow;p.x+=p.fall.vx*dt*sl*.6;p.z+=p.fall.vz*dt*sl*.6;p.fall.vy-=18*dt*sl;m.position.y+=p.fall.vy*dt*sl;m.position.x=p.x;m.position.z=p.z;if(m.position.y<-40){m.visible=false;p.fall=null}animChar(m,dt*sl);continue}
  if(mode==='lobby'&&p.spot){const d=V(p.spot.x-m.position.x,0,p.spot.z-m.position.z);const L=d.length();m.position.y=0;
   if(L>.05){m.position.addScaledVector(d.normalize(),Math.min(L,raw*4));m.rotation.y=Math.atan2(d.x,d.z);if(!['dance','cheer','wave'].includes(m.userData.anim))setAnim(m,'idle')}
   else{m.rotation.y+=(Math.atan2(camera.position.x-m.position.x,camera.position.z-m.position.z)-m.rotation.y)*Math.min(1,dt*4);
    const want=p.s.ready||p.s.bot?'dance':'idle';if(m.userData.anim==='wave'?m.userData.animT>2.2:m.userData.anim!==want&&m.userData.anim!=='cheer')setAnim(m,want)}}
  else if(p.s.inGame&&!p.dead&&mode!=='menu'){m.position.x=p.x;m.position.z=p.z;m.position.y=0}
  if(m.userData.anim==='hit'&&m.userData.animT>.5)setAnim(m,G.phase==='go'?'fly':'idle');animChar(m,dt)}
 for(const m of menuMeshes)animChar(m,dt);
 gear.rotation.z+=dt*.15;wheel.rotation.z-=dt*.6;motes.rotation.y+=dt*.01;
 const pulse=.6+.4*Math.sin(now/300);rim.material.color.setHSL(.9+.05*Math.sin(now/900),1,.5+.15*pulse);
 stepFx(dt);stepCam(dt);renderer.render(scene,camera);stepLabels();
 if((fT+=raw)>.5){fT=0;$('fps').textContent=Math.round(fpsAvg)+' fps · '+QS[qi].n}
 requestAnimationFrame(loop)}
fit();applyQ();menuOn();show('menu');conectar();requestAnimationFrame(loop);
window.__tv={P,G,get S(){return S},get sala(){return sala},cmd,get mode(){return mode}};
