// Cena 3D do POP PARTY (céu, Bike City, arena suspensa, faíscas e confete), usada pelo jogo no celular.
// (O telão tem a mesma cena em tv.js.)
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {ARENA} from './arena-rules.js';
export function createScene(canvas){const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x2a0f4f,60,260);
const camera=new THREE.PerspectiveCamera(42,1,.1,1200);camera.position.set(0,16,22);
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


 return {renderer,scene,camera,sun,arena,setArenaR,get R(){return arenaR},burst,confetti,conf,stepFx,
  anim(dt,now){gear.rotation.z+=dt*.15;wheel.rotation.z-=dt*.6;motes.rotation.y+=dt*.01;const pulse=.6+.4*Math.sin(now/300);rim.material.color.setHSL(.9+.05*Math.sin(now/900),1,.5+.15*pulse)}}}
