// Bike Pop Race · jogo de celular (9:16): pedale com os polegares (esquerdo/direito alternados) no Autódromo 3D.
// Protótipo: cena do Autódromo 3D do telão (pista, arquibancadas, ciclistas 3D Bike Pop) + corrida contra bots e sala ao vivo (simulada).
// marca "bp" no gramado central, torres de iluminação. Ciclistas 3D da Bike Pop (assets/ciclistas-3d).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {loadPop,makePopCyclist,posePop} from './popmodel.js';

const $=id=>document.getElementById(id);
const QP=new URLSearchParams(location.search);
// ?tv=1: telão do Pop Play (Pop Live). Tela 1920x1080 deitada, sem polegares: as duas bikes são puxadas pelo RPM
// das bikes de verdade, que o tablet manda (postMessage ou window.__tv).
const TV=new URLSearchParams(location.search).has('tv');
const W=TV?1920:1080,V=(x,y,z)=>new THREE.Vector3(x,y,z);let H=TV?1080:1920;
const wrap=$('wrap');let stageScale=1,camRef=null;
// Largura fixa de 1080 px; a altura acompanha o celular (9:16, 9:19,5…), sem faixas pretas.
function fit(){if(TV){H=1080;stageScale=Math.min(innerWidth/W,innerHeight/H);Object.assign(wrap.style,{width:W+'px',height:H+'px',left:(innerWidth-W*stageScale)/2+'px',top:(innerHeight-H*stageScale)/2+'px',transform:'scale('+stageScale+')'});if(camRef){camRef.aspect=W/H;camRef.updateProjectionMatrix();applyQ()}return}
 H=Math.max(1500,Math.min(2600,Math.round(W*innerHeight/innerWidth)));wrap.style.height=H+'px';stageScale=innerWidth/W;wrap.style.transform='scale('+stageScale+')';if(camRef){camRef.aspect=W/H;camRef.updateProjectionMatrix();applyQ()}}
if(TV)wrap.classList.add('tv');addEventListener('resize',fit);fit();
// ===== Circuito oval =====
// Reta principal (largada/chegada) em z=+R, sentido +x; curvas de raio R. Volta ≈ 800 m.
const L=210,R=62,LAP=2*L+2*Math.PI*R,TW=15,LANES=6,LANE_W=2;
const BANK=.10; // inclinação nas curvas (rad)
function centerAt(s,out){s=((s%LAP)+LAP)%LAP;const p=out.p,t=out.t;let b=0;
 if(s<L){p.set(-L/2+s,0,R);t.set(1,0,0)}
 else if(s<L+Math.PI*R){const a=(s-L)/R;p.set(L/2+R*Math.sin(a),0,R*Math.cos(a));t.set(Math.cos(a),0,-Math.sin(a));b=Math.min(1,Math.sin(a)*1.8)}
 else if(s<2*L+Math.PI*R){p.set(L/2-(s-L-Math.PI*R),0,-R);t.set(-1,0,0)}
 else{const a=(s-2*L-Math.PI*R)/R;p.set(-L/2-R*Math.sin(a),0,-R*Math.cos(a));t.set(-Math.cos(a),0,Math.sin(a));b=Math.min(1,Math.sin(a)*1.8)}
 out.n.set(-t.z,0,t.x); // para fora do oval (direita de quem pedala é o lado de dentro? sentido anti-horário visto de cima)
 out.bank=b*BANK;return out}
// Lado de fora do oval: o normal aponta para dentro (sentido de corrida anti-horário). lane>0 = mais para fora.
function laneOff(l){return (l-(LANES-1)/2)*LANE_W}
function heightOn(offOut,bank){return Math.max(0,offOut)*Math.tan(bank)+ (offOut<0?0:0)}

// ===== Renderizador, céu e luzes (mesmo pôr do sol da Pista 3D) =====
const canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0xf6a77a,160,1100);
const camera=new THREE.PerspectiveCamera(58,W/H,.3,3000);
const SUN=V(-.6,.18,-.78).normalize(),SHDIR=V(-.45,.75,-.5).normalize();
{const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:SUN}},
  vertexShader:'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vd;uniform vec3 sun;void main(){float h=vd.y;vec3 top=vec3(.10,.10,.32),mid=vec3(.55,.33,.62),hor=vec3(1.,.62,.42),low=vec3(.75,.45,.45);
   vec3 c=h>0.?mix(hor,mix(mid,top,smoothstep(.25,.75,h)),smoothstep(0.,.25,h)):mix(hor,low,smoothstep(0.,-.2,h));
   float s=max(dot(vd,sun),0.);c+=vec3(1.,.55,.25)*pow(s,8.)*.55+vec3(1.,.9,.7)*smoothstep(.9985,.9993,s);gl_FragColor=vec4(c,1.);}`});
 scene.add(new THREE.Mesh(new THREE.SphereGeometry(2500,32,16),m))}
scene.add(new THREE.HemisphereLight(0xffd6b8,0x3b2f4a,1.25));
const sunL=new THREE.DirectionalLight(0xffb27a,2.2);sunL.castShadow=true;sunL.shadow.mapSize.set(1024,1024);
{const c=sunL.shadow.camera;c.left=-16;c.right=16;c.top=16;c.bottom=-16;c.near=1;c.far=140}sunL.shadow.bias=-.0006;sunL.shadow.normalBias=.02;scene.add(sunL,sunL.target);
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.25}

function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping}return t}
const lam=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});

// ===== Chão: gramado externo, gramado central com a marca bp =====
{const g=new THREE.PlaneGeometry(2400,2400).rotateX(-Math.PI/2);
 const tex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#6f9a3d';x.fillRect(0,0,w,h);for(let i=0;i<2500;i++){x.fillStyle=`rgba(${40+Math.random()*60|0},${90+Math.random()*70|0},30,.25)`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}},true);tex.repeat.set(160,160);
 const m=new THREE.Mesh(g,lam(0xffffff,{map:tex}));m.position.y=-.05;m.receiveShadow=true;scene.add(m)}
// Gramado central com faixas de corte e a marca bp
{const sh=new THREE.Shape();sh.moveTo(-L/2,R-TW/2-3);sh.lineTo(L/2,R-TW/2-3);sh.absarc(L/2,0,R-TW/2-3,Math.PI/2,-Math.PI/2,true);sh.lineTo(-L/2,-(R-TW/2-3));sh.absarc(-L/2,0,R-TW/2-3,-Math.PI/2,Math.PI/2,true);
 const g=new THREE.ShapeGeometry(sh,48).rotateX(Math.PI/2);g.scale(1,-1,1);
 // UV em metros para as faixas
 const pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/24,pos.getZ(i)/24);
 const tex=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#7fb048';x.fillRect(0,0,w,h);x.fillStyle='#74a540';x.fillRect(0,0,w/2,h)},true);
 const m=new THREE.Mesh(g,lam(0xffffff,{map:tex,side:THREE.DoubleSide}));m.position.y=.01;m.receiveShadow=true;scene.add(m);
 const logo=canvasTex(1024,512,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='rgba(255,63,164,.92)';x.beginPath();x.ellipse(w/2,h/2,w/2-12,h/2-12,0,0,7);x.fill();
  x.lineWidth=22;x.strokeStyle='#fff';x.stroke();x.fillStyle='#fff';x.font='italic 900 300px system-ui,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('bp',w/2,h/2+10)});
 const lg=new THREE.Mesh(new THREE.PlaneGeometry(120,60).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:logo,transparent:true,depthWrite:false}));lg.position.y=.03;scene.add(lg);
 const txt=canvasTex(1024,128,(x,w,h)=>{x.fillStyle='#fff';x.font='900 92px system-ui,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('POP GAMES · AUTÓDROMO',w/2,h/2)});
 const tt=new THREE.Mesh(new THREE.PlaneGeometry(110,14).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:txt,transparent:true,depthWrite:false,opacity:.85}));tt.position.set(0,.03,40);scene.add(tt)}

// ===== Pista: asfalto, faixas das raias, zebras rosa/branco, linha de chegada =====
const fr={p:V(0,0,0),t:V(0,0,0),n:V(0,0,0),bank:0};
function ribbon(off0,off1,y,mat,steps=480,vScale=1){const pos=[],uv=[],idx=[];let acc=0;const prev=V(0,0,0);
 for(let i=0;i<=steps;i++){const s=i/steps*LAP;centerAt(s,fr);if(i)acc+=fr.p.distanceTo(prev);prev.copy(fr.p);
  for(const [k,o] of [[0,off0],[1,off1]]){const q=fr.p.clone().addScaledVector(fr.n,o);q.y=y+Math.max(0,o+TW/2)*Math.tan(fr.bank);pos.push(q.x,q.y,q.z);uv.push(k,acc/vScale)}
  if(i<steps){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 mat.side=THREE.DoubleSide;const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m}
const asphalt=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#3b3742';x.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const v=40+Math.random()*50|0;x.fillStyle=`rgb(${v},${v-3},${v+6})`;x.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}},true);asphalt.repeat.set(3,1);
ribbon(-TW/2,TW/2,.02,new THREE.MeshStandardMaterial({map:asphalt,roughness:.92,metalness:0}),480,14);
const kerbT=canvasTex(64,64,(x,w,h)=>{x.fillStyle='#ff3fa4';x.fillRect(0,0,w,h/2);x.fillStyle='#fff';x.fillRect(0,h/2,w,h/2)},true);
ribbon(-TW/2-1.4,-TW/2,.03,lam(0xffffff,{map:kerbT}),480,3);ribbon(TW/2,TW/2+1.4,.03,lam(0xffffff,{map:kerbT}),480,3);
// Linhas das raias (tracejadas) e muretas
const dash=canvasTex(16,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.75)';x.fillRect(0,0,w,h*.55)},true);
for(let l=1;l<LANES;l++){const o=laneOff(l)-LANE_W/2;const m=ribbon(o-.07,o+.07,.035,new THREE.MeshBasicMaterial({map:dash,transparent:true,depthWrite:false}),480,6);m.receiveShadow=false}
// Muro externo de verdade: faixa vertical
{const pos=[],idx=[],steps=240;for(let i=0;i<=steps;i++){centerAt(i/steps*LAP,fr);const o=TW/2+5.2,q=fr.p.clone().addScaledVector(fr.n,o);const y0=(o)*Math.tan(fr.bank)*.5;pos.push(q.x,y0,q.z,q.x,y0+1.1,q.z);if(i<steps){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const wallT=canvasTex(512,32,(x,w,h)=>{x.fillStyle='#1b1430';x.fillRect(0,0,w,h);x.fillStyle='#ff3fa4';x.font='900 22px system-ui';x.textBaseline='middle';for(let i=0;i<4;i++)x.fillText('BIKE POP',10+i*128,h/2)},true);
 const uv=[];for(let i=0;i<=steps;i++){uv.push(i*1.2,1,i*1.2,0)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 scene.add(new THREE.Mesh(g,lam(0xffffff,{map:wallT,side:THREE.DoubleSide})))}
// Linha de largada/chegada quadriculada
{const t=canvasTex(256,32,(x,w,h)=>{for(let i=0;i<16;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#111':'#fff';x.fillRect(i*16,j*16,16,16)}});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2,TW).rotateX(-Math.PI/2),lam(0xffffff,{map:t}));centerAt(0,fr);m.position.copy(fr.p);m.position.y=.045;scene.add(m)}

// Linha de chegada na meta (quando a meta não cai no pórtico): faixa quadriculada + placa CHEGADA
const finishLine=new THREE.Group();
{const t=canvasTex(256,32,(x,w,h)=>{for(let i=0;i<16;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#111':'#fff';x.fillRect(i*16,j*16,16,16)}});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2,TW).rotateX(-Math.PI/2),lam(0xffffff,{map:t}));m.position.y=.046;finishLine.add(m);
 const sign=canvasTex(512,96,(x,w,h)=>{x.fillStyle='#ffd24a';x.fillRect(0,0,w,h);x.fillStyle='#1a1030';x.font='900 64px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillText('🏁 CHEGADA',w/2,h/2+3)});
 for(const z of [-TW/2-2.2,TW/2+2.2]){const p=new THREE.Mesh(new THREE.BoxGeometry(.3,3.2,.3),lam(0xe9e4ff));p.position.set(0,1.6,z);finishLine.add(p);
  const b=new THREE.Mesh(new THREE.PlaneGeometry(4,.75),new THREE.MeshBasicMaterial({map:sign,side:THREE.DoubleSide}));b.position.set(0,3.4,z);b.rotation.y=Math.PI/2;finishLine.add(b)}
 scene.add(finishLine)}
let finishAt=null;
function placeFinish(){const at=sim.mode==='time'?null:sim.goal;if(at===finishAt)return;finishAt=at;const s=at==null?0:((at%LAP)+LAP)%LAP;
 finishLine.visible=at!=null&&s>3&&s<LAP-3;if(!finishLine.visible)return;centerAt(at,fr);finishLine.position.copy(fr.p);finishLine.rotation.y=Math.atan2(-fr.t.z,fr.t.x)}
// ===== Pórtico de largada com as 5 luzes =====
const gantryLights=[];
{const g=new THREE.Group();centerAt(0,fr);g.position.copy(fr.p);
 const pil=new THREE.BoxGeometry(.8,8,.8),pm=lam(0x24203a);
 for(const z of [-TW/2-1.6,TW/2+1.6]){const p=new THREE.Mesh(pil,pm);p.position.set(0,4,z);p.castShadow=true;g.add(p)}
 const sign=canvasTex(1024,160,(x,w,h)=>{const gr=x.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#ff3fa4');gr.addColorStop(1,'#7b3dff');x.fillStyle=gr;x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='italic 900 96px system-ui,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('POP GAMES',w/2-170,h/2+4);x.font='900 52px system-ui';x.fillStyle='#ffd34a';x.fillText('LARGADA · CHEGADA',w/2+250,h/2+4)});
 const beam=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.2,TW+4.4),[pm,pm,pm,pm,lam(0xffffff,{map:sign}),lam(0xffffff,{map:sign})]);beam.position.set(0,8.2,0);beam.castShadow=true;g.add(beam);
 for(let i=0;i<5;i++){const l=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:0x2a1c40}));l.position.set(-.62,6.6,(i-2)*1.2);l.rotation.y=-Math.PI/2;g.add(l);gantryLights.push(l)}
 scene.add(g)}

// ===== Arquibancadas com torcida =====
const crowdCols=[0xff3fa4,0x35e0ff,0xffd24a,0xffffff,0x7dff6b,0xb57bff,0xff8a3d,0x1d1d26];
function stand(cx,cz,len,face){const g=new THREE.Group(),steps=7,dep=1.6,hgt=.9;
 const mat=lam(0x3a3354);for(let i=0;i<steps;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(len,hgt*(i+1),dep),mat);b.position.set(0,hgt*(i+1)/2,face*(i*dep));b.castShadow=i===steps-1;b.receiveShadow=true;g.add(b)}
 const roof=new THREE.Mesh(new THREE.BoxGeometry(len+2,.4,steps*dep+2),lam(0xece6ff));roof.scale.z=.55;roof.position.set(0,hgt*steps+7,face*(steps*dep-2));g.add(roof);
 for(const x of [-len/2,0,len/2]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,hgt*steps+7,8),lam(0xd0c8e8));c.position.set(x,(hgt*steps+7)/2,face*(steps*dep+.6));g.add(c)}
 // torcida: um bloquinho por pessoa
 const per=Math.floor(len/.9),n=per*steps,body=new THREE.BoxGeometry(.5,.9,.4);const im=new THREE.InstancedMesh(body,lam(0xffffff),n);const m=new THREE.Matrix4(),c=new THREE.Color();let k=0;
 for(let i=0;i<steps;i++)for(let j=0;j<per;j++){if(Math.random()<.18){continue}m.makeTranslation(-len/2+.45+j*.9+(Math.random()-.5)*.2,hgt*(i+1)+.45,face*(i*dep));im.setMatrixAt(k,m);c.setHex(crowdCols[Math.random()*crowdCols.length|0]);im.setColorAt(k,c);k++}
 im.count=k;g.add(im);g.userData.crowd=im;g.position.set(cx,0,cz);scene.add(g);return g}
const stands=[stand(0,R+TW/2+8,170,1),stand(0,-(R+TW/2+8),120,-1)];
// ===== Torres de iluminação, árvores e montanhas =====
{const pole=new THREE.CylinderGeometry(.35,.5,26,8),pm=lam(0xcfc6e6),head=new THREE.BoxGeometry(4,2,.8),hm=new THREE.MeshBasicMaterial({color:0xfff3c8});
 for(const [x,z] of [[-L/2-R-14,0],[L/2+R+14,0],[-L/2,-R-34],[L/2,-R-34],[-L/2+20,R+34],[L/2-20,R+34]]){const p=new THREE.Mesh(pole,pm);p.position.set(x,13,z);scene.add(p);const h=new THREE.Mesh(head,hm);h.position.set(x,26,z);h.lookAt(0,0,0);scene.add(h)}}
{const cone=new THREE.ConeGeometry(3,9,7).translate(0,6,0),trunk=new THREE.CylinderGeometry(.4,.5,2,6).translate(0,1,0);
 const geo=mergeGeometries([cone,trunk].map(g=>g.toNonIndexed()));const n=260,im=new THREE.InstancedMesh(geo,lam(0x2f6b3a),n),m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=V(1,1,1);let k=0;
 for(let i=0;i<n*3&&k<n;i++){const a=Math.random()*Math.PI*2,r=230+Math.random()*260,x=Math.cos(a)*r*1.4,z=Math.sin(a)*r;if(Math.abs(z)<R+60&&Math.abs(x)<L/2+R+40)continue;const sc=.7+Math.random()*.9;s.set(sc,sc*(.8+Math.random()*.6),sc);m.compose(V(x,0,z),q,s);im.setMatrixAt(k++,m)}
 im.count=k;scene.add(im)}
{const mts=[];for(let i=0;i<40;i++){const a=i/40*Math.PI*2,r=900+Math.random()*150,h=60+Math.random()*120;const g=new THREE.ConeGeometry(110+Math.random()*80,h,5).translate(Math.cos(a)*r,h/2-5,Math.sin(a)*r);mts.push(g.toNonIndexed())}
 scene.add(new THREE.Mesh(mergeGeometries(mts),lam(0x8d5a7a,{flatShading:true})))}


// ===== Jogo =====
// Configuração (tudo ajustável aqui)
const CFG={
 sprints:[200,500,1000],          // metros
 tempos:[30,60],                  // segundos
 bots:[0,3,5,7],                    // quantos bots
 kmhPorToque:5.4,                 // km/h por toque/s (alternado)
 kmhMax:64,                       // limite de velocidade
 mesmoLado:.5,                    // toque repetido no mesmo lado vale só isto (o aviso só aparece no 2º seguido)
 suave:.35,                       // quanto cada toque novo muda a cadência medida (0–1; maior = responde mais rápido)
 impulso:.9,                      // km/h ganhos na hora a cada toque alternado (sensação de pedalada)
 aceleracao:3.2,arrasto:1.4,      // resposta da bike (subir / perder velocidade)
 vibrar:true,                     // vibração curta a cada toque
 botKmh:[33,47],                  // faixa de velocidade dos bots (fácil → difícil)
 servidor:new URLSearchParams(location.search).get('srv')||'wss://bike-pop-race.renato-vilelas-personal.workers.dev', // salas ao vivo (Cloudflare)
 envio:.12                        // s entre cada envio da sua posição para a sala
};
const BOT_NAMES=['Ana Souza','Bruno Lima','Carla Dias','Diego Reis','Elisa Rocha','Fábio Nunes','Gabi Torres','Hugo Melo','Isa Prado','João Alves','Karen Luz','Leo Martins'];
const FEM=new Set(['Ana','Carla','Elisa','Gabi','Isa','Karen']);
const COLORS=['#ff3fa4','#35e0ff','#ffd84a','#7dff6b','#b57bff','#ff8a3d','#3dff9e','#ff5a5a','#5a8cff','#ffffff'];
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('bpr.'+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem('bpr.'+k,JSON.stringify(v))}catch(e){}}};
let me={name:store.get('name',''),sex:store.get('sex','m')};
let sim={mode:'distance',goal:500,dur:30,bots:5,room:null,phase:'menu',cd:0,t:0,done:0,endT:0};
let POP=null,riders=[],player=null,qi=0;
const ghost=null;const QS=[{n:'Alta',px:1,ride:260},{n:'Média',px:.8,ride:170},{n:'Baixa',px:.62,ride:110}];
const short=full=>{const w=full.trim().split(/\s+/);return w.length>1?w[0]+' '+w[1][0]+'.':w[0]};
const fmtT=s=>{s=Math.max(0,s);return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')+','+Math.floor(s*10%10)};
const fmtM=v=>Math.round(Math.max(0,v)).toLocaleString('pt-BR');const fmt1=v=>v.toFixed(1).replace('.',',');
const escH=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function newRider(o,slot){const i=slot;
 const r={ph:Math.random()*9,...o,name:short(o.full),color:COLORS[i%COLORS.length],kit:o.kit||(i%2?'verm':'azul'),hue:0,fit:.86+Math.random()*.28,
  lane:slot%LANES,laneT:slot%LANES,dist:-Math.floor(slot/LANES)*3.2,kmh:0,rpm:0,pedal:Math.random()*6,fin:null,mesh:null,bt:0};
 r.start=r.dist;r.mesh=makePopCyclist(POP,r);scene.add(r.mesh);return r}
// Gerador de números com semente: na sala, os bots são iguais nos dois celulares (mesma semente, mesmo passo fixo).
function rng(seed){seed>>>=0;return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
// st = largada vinda da sala ({at,seed,cfg,players}); sem st = corrida sozinho contra bots.
function setupRace(st){for(const r of riders)scene.remove(r.mesh);riders=[];
 if(st)Object.assign(sim,{mode:st.cfg.mode,goal:st.cfg.goal,dur:st.cfg.dur,bots:st.cfg.bots});
 const R=rng(st?st.seed:Math.random()*2**31);
 const humans=st?st.players.map(p=>p.id===NET.you?{full:me.name||'Você',sex:me.sex,kind:'me',kit:'verm'}:{full:p.name,sex:p.sex,kind:'friend',id:p.id,kit:'azul'})
  :[{full:me.name||'Você',sex:me.sex,kind:'me',kit:'verm'}];
 const names=[...BOT_NAMES].sort(()=>R()-.5),bots=[];
 for(let i=0;i<sim.bots;i++){const n=names[i];bots.push({full:n+' 🤖',sex:FEM.has(n.split(' ')[0])?'f':'m',kind:'bot',lvl:i/Math.max(1,sim.bots-1),ph:R()*9})}
 // sozinho: você larga no meio do grid; na sala: a ordem da sala (igual nos dois celulares)
 const list=[...humans,...bots];riders=list.map((o,i)=>newRider(o,st?i:(i===0?2:i<=2?i-1:i)));player=riders.find(r=>r.kind==='me');
 tpsEma=0;lastTap=0;sameRun=0;lastSide='';sendT=0;Object.assign(sim,{phase:'countdown',cd:3.99,t:0,done:0,endT:0,at:st?st.at:null});show('race');feed('');}
// ===== Polegares =====
// Metade esquerda da tela = polegar esquerdo, metade direita = direito (a tela toda vale, sem vão entre os botões).
// Cadência = média suave do intervalo entre toques: responde já no 2º toque, sem esperar 1 s de janela.
// Cada toque alternado gira meia volta do pé de vela do seu ciclista e dá um pequeno impulso na hora.
let lastSide='',lastTap=0,tpsEma=0,sameRun=0,wrongT=0,autoPedal=QP.has('auto');
function tap(side){if(sim.phase!=='race'&&sim.phase!=='countdown')return;
 const now=performance.now()/1000;const ok=side!==lastSide;lastSide=side;sameRun=ok?0:sameRun+1;if(sameRun>=2)wrongT=.9;
 flash(side,ok);if(CFG.vibrar&&navigator.vibrate)try{navigator.vibrate(ok?5:20)}catch(e){}
 if(sim.phase!=='race'||!player)return;
 const gap=now-lastTap;lastTap=now;const w=ok?1:CFG.mesmoLado;
 if(gap>0&&gap<1.2){const inst=Math.min(14,1/gap)*w;tpsEma+=(inst-tpsEma)*CFG.suave}else tpsEma=Math.max(tpsEma,1.5*w);
 if(ok){player.kmh=Math.min(CFG.kmhMax,player.kmh+CFG.impulso);player.pedalT=(player.pedalT??player.pedal)+Math.PI}}
function cadence(now){const idle=now-lastTap;if(idle>.45)tpsEma*=Math.max(0,1-(idle-.45)*.12);return tpsEma}
const fx={L:null,R:null};
function flash(side,ok){const el=$(side==='L'?'padL':'padR');if(!fx[side]){fx[side]=document.createElement('i');fx[side].className='fx';el.appendChild(fx[side])}
 fx[side].style.background=ok?'':'radial-gradient(circle,rgba(255,59,59,.7),transparent 65%)';
 fx[side].animate([{opacity:1,transform:'scale(.85)'},{opacity:0,transform:'scale(1.15)'}],{duration:220,easing:'ease-out'})}
const sideOf=x=>x<innerWidth/2?'L':'R';
$('wrap').addEventListener('pointerdown',e=>{if(sim.phase!=='race'&&sim.phase!=='countdown')return;if(e.target.closest('button'))return;e.preventDefault();tap(sideOf(e.clientX))},{passive:false});
addEventListener('keydown',e=>{if(e.repeat)return;const k=e.key.toLowerCase();if(k==='a'||k==='arrowleft')tap('L');if(k==='l'||k==='arrowright')tap('R')});
document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());

// ===== Simulação =====
let autoT=0;
function step(dt){if(sim.game==='forca')return stepForca(dt);
 if(sim.phase==='countdown'){const b=Math.ceil(sim.cd);if(sim.at)sim.cd=(sim.at-srvNow())/1000;else sim.cd-=dt;if(Math.ceil(sim.cd)!==b&&sim.cd>0)beep(440);if(sim.cd<=0){sim.phase='race';sim.t=0;beep(880);feed('🚦 VALENDO! Alterne os polegares')}return}
 if(sim.phase!=='race'&&sim.phase!=='done')return;
 const now=performance.now()/1000;if(sim.phase==='race'){sim.t=sim.at?Math.max(sim.t,(srvNow()-sim.at)/1000):sim.t+dt;
  if(autoPedal){autoT+=dt;const rate=7.5+2*Math.sin(sim.t*.7);while(autoT>1/rate){autoT-=1/rate;tap(lastSide==='L'?'R':'L')}}}
 for(const r of riders){let target;
  if(r.kind==='bot'){botAdvance(r,sim.phase==='race'?sim.t:r.bt+dt);r.rpm=r.kmh*2.5}
  else if(r.kind==='friend'){// posição que chega da sala, prevista pela velocidade e suavizada
   if(r.netAt!=null){const pred=r.netD+r.netKmh/3.6*Math.min(1,(performance.now()-r.netAt)/1000);r.dist+=(pred-r.dist)*Math.min(1,dt*6);r.kmh+=(r.netKmh-r.kmh)*Math.min(1,dt*5)}
   if(r.netFin!=null&&r.fin==null){r.fin=r.netFin;sim.done++;if(sim.done===1)feed('🏁 '+r.name+' cruzou primeiro')}r.rpm=r.kmh*2.5}
  else{const c=sim.phase==='race'?cadence(now):0;target=Math.min(CFG.kmhMax,c*CFG.kmhPorToque);r.tps=c;
   if(r.fin!=null||sim.phase==='done')target=sim.phase==='done'?0:18;
   const k=target>r.kmh?CFG.aceleracao:CFG.arrasto;r.kmh+=(target-r.kmh)*Math.min(1,dt*k);r.rpm=Math.min(180,(r.tps||0)*12);r.dist+=r.kmh/3.6*dt}if(r.kind==='me'&&r.pedalT!=null){r.pedal+=(r.pedalT-r.pedal)*Math.min(1,dt*14);if(r.pedalT-r.pedal>Math.PI*2)r.pedal=r.pedalT-Math.PI*2}else r.pedal+=Math.max(r.rpm,r.kmh*2.2)/60*dt*Math.PI*2;
  if(r.kind==='me'&&sim.phase==='race'&&sim.mode==='distance'&&r.fin==null&&r.dist>=sim.goal){r.fin=sim.t;sim.done++;
   feed(sim.done===1?'🏆 Você venceu!':'🏁 Você cruzou em '+sim.done+'º');beep(1200);netSend(true)}}
 lanes(dt);
 if(sim.phase==='race'){
  // na sala, espera o amigo cruzar (até 20 s depois de você)
  const people=riders.filter(r=>r.kind!=='bot'&&!r.left),allIn=people.every(r=>r.fin!=null);
  const end=sim.mode==='time'?sim.t>=sim.dur:(player.fin!=null&&(allIn||!NET.room?sim.t-Math.max(...people.map(r=>r.fin??0))>1.6:sim.t-player.fin>20))||(sim.done>=riders.length);
  if(NET.room&&(sendT+=dt)>=CFG.envio){sendT=0;netSend()}
  if(end){sim.phase='done';sim.endT=0;finish()}}
 else sim.endT+=dt;
 if(wrongT>0)wrongT-=dt;}
// Bots: passo fixo de 0,05 s a partir da largada (mesmo resultado em qualquer celular).
function botAdvance(r,t){const h=.05,[a,b]=CFG.botKmh,base=a+(b-a)*r.lvl;
 while(r.bt+h<=t){r.bt+=h;const tt=r.bt;let target=base*(1+.06*Math.sin(tt*.5+r.ph)+.03*Math.sin(tt*1.7+r.ph*2))*(tt<2.5?tt/2.5:1);
  const prog=sim.mode==='distance'?Math.max(0,r.dist)/sim.goal:tt/sim.dur;if(prog>.82)target*=1.07;if(r.fin!=null)target=18;
  const k=target>r.kmh?CFG.aceleracao:CFG.arrasto;r.kmh+=(target-r.kmh)*Math.min(1,h*k);r.dist+=r.kmh/3.6*h;
  if(sim.mode==='distance'&&r.fin==null&&r.dist>=sim.goal){r.fin=tt;sim.done++;if(sim.done===1)feed('🏁 '+r.name+' cruzou primeiro')}}}
function lanes(dt){const ord=[...riders].sort((a,b)=>b.dist-a.dist);
 ord.forEach((r,i)=>{const ah=ord.slice(Math.max(0,i-4),i).find(o=>o.dist-r.dist<3&&o.dist>r.dist-.5&&Math.abs(o.lane-r.lane)<.9);if(ah)r.laneT=Math.max(0,Math.min(LANES-1,ah.lane+(ah.lane>=LANES-1?-1:1)));
  r.lane+=(r.laneT-r.lane)*Math.min(1,dt*1.2)})}
const score=r=>sim.mode==='time'?r.dist:(r.fin!=null?1e6-r.fin:r.dist);
const ordered=()=>[...riders].sort((a,b)=>score(b)-score(a));

// ===== Cena por quadro =====
const camPos=V(0,6,R+20),look=V(0,0,0),want=V(0,0,0),rot=new THREE.Matrix4(),side=V(0,0,0),UP=V(0,1,0);
const blobTex=canvasTex(64,64,(x)=>{const g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
const blobs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1,2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false}),16);scene.add(blobs);
const ring=new THREE.Mesh(new THREE.RingGeometry(.9,1.15,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xff3fa4,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(ring);
function placeRider(r){centerAt(r.dist,fr);const o=laneOff(r.lane);const g=r.mesh;g.position.copy(fr.p).addScaledVector(fr.n,o);g.position.y=.06+Math.max(0,o+TW/2)*Math.tan(fr.bank);
 side.crossVectors(UP,fr.t).normalize();const up=V(0,0,0).crossVectors(fr.t,side);rot.makeBasis(side,up,fr.t);g.quaternion.setFromRotationMatrix(rot);g.rotateZ(-fr.bank*.9)}
let camK='grid',camT=0;
function updateScene(dt){if(sim.game==='forca')return sceneForca(dt);placeFinish();const m=new THREE.Matrix4(),s=V(1,1,1);let bi=0;
 for(const r of riders){placeRider(r);const dc=r.mesh.position.distanceTo(camera.position);r.mesh.visible=dc<QS[qi].ride;
  if(r.mesh.visible)posePop(r.mesh,r.pedal,dc<30);
  if(bi<16&&r.mesh.visible&&!(sunL.castShadow&&dc<14)){m.compose(V(r.mesh.position.x,r.mesh.position.y+.04,r.mesh.position.z),r.mesh.quaternion,s);blobs.setMatrixAt(bi++,m)}}
 blobs.count=bi;blobs.instanceMatrix.needsUpdate=true;
 const on=sim.phase==='countdown'?Math.min(5,Math.floor((4-sim.cd)*5/3)):0,go=sim.phase==='race'&&sim.t<2.5;
 gantryLights.forEach((l,i)=>l.material.color.setHex(go?0x43f2a4:i<on?0xff3b3b:0x2a1c40));
 const jump=sim.phase==='done'||(sim.phase==='race'&&sim.t<3);for(const st of stands)st.userData.crowd.position.y=jump?Math.abs(Math.sin(performance.now()/160))*.25:0;
 if(!player)return;const fp=player.mesh.position;centerAt(player.dist,fr);
 sunL.target.position.copy(fp);sunL.position.copy(fp).addScaledVector(SHDIR,60);ring.position.set(fp.x,fp.y+.06,fp.z);
 // Câmera em pé (9:16): atrás e um pouco acima do jogador; mais baixa e lateral quando corre rápido; no fim, gira de frente.
 const sp=Math.min(1,player.kmh/50);
 if(sim.phase==='countdown'||sim.phase==='menu'){want.copy(fp).addScaledVector(fr.t,-7).addScaledVector(fr.n,-.8);want.y+=3.4;look.copy(fp).addScaledVector(fr.t,3);look.y+=.2}
 else if(sim.phase==='done'){const a=Math.min(1,sim.endT/2.5);want.copy(fp).addScaledVector(fr.t,-6+12*a).addScaledVector(fr.n,-4*a);want.y+=2.2;look.copy(fp);look.y+=1}
 else{// atrás do jogador, quase no eixo dele: o ciclista fica no centro da tela, acima dos polegares
  want.copy(fp).addScaledVector(fr.t,-6.5+1.3*sp).addScaledVector(fr.n,-.35*sp);want.y+=3.2-.7*sp;look.copy(fp).addScaledVector(fr.t,3);look.y+=.1}
 camPos.lerp(want,Math.min(1,dt*4));if(camPos.distanceTo(want)>30)camPos.copy(want);camera.position.copy(camPos);camera.lookAt(look);
 const fov=58+10*sp*(sim.phase==='race'?1:0);if(Math.abs(camera.fov-fov)>.1){camera.fov+=(fov-camera.fov)*Math.min(1,dt*2);camera.updateProjectionMatrix()}}

// ===== HUD =====
const lbls=[];for(let i=0;i<6;i++){const d=document.createElement('div');d.className='lbl';$('labels').appendChild(d);lbls.push(d)}
const pv=V(0,0,0);
function hud(){if(sim.game==='forca')return TV?hudTV():hudForca();if(sim.phase!=='race'&&sim.phase!=='countdown'&&sim.phase!=='done')return;const o=ordered(),pos=o.indexOf(player)+1;
 $('hPos').innerHTML=pos+'<small>º/'+riders.length+'</small>';
 if(sim.mode==='distance'){$('hMain').textContent=fmtM(Math.min(sim.goal,player.dist))+' / '+fmtM(sim.goal)+' m';$('hBar').style.width=Math.max(0,Math.min(100,player.dist/sim.goal*100))+'%';$('hSub').textContent='⏱ '+fmtT(sim.t)}
 else{const left=Math.max(0,sim.dur-sim.t);$('hMain').textContent=fmtT(left);$('hBar').style.width=Math.min(100,sim.t/sim.dur*100)+'%';$('hSub').textContent=fmtM(player.dist)+' m'}
 $('hKmh').textContent=fmt1(player.kmh);$('hRpm').textContent=Math.round(player.rpm);
 $('gauge').style.setProperty('--v',Math.min(1,player.kmh/CFG.kmhMax));
 // trilha de progresso com todos
 const goal=sim.mode==='distance'?sim.goal:Math.max(50,...riders.map(r=>r.dist))*1.05;
 $('track').innerHTML=o.map(r=>`<i class="${r===player?'me':r.kind}" style="left:${Math.max(0,Math.min(100,r.dist/goal*100))}%;background:${r.color}"></i>`).join('');
 // nomes sobre os ciclistas próximos
 const cand=[];for(const r of riders){if(!r.mesh.visible)continue;pv.copy(r.mesh.position);pv.y+=2.1;pv.project(camera);const d=r.mesh.position.distanceTo(camera.position);if(pv.z<1&&Math.abs(pv.x)<1&&pv.y<.55&&pv.y>-.5&&d<45)cand.push([d,r,pv.x,pv.y])}
 cand.sort((a,b)=>a[0]-b[0]);
 lbls.forEach((el,i)=>{const c=cand[i];if(!c){el.style.display='none';return}const [d,r,x,y]=c;
  const t=(r===player?'VOCÊ':escH(r.name))+(r.kind==='friend'?(r.left?' (saiu)':' 👊'):'');if(el._t!==t){el.innerHTML=`<i style="background:${r.color}"></i>${t}`;el._t=t}
  el.className='lbl '+(r===player?'me':r.kind);el.style.display='block';el.style.transform=`translate(${(x+1)/2*W}px,${(1-y)/2*H}px) translate(-50%,-100%) scale(${Math.max(.6,Math.min(1.15,9/d))})`});
 // contagem e alerta de alternância
 $('cd').hidden=sim.phase!=='countdown';if(sim.phase==='countdown')$('cdN').textContent=Math.max(1,Math.ceil(sim.cd));
 $('warn').classList.toggle('on',wrongT>0&&sim.phase==='race');
 const next=lastSide==='L'?'R':'L';$('padL').classList.toggle('next',sim.phase==='race'&&next==='L');$('padR').classList.toggle('next',sim.phase==='race'&&next==='R');
 $('tip').hidden=!(sim.phase==='race'&&sim.t<4&&player.kmh<8)}
let feedT=null;function feed(t){const f=$('feed');f.textContent=t;f.classList.toggle('on',!!t);clearTimeout(feedT);if(t)feedT=setTimeout(()=>f.classList.remove('on'),2600)}

// ===== Fim =====
function finish(){const o=ordered(),pos=o.indexOf(player)+1;const key=sim.mode==='distance'?'pb_d'+sim.goal:'pb_t'+sim.dur;
 const val=sim.mode==='distance'?(player.fin??null):player.dist;const pb=store.get(key,null);
 const better=val!=null&&(pb==null||(sim.mode==='distance'?val<pb:val>pb));if(better)store.set(key,val);
 setTimeout(()=>{
  $('resT').textContent=pos===1?'🏆 VITÓRIA!':pos+'º LUGAR';
  $('resS').textContent=(sim.mode==='distance'?'Sprint '+fmtM(sim.goal)+' m':'Tempo '+sim.dur+' s')+(NET.room?' · Sala '+NET.room:' · contra bots');
  $('resList').innerHTML=o.map((r,i)=>`<p class="${r===player?'me':''}"><b>${i+1}º</b><span><i style="background:${r.color}"></i>${r===player?'Você':escH(r.name)+(r.left?' (saiu)':'')}</span><em>${sim.mode==='distance'?(r.fin!=null?fmtT(r.fin):fmtM(r.dist)+' m'):fmtM(r.dist)+' m'}</em></p>`).join('');
  $('resPb').textContent=val==null?'':better?'⭐ Novo recorde pessoal: '+(sim.mode==='distance'?fmtT(val):fmtM(val)+' m'):'Seu recorde: '+(sim.mode==='distance'?fmtT(pb):fmtM(pb)+' m');
  $('again').textContent=NET.room?'🔁 Revanche (voltar à sala)':'🔁 Correr de novo';show('result')},1800);if(NET.room&&NET.host===NET.you)netRaw({type:'end'})}

// ===== Telas =====
function show(id){$('wrap').classList.toggle('forca',sim.game==='forca');for(const s of document.querySelectorAll('.scr'))s.hidden=s.id!==id;$('hud').hidden=id!=='race';$('pads').hidden=id!=='race';$('labels').hidden=id!=='race'}
function paintMenu(){$('nm').value=me.name;document.querySelectorAll('[data-sex]').forEach(b=>b.classList.toggle('on',b.dataset.sex===me.sex));
 const m=$('modes');m.innerHTML=CFG.sprints.map(g=>`<button data-goal="${g}" class="chip ${sim.mode==='distance'&&sim.goal===g?'on':''}">🏁 ${g>=1000?g/1000+' km':g+' m'}</button>`).join('')+CFG.tempos.map(d=>`<button data-dur="${d}" class="chip ${sim.mode==='time'&&sim.dur===d?'on':''}">⏱ ${d} s</button>`).join('');
 $('nb').innerHTML=CFG.bots.map(n=>`<button data-bots="${n}" class="chip ${sim.bots===n?'on':''}">${n?n+' bots':'Sem bots'}</button>`).join('');
 const k=sim.mode==='distance'?'pb_d'+sim.goal:'pb_t'+sim.dur,pb=store.get(k,null);$('pb').textContent=pb==null?'Sem recorde ainda nesse modo':'⭐ Seu recorde: '+(sim.mode==='distance'?fmtT(pb):fmtM(pb)+' m')}
const ROOM_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(){let c='';for(let i=0;i<4;i++)c+=ROOM_CHARS[Math.random()*ROOM_CHARS.length|0];return c}
// ===== Sala ao vivo (WebSocket no Cloudflare) =====
const NET={ws:null,room:null,you:null,host:null,players:[],cfg:null,off:0,samples:[],pingT:null,want:false};
let sendT=0;
const srvNow=()=>Date.now()+NET.off;
function netRaw(o){try{if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(o))}catch(e){}}
function netSend(force){if(!NET.room||!player||(sim.phase!=='race'&&!force))return;netRaw({type:'st',d:+player.dist.toFixed(2),kmh:+player.kmh.toFixed(1),fin:player.fin})}
function netClose(){NET.want=false;clearInterval(NET.pingT);try{NET.ws&&NET.ws.close()}catch(e){}NET.ws=null;NET.room=null;NET.you=null;NET.host=null;NET.players=[]}
// jogo: 'race' (Bike Pop Race) ou 'forca' (Bike de Força); quem entra recebe o jogo da sala pelo cfg do dono.
const roomCfg=()=>NET.jogo==='forca'?{mode:'forca'}:{mode:sim.mode,goal:sim.goal,dur:sim.dur,bots:sim.bots};
function openRoom(code,host,jogo){netClose();NET.room=code;NET.want=true;NET.creator=host;NET.jogo=jogo||'race';show('room');$('rCode').textContent=code;
 $('rStart').disabled=true;$('rState').textContent='Conectando…';$('rWho').innerHTML='';paintRoomMode(host?roomCfg():null);
 let ws;try{ws=new WebSocket(CFG.servidor+'/room/'+code)}catch(e){$('rState').textContent='❌ Sem conexão com a sala.';return}
 NET.ws=ws;
 ws.onopen=()=>{netRaw({type:'hello',name:me.name||'Ciclista',sex:me.sex,cfg:host?roomCfg():undefined});
  NET.samples=[];const ping=()=>netRaw({type:'ping',t:Date.now()});ping();setTimeout(ping,300);setTimeout(ping,700);NET.pingT=setInterval(ping,3000)};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}netMsg(m)};
 ws.onclose=ev=>{if(NET.ws!==ws||!NET.want)return;const was=sim.phase;netClose();
  if(was==='race'||was==='countdown'){feed('📡 Conexão com a sala caiu')}else{show('menu');paintMenu();alertMsg(ev.code===1006?'Não deu para entrar na sala (cheia ou sem internet).':'A sala fechou.')}}}
function alertMsg(t){const el=$('pb');el.textContent='⚠️ '+t}
function netMsg(m){
 if(m.type==='pong'){const now=Date.now(),rtt=now-m.t;NET.samples.push([rtt,m.s-(m.t+rtt/2)]);NET.samples.sort((a,b)=>a[0]-b[0]);NET.samples=NET.samples.slice(0,5);NET.off=NET.samples[0][1];return}
 if(m.type==='lobby'){NET.you=m.you;NET.host=m.host;NET.players=m.players;NET.cfg=m.cfg;if(!$('room').hidden)paintRoom();return}
 if(m.type==='start'){NET.players=m.players;if(m.cfg&&m.cfg.mode==='forca')setupForca(m);else setupRace(m);return}
 if(m.type==='st'){const r=riders.find(x=>x.id===m.id);if(r){r.netD=m.d;r.netKmh=m.kmh;r.netFin=m.fin;r.netAt=performance.now()}return}
 if(m.type==='left'&&sim.game==='forca'){if(forca.bot&&forca.bot.id===m.id&&(sim.phase==='race'||sim.phase==='countdown')){forca.bot.left=true;feed('👋 '+forca.bot.name+' saiu da sala');fimForcaJa(forca.host?1:-1,true)}return}
 if(m.type==='left'){const r=riders.find(x=>x.id===m.id);if(r&&sim.phase==='race'){r.left=true;feed('👋 '+r.name+' saiu da sala')}return}
 if(m.type==='err'){$('rState').textContent='⚠️ '+m.msg}}
function paintRoomMode(c){c=c||NET.cfg;if(c&&c.mode==='forca'){$('rMode').textContent='💪 Bike de Força · 1 contra 1';return}$('rMode').textContent=c?(c.mode==='distance'?'Sprint '+(c.goal>=1000?c.goal/1000+' km':c.goal+' m'):'Tempo '+c.dur+' s')+' · '+(c.bots?c.bots+' bots':'só vocês'):'—'}
function paintRoom(){const host=NET.host===NET.you;paintRoomMode();
 $('rWho').innerHTML=NET.players.map((p,i)=>`<p><i style="background:${COLORS[i%COLORS.length]}"></i>${escH(p.id===NET.you?(me.name||'Você')+' (você)':p.name)} <em>${p.id===NET.host?'dono da sala':'pronto'}</em></p>`).join('')+(NET.players.length<2?`<p class="wait"><i></i>esperando o amigo…</p>`:'');
 const forcaRoom=NET.cfg&&NET.cfg.mode==='forca',two=NET.players.length>=2,demais=forcaRoom&&NET.players.length>2;$('rStart').hidden=!host;$('rStart').disabled=!two||demais;$('rStart').textContent=forcaRoom?'💪 Começar!':'🚦 Largar!';
 if(demais){$('rState').textContent='⚠️ O Bike de Força é 1 contra 1: a sala precisa ter só 2 pessoas.';return}
 $('rState').textContent=!two?(host?'Mande o código para o seu amigo entrar.':'Entrando…'):host?'✅ Todos na sala. Você dá a largada!':'✅ Na sala. Aguarde o dono da sala largar.'}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.sex){me.sex=d.sex;store.set('sex',me.sex)}
 if(d.goal){sim.mode='distance';sim.goal=Number(d.goal)}if(d.dur){sim.mode='time';sim.dur=Number(d.dur)}if(d.bots)sim.bots=Number(d.bots);
 if(b.id==='goBots'){netClose();setupRace()}
 if(b.id==='goParty'){netClose();location.href='party.html'}
 if(b.id==='abrirRace'){location.hash='race'}
 if(b.id==='abrirForca'){location.hash='forca'}
 if(b.id==='fJogar'){netClose();setupForca()}
 if(d.nivel){forca.nivel=d.nivel;store.set('forca_nivel',forca.nivel)}
 if(b.id==='toJogos'||b.id==='fToJogos'){history.length>1&&location.hash.length>1?history.back():(location.hash='')}
 if(b.id==='goRoom')openRoom(newCode(),true);
 if(b.id==='goJoin'){const c=$('jc').value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{4}$/.test(c)){$('jc').classList.add('bad');return}$('jc').classList.remove('bad');openRoom(c,false)}
 if(b.id==='rShare'){const txt=(NET.jogo==='forca'||NET.cfg?.mode==='forca'?'💪 Bora no Bike de Força (cabo de guerra de bike)? Abra o Bike Pop Race, toque em Bike de Força, Entrar e digite o código da sala: ':'🚴 Bora correr no Bike Pop Race? Abra o jogo, toque em Entrar e digite o código da sala: ')+NET.room;
  if(window.BikePopRace)window.BikePopRace.share(txt);else if(navigator.share)navigator.share({text:txt}).catch(()=>{});else location.href='https://wa.me/?text='+encodeURIComponent(txt)}
 if(b.id==='rStart')netRaw({type:'start'});
 if(b.id==='fRoom'){netClose();openRoom(newCode(),true,'forca')}
 if(b.id==='fJoin'){const c=$('fjc').value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{4}$/.test(c)){$('fjc').classList.add('bad');return}$('fjc').classList.remove('bad');openRoom(c,false,'forca')}
 if(b.id==='rBack'&&NET.jogo==='forca'){netClose();sairForca();return}
 if(b.id==='toMenu'&&sim.game==='forca'){netClose();sairForca();return}
 if(b.id==='again'&&sim.game==='forca'&&!NET.room){setupForca();return}
 if(b.id==='rBack'||b.id==='toMenu'){netClose();sim.phase='menu';for(const r of riders)scene.remove(r.mesh);riders=[];player=null;menuScene();show('menu')}
 if(b.id==='again'){if(NET.room&&NET.ws){show('room');paintRoom()}else if(NET.room)openRoom(NET.room,false);else setupRace()}
 if(b.id==='quit'){sim.phase='done';finish()}
 paintMenu();paintForcaMenu()});
$('nm').addEventListener('input',e=>{me.name=e.target.value.slice(0,18);store.set('name',me.name)});
$('jc').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4)});
// Fundo do menu: o seu ciclista pedalando devagar na reta.
function menuScene(){for(const r of riders)scene.remove(r.mesh);riders=[newRider({full:me.name||'Você',sex:me.sex,kind:'me',kit:'verm'},2)];player=riders[0];player.dist=40;player.kmh=14;player.rpm=60}
let menuSex=me.sex;

// ===== BIKE DE FORÇA (cabo de guerra) =====
// Duas bikes de costas, ligadas por um cabo, na reta do autódromo. Cada uma pedala para longe do centro.
// A força de cada lado é a cadência dos polegares (toques por segundo). Vence quem puxar a bike do outro
// inteira para o seu lado da linha do centro. Tudo ajustável em FORCA.
const FORCA={
 s0:110,              // onde fica a linha do centro na reta principal (metros da largada)
 dist:3,              // distância de cada bike até a linha do centro no começo (m)
 bike:.95,            // meia bike (m): vence quando a bike do outro passa inteira da linha
 ganho:.34,           // quanto 1 toque/s de vantagem acelera o cabo
 freio:1.7,           // atrito do cabo (maior = mais "pesado")
 tempo:60,            // s; no fim do tempo vence quem estiver puxando mais longe
 tv:{rpmTps:1/12,suave:2.5,folga:2.2,subir:-.07,fila:5,passo:1.9,linha:2.6},  // equipes: até 'fila' bikes em fila, 'passo' m entre elas, nova fila 'linha' m mais ao fundo
 // telão: 12 rpm valem 1 toque/s; suavização do RPM do sensor; folga da câmera nas pontas (m)
 cam:{fov:38,folga:.8,altura:1.6,inclina:.24,subir:.13},  // câmera lateral: folga nas pontas (m), altura, quanto olha de cima, quanto as bikes sobem na tela
 niveis:{facil:{n:'Fácil',tps:5.2},medio:{n:'Médio',tps:7.2},dificil:{n:'Difícil',tps:9.2}},
 bot:{onda:.10,arrancada:.28,arrancadaCada:6.5,arrancadaDura:1.2,cansa:.08}};
const forca={nivel:store.get('forca_nivel','medio'),pos:0,v:0,t:0,bot:null,botTps:0,lider:0,res:null};
const FX=()=>{centerAt(FORCA.s0,fr);return fr.p.x};
// Cabo (corda trançada), nó vermelho no meio, linha do centro e as duas metades da pista
const cabo=new THREE.Group();
{const tex=canvasTex(64,16,(x,w,h)=>{x.fillStyle='#e9d6a8';x.fillRect(0,0,w,h);x.strokeStyle='#a8875a';x.lineWidth=3;for(let i=-2;i<10;i++){x.beginPath();x.moveTo(i*8,0);x.lineTo(i*8+12,h);x.stroke()}},true);tex.repeat.set(20,1);
 const corda=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1,10,1,true).rotateZ(Math.PI/2),new THREE.MeshLambertMaterial({map:tex}));corda.castShadow=true;cabo.add(corda);cabo.userData.corda=corda;
 const no=new THREE.Mesh(new THREE.BoxGeometry(.16,.5,.16),new THREE.MeshLambertMaterial({color:0xff2d55,emissive:0x550015}));no.position.y=-.22;cabo.add(no);cabo.userData.no=no;
 cabo.visible=false;scene.add(cabo)}
const arenaF=new THREE.Group();
{centerAt(FORCA.s0,fr);const x=fr.p.x,z=R;
 const linha=new THREE.Mesh(new THREE.PlaneGeometry(.45,TW).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd24a}));linha.position.set(x,.05,z);arenaF.add(linha);
 const lado=(c,dx)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(9,TW).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.22,depthWrite:false}));m.position.set(x+dx,.045,z);arenaF.add(m)};
 lado(0xff3fa4,-4.7);lado(0x35c8ff,4.7);
 const placa=canvasTex(512,128,(c,w,h)=>{c.fillStyle='#ffd24a';c.fillRect(0,0,w,h);c.fillStyle='#1a1030';c.font='900 70px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('CENTRO',w/2,h/2+4)});
 for(const zz of [z+TW/2+1.6]){const p=new THREE.Mesh(new THREE.BoxGeometry(.18,2.6,.18),lam(0xe9e4ff));p.position.set(x,1.3,zz);arenaF.add(p);
  const b=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),new THREE.MeshBasicMaterial({map:placa,side:THREE.DoubleSide}));b.position.set(x,2.8,zz);b.rotation.y=Math.PI;arenaF.add(b)}
 arenaF.visible=false;scene.add(arenaF)}
// st = largada vinda da sala ({at,players}): o adversário é o amigo. Quem criou a sala calcula o cabo e manda a posição;
// o amigo manda só a força dele (toques/s) e mostra o cabo espelhado (cada um vê a própria bike à direita).
function setupForca(st){for(const r of riders)scene.remove(r.mesh);riders=[];sim.game='forca';
 const nv=FORCA.niveis[forca.nivel]||FORCA.niveis.medio,nome=BOT_NAMES[Math.random()*BOT_NAMES.length|0];
 player=newRider({full:me.name||'Você',sex:me.sex,kind:'me',kit:'verm'},0);
 const amigo=st&&st.players.find(p=>p.id!==NET.you);
 forca.bot=amigo?newRider({full:amigo.name,sex:amigo.sex,kind:'friend',id:amigo.id,kit:'azul'},1):newRider({full:nome+' 🤖',sex:FEM.has(nome.split(' ')[0])?'f':'m',kind:'bot',kit:'azul'},1);riders=[player,forca.bot];
 Object.assign(forca,{pos:0,v:0,t:0,botTps:0,lider:0,res:null,ph:Math.random()*9,tps:nv.tps,nome:nv.n,net:!!amigo,host:!!amigo&&NET.host===NET.you,sendT:0});
 tpsEma=0;lastTap=0;sameRun=0;lastSide='';Object.assign(sim,{phase:'countdown',cd:3.99,t:0,done:0,endT:0,at:st?st.at:null});
 cabo.visible=arenaF.visible=true;finishLine.visible=false;show('race');feed('')}
function sairForca(){sim.game=null;sim.phase='menu';cabo.visible=arenaF.visible=false;finishAt=null;menuScene();paintForcaMenu();show('forcaMenu')}
function botForca(t){const b=FORCA.bot;let f=forca.tps*(1+b.onda*Math.sin(t*.9+forca.ph)+b.onda*.6*Math.sin(t*2.3+forca.ph*2));
 if((t+forca.ph)%b.arrancadaCada<b.arrancadaDura&&t>2)f*=1+b.arrancada;if(t>15)f*=1-b.cansa;return t<1.2?f*t/1.2:f}
function stepForca(dt){const now=performance.now()/1000;if(TV){const k=Math.min(1,dt*FORCA.tv.suave);tvR.sa+=(tvR.a-tvR.sa)*k;tvR.sb+=(tvR.b-tvR.sb)*k;
  // cada bike gira no próprio RPM (no fim, quem perdeu é arrastado de ré)
  for(const r of riders){r.rpmS+=((tvRpm[r.bike]||0)-r.rpmS)*k;const perdeu=sim.phase==='done'&&(forca.res==='win')===(r.kind==='bot');r.pedal+=perdeu?dt*3:r.rpmS/30*Math.PI*dt}
  if(sim.phase==='espera')return}
 if(sim.phase==='countdown'){const b=Math.ceil(sim.cd);if(sim.at)sim.cd=(sim.at-srvNow())/1000;else sim.cd-=dt;if(Math.ceil(sim.cd)!==b&&sim.cd>0)beep(440);if(sim.cd<=0){sim.phase='race';sim.t=0;beep(880);feed(TV?'💪 PUXA! Pedalem forte!':'💪 PUXA! Alterne os polegares')}return}
 if(sim.phase==='race'){sim.t=sim.at?Math.max(sim.t,(srvNow()-sim.at)/1000):sim.t+dt;forca.t=sim.t;
  if(autoPedal){autoT+=dt;const rate=+QP.get('auto')||8.5;while(autoT>1/rate){autoT-=1/rate;tap(lastSide==='L'?'R':'L')}tpsEma=rate}
  const eu=TV?tvR.sa*FORCA.tv.rpmTps:cadence(now),op=forca.bot;player.tps=eu;
  if(TV)forca.botTps=tvR.sb*FORCA.tv.rpmTps;else if(forca.net){const alvo=op.netKmh??0;forca.botTps+=(alvo-forca.botTps)*Math.min(1,dt*6)}else forca.botTps=botForca(sim.t);
  if(forca.net&&!forca.host){// o amigo segue a posição que vem de quem criou a sala (espelhada)
   const alvo=-(op.netD??0),antes=forca.pos;forca.pos+=(alvo-forca.pos)*Math.min(1,dt*8);forca.v=(forca.pos-antes)/Math.max(dt,1e-3);
   if(op.netFin!=null)return fimForcaJa(alvo>0?1:-1)}
  else if(TV&&tvSeg){const antes=forca.pos;forca.pos+=(tvAlvo-forca.pos)*Math.min(1,dt*8);forca.v=(forca.pos-antes)/Math.max(dt,1e-3)}
  else{forca.v+=((eu-forca.botTps)*FORCA.ganho-forca.v*FORCA.freio)*dt;forca.pos+=forca.v*dt}
  if(forca.net&&(forca.sendT+=dt)>=CFG.envio){forca.sendT=0;netForca()}
  const lim=FORCA.dist+FORCA.bike,lider=Math.sign(Math.round(forca.pos*3));
  if(lider!==forca.lider&&lider){forca.lider=lider;feed(TV?'🔥 '+(lider>0?player:forca.bot).name+' está puxando!':lider>0?'🔥 Você está puxando!':'😬 Ele está puxando! Mais rápido!');if(CFG.vibrar&&navigator.vibrate)try{navigator.vibrate(lider>0?30:[40,40,40])}catch(e){}}
  if(TV&&tvSeg){}  // no Pop Live quem decide o fim é o tablet
  else if(forca.net&&!forca.host){if(sim.t>=FORCA.tempo+6)fimForcaJa(forca.pos>0?1:-1)}
  else if(forca.pos>=lim||forca.pos<=-lim||sim.t>=FORCA.tempo)fimForcaJa(forca.pos>0?1:-1)}
 else if(sim.phase==='done'){sim.endT+=dt;forca.v*=.9;if(forca.res==='win')forca.pos+=dt*.6;else forca.pos-=dt*.6}
 // pedaladas: você gira pelos toques; o bot pela força dele; quem perde é arrastado para trás
 if(player.pedalT!=null){player.pedal+=(player.pedalT-player.pedal)*Math.min(1,dt*14);if(player.pedalT-player.pedal>Math.PI*2)player.pedal=player.pedalT-Math.PI*2}
 if(!TV){const vb=sim.phase==='done'?(forca.res==='win'?0:6):forca.botTps;forca.bot.pedal+=vb*Math.PI*dt;
 if(sim.phase==='done'&&forca.res==='lose'){player.pedalT=null;player.pedal+=dt*3}}
 if(wrongT>0)wrongT-=dt}
function netForca(){netRaw({type:'st',d:+(forca.host?forca.pos:0).toFixed(3),kmh:+(player.tps||0).toFixed(2),fin:forca.res?+sim.t.toFixed(2):null})}
// lado: 1 = você venceu; wo = o outro saiu da sala
function fimForcaJa(lado,wo){if(sim.phase==='done')return;const lim=FORCA.dist+FORCA.bike;forca.res=lado>0?'win':'lose';forca.wo=!!wo;
 if(!wo)forca.pos=Math.max(-lim,Math.min(lim,forca.pos));sim.phase='done';sim.endT=0;if(forca.net&&forca.host){netForca();netRaw({type:'end'})}fimForca()}
function fimForca(){if(TV)return fimTV();const won=forca.res==='win';beep(won?1200:300);
 const key='forca_pb_'+forca.nivel,pb=forca.net?null:store.get(key,null),better=!forca.net&&won&&(pb==null||sim.t<pb);if(better)store.set(key,sim.t);
 feed(forca.wo?'👋 '+forca.bot.name+' saiu: vitória para você':won?'🏆 Você puxou '+forca.bot.name+' até o centro!':'💥 '+forca.bot.name+' te puxou até o centro');
 setTimeout(()=>{$('resT').textContent=won?'🏆 VITÓRIA!':'DERROTA';$('resS').textContent=forca.net?'Bike de Força · Sala '+NET.room:'Bike de Força · bot '+forca.nome;
  const d=Math.abs(forca.pos).toFixed(1).replace('.',',');
  const eu=`<p class="me"><b>${won?'1º':'2º'}</b><span><i style="background:${COLORS[0]}"></i>Você</span><em>${won?fmtT(sim.t):'—'}</em></p>`,ele=`<p><b>${won?'2º':'1º'}</b><span><i style="background:${COLORS[1]}"></i>${escH(forca.bot.name)}${forca.wo?' (saiu)':''}</span><em>${won?'—':fmtT(sim.t)}</em></p>`;
  $('resList').innerHTML=won?eu+ele:ele+eu;
  $('resPb').textContent=forca.net?'':better?'⭐ Vitória mais rápida no '+forca.nome+': '+fmtT(sim.t):pb!=null?'Sua vitória mais rápida no '+forca.nome+': '+fmtT(pb):won?'':'Dica: alterne os polegares sem parar, o mais rápido que conseguir';
  $('again').textContent=forca.net?'🔁 Revanche (voltar à sala)':'🔁 Jogar de novo';show('result')},2200)}
const camF=V(0,0,0),lookF=V(0,0,0);
function placeF(r,x,dir,fila){const g=r.mesh;g.position.set(x,.06,R+(fila||0)*FORCA.tv.linha);g.rotation.set(0,dir>0?Math.PI/2:-Math.PI/2,0);g.visible=true}
function sceneForca(dt){const x0=FX(),d=FORCA.dist,pX=x0-d-forca.pos,bX=x0+d-forca.pos;
 if(TV){const T=FORCA.tv,col=i=>(i%T.fila)*T.passo+(Math.floor(i/T.fila)%2)*T.passo/2;tvTimes.a.forEach((r,i)=>placeF(r,pX-col(i),-1,Math.floor(i/T.fila)));tvTimes.b.forEach((r,i)=>placeF(r,bX+col(i),1,Math.floor(i/T.fila)));tvGomos()}
 else{if(player)placeF(player,pX,-1);if(forca.bot)placeF(forca.bot,bX,1)}
 for(const r of riders)posePop(r.mesh,r.pedal,true);blobs.count=0;
 // cabo do selim de uma bike ao selim da outra (balança um pouco com a força)
 const a=V(pX+.62,.95,R),b=V(bX-.62,.95,R),c=cabo.userData.corda;cabo.position.copy(a).add(b).multiplyScalar(.5);c.scale.set(a.distanceTo(b),1,1);
 const sway=sim.phase==='race'?Math.sin(performance.now()/90)*.02*Math.min(1,Math.abs(forca.v)*3):0;cabo.position.y+=sway;
 cabo.userData.no.position.x=0;ring.position.set(pX,.12,R);ring.visible=!TV;
 const jump=sim.phase==='done'||(sim.phase==='race'&&Math.abs(forca.pos)>1.5);for(const st of stands)st.userData.crowd.position.y=jump?Math.abs(Math.sin(performance.now()/160))*.25:0;
 sunL.target.position.set(x0,0,R);sunL.position.set(x0,0,R).addScaledVector(SHDIR,60);
 // câmera: alta, do lado de dentro da pista, olhando as duas bikes e a torcida ao fundo
 const k=sim.phase==='done'?Math.min(1,sim.endT/2):0;
 // na lateral: as duas bikes de perfil, o cabo atravessando a tela e a torcida ao fundo.
 // A distância é calculada pela largura da tela, para as duas bikes caberem inteiras em qualquer celular.
 const C=FORCA.cam,vf=C.fov*Math.PI/180,hf=2*Math.atan(Math.tan(vf/2)*camera.aspect),meia=FORCA.dist+FORCA.bike+C.folga+(TV?(Math.min(FORCA.tv.fila,Math.max(tvTimes.a.length,tvTimes.b.length))-1)*FORCA.tv.passo:0);
 const D=(meia+(TV?FORCA.tv.folga:0))/Math.tan(hf/2)*(1-.22*k),mid=(pX+bX)/2,fundo=TV?Math.floor((Math.max(tvTimes.a.length,tvTimes.b.length)-1)/FORCA.tv.fila)*FORCA.tv.linha/2:0;
 camF.set(mid,C.altura+D*C.inclina,R-D+fundo);lookF.set(mid,.9-D*Math.tan(vf*(TV?FORCA.tv.subir:C.subir)),R+fundo);
 camPos.lerp(camF,Math.min(1,dt*3));if(camPos.distanceTo(camF)>40)camPos.copy(camF);camera.position.copy(camPos);camera.lookAt(lookF);
 if(Math.abs(camera.fov-C.fov)>.1){camera.fov=C.fov;camera.updateProjectionMatrix()}}
function hudForca(){if(sim.phase!=='race'&&sim.phase!=='countdown'&&sim.phase!=='done')return;
 const lim=FORCA.dist+FORCA.bike,p=Math.max(-1,Math.min(1,forca.pos/lim));
 $('fNo').style.left=(50+p*50)+'%';$('fFill').style.left=p<0?(50+p*50)+'%':'50%';$('fFill').style.width=Math.abs(p*50)+'%';$('fFill').className=p>=0?'me':'bot';
 $('fBot').textContent=forca.bot?forca.bot.name:'Bot';$('fIco').textContent=forca.net?'👊':'🤖';$('fTempo').textContent=fmtT(Math.max(0,FORCA.tempo-sim.t));
 const mx=12;$('fEu').style.width=Math.min(100,(player.tps||0)/mx*100)+'%';$('fEle').style.width=Math.min(100,forca.botTps/mx*100)+'%';
 // nomes sobre as duas bikes
 [player,forca.bot].forEach((r,i)=>{const el=lbls[i];if(!r){el.style.display='none';return}pv.copy(r.mesh.position);pv.y+=1.95;pv.project(camera);
  const t=r===player?'VOCÊ':escH(r.name);if(el._t!==t){el.innerHTML=`<i style="background:${r.color}"></i>${t}`;el._t=t}
  el.className='lbl '+(r===player?'me':'bot');el.style.display='block';el.style.transform=`translate(${(pv.x+1)/2*W}px,${(1-pv.y)/2*H}px) translate(-50%,-100%)`});
 for(let i=2;i<lbls.length;i++)lbls[i].style.display='none';
 $('cd').hidden=sim.phase!=='countdown';if(sim.phase==='countdown')$('cdN').textContent=Math.max(1,Math.ceil(sim.cd));
 $('warn').classList.toggle('on',wrongT>0&&sim.phase==='race');
 const next=lastSide==='L'?'R':'L';$('padL').classList.toggle('next',sim.phase==='race'&&next==='L');$('padR').classList.toggle('next',sim.phase==='race'&&next==='R');
 $('tip').hidden=!(sim.phase==='race'&&sim.t<4&&(player.tps||0)<3)}
function paintForcaMenu(){if(!$('nmF'))return;$('nmF').value=me.name;document.querySelectorAll('[data-sexf]').forEach(b=>b.classList.toggle('on',b.dataset.sexf===me.sex));
 document.querySelectorAll('[data-nivel]').forEach(b=>b.classList.toggle('on',b.dataset.nivel===forca.nivel));
 const pb=store.get('forca_pb_'+forca.nivel,null);$('fPb').textContent=pb==null?'Ainda sem vitória nesse nível':'⭐ Vitória mais rápida: '+fmtT(pb)}
$('nmF').addEventListener('input',e=>{me.name=e.target.value.slice(0,18);store.set('name',me.name)});
$('fjc').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sexf]');if(b){me.sex=b.dataset.sexf;store.set('sex',me.sex);paintForcaMenu()}});

// ===== Som curto (sem arquivos) =====
let actx=null;function beep(f){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f;g.gain.value=.08;o.connect(g);g.connect(actx.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+.18);o.stop(actx.currentTime+.2)}catch(e){}}

// ===== Qualidade automática e laço =====
function applyQ(){sunL.castShadow=qi===0;const px=Math.min(1.5,devicePixelRatio)*stageScale*QS[qi].px;renderer.setPixelRatio(1);renderer.setSize(Math.round(W*px),Math.round(H*px),false);canvas.style.width=W+'px';canvas.style.height=H+'px'}
let last=performance.now(),fpsAvg=60,slow=0,fpsT=0;window.__frames=0;
function loop(now){const raw=Math.min(.25,(now-last)/1000);last=now;const dt=Math.min(.05,raw);window.__frames++;
 fpsAvg=fpsAvg*.94+(1/Math.max(.001,raw))*.06;if(fpsAvg<40&&qi<QS.length-1){if((slow+=raw)>3){qi++;slow=0;applyQ()}}else slow=0;
 if(sim.phase==='menu'){if(player){if(menuSex!==me.sex){menuSex=me.sex;menuScene()}player.dist+=player.kmh/3.6*dt;player.pedal+=player.rpm/60*dt*Math.PI*2}}else step(dt);
 updateScene(dt);hud();renderer.render(scene,camera);
 if((fpsT+=raw)>.5){fpsT=0;$('fps').textContent=Math.round(fpsAvg)+' fps · '+QS[qi].n}
 requestAnimationFrame(loop)}
camRef=camera;
window.__ready=loadPop().then(P=>{POP=P;fit();applyQ();menuScene();paintMenu();if(TV){tvPreparar({});if(tvPend)tvEstado(tvPend)}else telaInicial();requestAnimationFrame(loop);
 // Pronto: tira a tela de carregamento (o palco já está no tamanho do celular).
 document.documentElement.classList.remove('booting');$('boot')?.remove()});
// ===== Telão do Pop Play: Cabo de Guerra com as bikes de verdade =====
// Comandos (postMessage {pp:'forca',cmd,...} ou window.__tv.cmd(...)):
//  preparar {a:{bike,nome,sex},b:{...},tempo}  · largar · rpm {a,b} · cancelar
// O telão responde ao tablet (window.parent) com {pp:'forca',ev:'estado'|'fim',...}.
// a = bike desafiante (lado direito, rosa); b = bike desafiada (lado esquerdo, azul).
const tvR={a:0,b:0,sa:0,sb:0},tvCfg={a:[],b:[]},tvTimes={a:[],b:[]},tvRpm={};
const tvLista=v=>(Array.isArray(v)?v:v&&typeof v==='object'?[v]:[]);  // sem limite: só o número de bikes na aula
const tvUm=o=>(o.bike?'Bike '+o.bike:'Bike ?')+(o.nome?' · '+o.nome:'');
// 1 contra 1: "Bike 12 · Ana"; em equipe: "Equipe Rosa" / "Equipe Azul"
const tvNome=(l,lado)=>l.length>1?'Equipe '+(lado==='a'?'Rosa':'Azul'):tvUm(l[0]||{});
// pedaços de cabo entre as bikes da mesma equipe
const gomos=[];function tvGomos(){let n=0;for(const [l,dir] of [[tvTimes.a,-1],[tvTimes.b,1]])for(let i=1;i<l.length;i++){const r0=l[i-1].mesh.position,r1=l[i].mesh.position;if(Math.abs(r0.z-r1.z)>.1)continue;
 let g=gomos[n];if(!g){g=cabo.userData.corda.clone();scene.add(g);gomos.push(g)}const a=V(r0.x+.62*dir,.95,r0.z),b=V(r1.x-.62*dir,.95,r1.z);g.position.copy(a).add(b).multiplyScalar(.5);g.scale.set(a.distanceTo(b),1,1);g.visible=true;n++}
 for(;n<gomos.length;n++)gomos[n].visible=false}
function tvPreparar(c){tvCfg.a=tvLista(c.a);tvCfg.b=tvLista(c.b);if(!tvCfg.a.length)tvCfg.a=[{}];if(!tvCfg.b.length)tvCfg.b=[{}];if(c.tempo)FORCA.tempo=Math.max(10,Math.min(600,+c.tempo||60));
 for(const r of riders)scene.remove(r.mesh);riders=[];sim.game='forca';tvR.a=tvR.b=tvR.sa=tvR.sb=0;
 const mk=(o,kind,kit,i)=>{const r=newRider({full:tvUm(o),sex:o.sex==='f'?'f':'m',kind,kit},i);r.bike=o.bike;r.rpmS=0;r.pedalT=null;return r};
 tvTimes.a=tvCfg.a.map((o,i)=>mk(o,'me','verm',i*2));tvTimes.b=tvCfg.b.map((o,i)=>mk(o,'bot','azul',i*2+1));
 player=tvTimes.a[0];forca.bot=tvTimes.b[0];riders=[...tvTimes.a,...tvTimes.b];player.name=tvNome(tvCfg.a,'a');forca.bot.name=tvNome(tvCfg.b,'b');
 while(lbls.length<riders.length){const d=document.createElement('div');d.className='lbl';$('labels').appendChild(d);lbls.push(d)}
 Object.assign(forca,{pos:0,v:0,t:0,botTps:0,lider:0,res:null,net:false,host:false});
 Object.assign(sim,{phase:'espera',cd:0,t:0,done:0,endT:0,at:null});cabo.visible=arenaF.visible=true;finishLine.visible=false;show('race');$('pads').hidden=true;feed('');$('tvFim').hidden=true}
function tvLargar(){if(sim.phase!=='espera')return;sim.phase='countdown';sim.cd=3.99;sim.t=0;$('tvFim').hidden=true}
function tvMsg(o){try{if(parent!==window)parent.postMessage(Object.assign({pp:'forca'},o),'*')}catch(e){}}
function fimTV(){const a=forca.res==='win',w=a?player:forca.bot,porTempo=forca.porTempo??sim.t>=FORCA.tempo;beep(1200);tvMsg({ev:'fim',vencedor:a?'a':'b',t:+sim.t.toFixed(1),porTempo});
 const lado=a?tvTimes.a:tvTimes.b;feed('');setTimeout(()=>{$('tvVenc').textContent=w.name;$('tvBikes').textContent=lado.length>1?'Bikes '+lado.map(r=>r.bike).join(', '):'';$('tvComo').textContent=porTempo?'puxou mais longe no fim do tempo':'puxou o adversário até o centro em '+fmtT(sim.t);$('tvFim').hidden=false},1600)}
function tvCmd(m){if(!m)return;if(m.cmd==='preparar')tvPreparar(m);else if(m.cmd==='largar')tvLargar();else if(m.cmd==='cancelar')tvPreparar({a:tvCfg.a,b:tvCfg.b});
 else if(m.cmd==='rpm'){const lim=v=>Math.max(0,Math.min(200,+v||0));
  if(m.bikes&&typeof m.bikes==='object'){for(const k in m.bikes)tvRpm[k]=lim(m.bikes[k])}else{for(const r of tvTimes.a)tvRpm[r.bike]=lim(m.a);for(const r of tvTimes.b)tvRpm[r.bike]=lim(m.b)}
  const med=l=>l.length?l.reduce((s,r)=>s+(tvRpm[r.bike]||0),0)/l.length:0;tvR.a=med(tvTimes.a);tvR.b=med(tvTimes.b)}}
addEventListener('message',e=>{const m=e.data;if(m&&m.pp==='forca'&&m.cmd)tvCmd(m)});window.__tv={cmd:tvCmd};
// Pop Live (receiver): o tablet calcula o cabo e manda o estado em render(state). state.play:
// {id,fase:'espera'|'countdown'|'race'|'done',tempo,cd,t,pos(-1..1, + = lado a),venc:'a'|'b',porTempo,a:[{bike,nome,sex,rpm}],b:[...]}
let tvSeg=false,tvChave='',tvAlvo=0,tvPend=null;
function tvEstado(st){if(!st||!Array.isArray(st.a)||!Array.isArray(st.b))return;if(!POP){tvPend=st;return}tvSeg=true;
 const chave=st.id+'|'+JSON.stringify([st.a,st.b].map(l=>l.map(o=>[o.bike,o.nome,o.sex])));
 if(chave!==tvChave||(st.fase==='espera'&&sim.phase!=='espera')){tvChave=chave;tvPreparar({a:st.a,b:st.b,tempo:st.tempo});forca.porTempo=undefined}
 if(st.tempo)FORCA.tempo=+st.tempo;
 const bikes={};for(const o of [...st.a,...st.b])bikes[o.bike]=o.rpm;tvCmd({cmd:'rpm',bikes});
 tvAlvo=Math.max(-1,Math.min(1,+st.pos||0))*(FORCA.dist+FORCA.bike);
 if(st.fase==='countdown'){if(sim.phase==='espera')tvLargar();if(sim.phase==='countdown')sim.cd=Math.max(.01,+st.cd||0)}
 if(st.fase==='race'){if(sim.phase==='espera'||sim.phase==='countdown'){sim.phase='race';beep(880);feed('💪 PUXA! Pedalem forte!')}sim.t=+st.t||0}
 if(st.fase==='done'&&sim.phase!=='done'){sim.t=+st.t||sim.t;forca.pos=tvAlvo;forca.porTempo=!!st.porTempo;fimForcaJa(st.venc==='a'?1:-1)}}
window.render=s=>tvEstado(s&&s.play?s.play:s);
let tvEnvT=0;
function hudTV(){const lim=FORCA.dist+FORCA.bike,p=Math.max(-1,Math.min(1,forca.pos/lim));
 $('tNo').style.left=(50+p*50)+'%';$('tFill').style.left=p<0?(50+p*50)+'%':'50%';$('tFill').style.width=Math.abs(p*50)+'%';$('tFill').className=p>=0?'a':'b';
 const eq=tvTimes.a.length>1||tvTimes.b.length>1;$('tNa').textContent=tvNome(tvCfg.a,'a')+(eq?' ('+tvTimes.a.length+')':'');$('tNb').textContent=tvNome(tvCfg.b,'b')+(eq?' ('+tvTimes.b.length+')':'');$('tMa').textContent=$('tMb').textContent=eq?'RPM MÉDIO':'RPM';$('tRa').textContent=Math.round(tvR.sa);$('tRb').textContent=Math.round(tvR.sb);
 $('tTempo').textContent=sim.phase==='espera'?fmtT(FORCA.tempo):fmtT(Math.max(0,FORCA.tempo-sim.t));
 $('tEsp').hidden=sim.phase!=='espera';
 riders.forEach((r,i)=>{const el=lbls[i],b=r.kind==='bot',o=(b?tvCfg.b:tvCfg.a)[(b?tvTimes.b:tvTimes.a).indexOf(r)]||{};pv.copy(r.mesh.position);pv.y+=1.95;pv.project(camera);
  const t=escH((o.bike||'?')+(o.nome&&!eq?' · '+o.nome.split(' ')[0]:''));if(el._t!==t){el.innerHTML=`<i style="background:${b?'#35e0ff':'#ff3fa4'}"></i>${t}`;el._t=t}
  el.className='lbl '+(b?'bot':'me')+(eq?' eq':'');el.style.display='block';el.style.transform=`translate(${(pv.x+1)/2*W}px,${(1-pv.y)/2*H}px) translate(-50%,-100%)`});
 for(let i=riders.length;i<lbls.length;i++)lbls[i].style.display='none';
 $('cd').hidden=sim.phase!=='countdown';if(sim.phase==='countdown')$('cdN').textContent=Math.max(1,Math.ceil(sim.cd));
 if((tvEnvT+=1)%15===0)tvMsg({ev:'estado',fase:sim.phase,pos:+(p).toFixed(3),t:+sim.t.toFixed(1)})}
// Tela inicial = lista de jogos; #race abre o menu do Bike Pop Race (o voltar do Android volta para a lista)
const telaDoHash=()=>location.hash==='#race'||QP.get('room')||QP.get('sala')?'menu':location.hash==='#forca'?'forcaMenu':'jogos';
function telaInicial(){if(sim.phase!=='menu'&&sim.phase)return;paintForcaMenu();show(telaDoHash())}
addEventListener('hashchange',()=>{if(!$('menu').hidden||!$('jogos').hidden||!$('forcaMenu').hidden){paintForcaMenu();show(telaDoHash())}});
window.__game={FORCA,forca,setupForca,sim,riders:()=>riders,tap,step,setupRace,CFG,player:()=>player,NET,openRoom};
