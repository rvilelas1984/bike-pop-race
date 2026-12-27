// POP PARTY · personagens originais (feitos em código, sem arquivos externos).
// Bonecos "de coleção": cabeça grande, corpo pequeno, material plástico brilhante (verniz), olhos grandes.
// Cada personagem tem forma de cabeça, orelhas/antenas e acessório próprios; a cor pode ser trocada pelo jogador.
import * as THREE from 'three';

export const ROSTER=[
 {id:'pipo', nome:'Pipo',  cor:'#ff3fa4', topo:'antena',   acc:'bone',      desc:'Velocista animado'},
 {id:'lumi', nome:'Lumi',  cor:'#35e0ff', topo:'orelhas',  acc:'fone',      desc:'Ritmo perfeito'},
 {id:'zap',  nome:'Zap',   cor:'#ffd84a', topo:'raio',     acc:'oculos',    desc:'Energia pura'},
 {id:'mel',  nome:'Mel',   cor:'#b57bff', topo:'coque',    acc:'faixa',     desc:'Foco total'},
 {id:'tuco', nome:'Tuco',  cor:'#7dff6b', topo:'chifres',  acc:'nenhum',    desc:'Forte e teimoso'},
 {id:'nina', nome:'Nina',  cor:'#ff8a3d', topo:'orelhas2', acc:'coroa',     desc:'Rainha da pista'},
 {id:'rex',  nome:'Rex',   cor:'#5a8cff', topo:'crista',   acc:'oculos',    desc:'Estrategista'},
 {id:'bolt', nome:'Bolt',  cor:'#3dffc8', topo:'antena2',  acc:'bone',      desc:'Sempre em movimento'}
];
export const CORES=['#ff3fa4','#35e0ff','#ffd84a','#b57bff','#7dff6b','#ff8a3d','#5a8cff','#3dffc8','#ff5a5a','#ffffff'];
export const ACESSORIOS=[['nenhum','Nenhum'],['bone','Boné'],['fone','Fone'],['oculos','Óculos'],['faixa','Faixa'],['coroa','Coroa']];

const mats=new Map();
function toy(hex,o={}){const k=hex+JSON.stringify(o);if(!mats.has(k))mats.set(k,new THREE.MeshPhysicalMaterial({color:hex,roughness:.32,clearcoat:1,clearcoatRoughness:.12,...o}));return mats.get(k)}
const G={};
function geo(k,f){return G[k]||(G[k]=f())}
const shade=(hex,f)=>{const c=new THREE.Color(hex);const h={};c.getHSL(h);return new THREE.Color().setHSL(h.h,Math.min(1,h.s*1.02),Math.max(0,Math.min(1,h.l*f)))};

// Monta o personagem. Altura ≈ 1,5. Origem nos pés. Devolve um Group com userData.parts para animar.
export function makeChar(def,opt={}){
 const cor=opt.cor||def.cor,acc=opt.acc??def.acc;
 const g=new THREE.Group(),root=new THREE.Group();g.add(root);
 const body=toy(cor),light=toy(shade(cor,1.28).getHex()),dark=toy(shade(cor,.62).getHex()),white=toy('#ffffff'),black=toy('#15101f',{roughness:.2}),pink=toy('#ff7fb8',{transparent:true,opacity:.75});
 // pés
 const feet=[];for(const s of [-1,1]){const f=new THREE.Mesh(geo('foot',()=>new THREE.SphereGeometry(.17,20,14).scale(1,.62,1.35)),dark);f.position.set(s*.17,.1,.03);f.castShadow=true;root.add(f);feet.push(f)}
 // corpo (pera)
 const torso=new THREE.Group();torso.position.y=.2;root.add(torso);
 const b=new THREE.Mesh(geo('body',()=>{const p=[];for(let i=0;i<=16;i++){const t=i/16;const r=Math.sin(t*Math.PI)*(.36-.1*t)+.02;p.push(new THREE.Vector2(Math.max(.001,r),t*.62))}return new THREE.LatheGeometry(p,32)}),body);b.castShadow=true;torso.add(b);
 const belly=new THREE.Mesh(geo('belly',()=>new THREE.SphereGeometry(.24,24,16).scale(1,1.05,.55)),light);belly.position.set(0,.27,.2);torso.add(belly);
 // braços
 const arms=[];for(const s of [-1,1]){const a=new THREE.Group();a.position.set(s*.33,.46,0);const m=new THREE.Mesh(geo('arm',()=>new THREE.CapsuleGeometry(.075,.26,6,12)),body);m.position.y=-.16;m.castShadow=true;a.add(m);
  const hand=new THREE.Mesh(geo('hand',()=>new THREE.SphereGeometry(.1,16,12)),light);hand.position.y=-.33;a.add(hand);a.rotation.z=s*.35;torso.add(a);arms.push(a)}
 // cabeça
 const head=new THREE.Group();head.position.y=.62+.2;root.add(head);
 const hd=new THREE.Mesh(geo('head',()=>new THREE.SphereGeometry(.46,40,28).scale(1.05,.95,.98)),body);hd.position.y=.4;hd.castShadow=true;head.add(hd);
 const muzzle=new THREE.Mesh(geo('muzzle',()=>new THREE.SphereGeometry(.24,28,18).scale(1.25,.8,.7)),light);muzzle.position.set(0,.26,.33);head.add(muzzle);
 // olhos grandes com brilho
 const eyes=[];for(const s of [-1,1]){const e=new THREE.Group();e.position.set(s*.17,.47,.37);
  const w=new THREE.Mesh(geo('eyeW',()=>new THREE.SphereGeometry(.13,24,18).scale(.85,1.1,.55)),white);e.add(w);
  const p=new THREE.Mesh(geo('eyeP',()=>new THREE.SphereGeometry(.085,20,14).scale(.8,1.05,.5)),black);p.position.set(s*-.01,-.01,.05);e.add(p);
  const hl=new THREE.Mesh(geo('eyeH',()=>new THREE.SphereGeometry(.03,10,8)),white);hl.position.set(.025,.04,.1);e.add(hl);head.add(e);eyes.push(e)}
 for(const s of [-1,1]){const c=new THREE.Mesh(geo('cheek',()=>new THREE.SphereGeometry(.06,12,8).scale(1.3,.7,.4)),pink);c.position.set(s*.3,.27,.36);head.add(c)}
 const mouth=new THREE.Mesh(geo('mouth',()=>new THREE.TorusGeometry(.07,.018,8,20,Math.PI)),black);mouth.rotation.z=Math.PI;mouth.position.set(0,.25,.5);head.add(mouth);
 // topo da cabeça (forma própria)
 const top=new THREE.Group();top.position.y=.4;head.add(top);addTop(top,def.topo,body,light,dark);
 // acessório
 addAcc(head,acc,cor);
 // sombra suave no chão
 const sh=new THREE.Mesh(geo('blob',()=>new THREE.CircleGeometry(.42,24).rotateX(-Math.PI/2)),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.28,depthWrite:false}));sh.position.y=.012;g.add(sh);
 g.userData={def,cor,root,torso,head,arms,feet,eyes,mouth,shadow:sh,t:Math.random()*10,blink:2+Math.random()*3,anim:'idle',animT:0};
 return g}

function addTop(t,kind,body,light,dark){
 const M=(gk,f,m,x,y,z,rx=0,rz=0)=>{const o=new THREE.Mesh(geo(gk,f),m);o.position.set(x,y,z);o.rotation.set(rx,0,rz);o.castShadow=true;t.add(o);return o};
 if(kind==='antena'||kind==='antena2'){for(const s of kind==='antena'?[0]:[-1,1]){M('ant',()=>new THREE.CylinderGeometry(.022,.022,.32,8),dark,s*.14,.55,0,0,s*-.3);M('antB',()=>new THREE.SphereGeometry(.08,16,12),toy('#ffd84a',{emissive:'#ffb000',emissiveIntensity:.6}),s*.24,.72,0)}}
 if(kind==='orelhas'){for(const s of [-1,1])M('earR',()=>new THREE.SphereGeometry(.16,20,14).scale(1,1,.5),body,s*.36,.36,0)}
 if(kind==='orelhas2'){for(const s of [-1,1])M('earL',()=>new THREE.ConeGeometry(.15,.36,18).scale(1,1,.6),body,s*.27,.48,0,0,s*-.35)}
 if(kind==='chifres'){for(const s of [-1,1])M('horn',()=>new THREE.ConeGeometry(.08,.26,14),light,s*.2,.48,.05,0,s*-.4)}
 if(kind==='raio'){const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(.12,.18);sh.lineTo(.04,.18);sh.lineTo(.14,.38);sh.lineTo(-.04,.14);sh.lineTo(.05,.14);sh.lineTo(-.05,0);
  M('bolt',()=>new THREE.ExtrudeGeometry(sh,{depth:.06,bevelEnabled:true,bevelSize:.015,bevelThickness:.015}).translate(-.05,0,-.03),toy('#fff6a0',{emissive:'#ffcc00',emissiveIntensity:.5}),0,.4,0)}
 if(kind==='coque')M('bun',()=>new THREE.SphereGeometry(.17,20,14),dark,0,.5,-.08);
 if(kind==='crista'){for(let i=0;i<3;i++)M('crest'+i,()=>new THREE.ConeGeometry(.07,.22-i*.04,12),light,0,.47-i*.02,.12-i*.15,-.3-i*.25)}
}
function addAcc(head,acc,cor){
 const M=(gk,f,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(geo(gk,f),m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;head.add(o);return o};
 const contrast=new THREE.Color(cor).getHSL({}).l>.6?'#2b1d4a':'#ffffff';
 if(acc==='bone'){M('capT',()=>new THREE.SphereGeometry(.47,32,16,0,Math.PI*2,0,Math.PI/2.3),toy(contrast),0,.47,0);M('capB',()=>new THREE.CylinderGeometry(.3,.3,.03,24,1,false,-Math.PI/2,Math.PI).scale(1,1,1.1),toy(contrast),0,.6,.36,.12)}
 if(acc==='fone'){M('phB',()=>new THREE.TorusGeometry(.48,.04,10,32,Math.PI),toy('#2b1d4a'),0,.42,0);for(const s of [-1,1])M('phC',()=>new THREE.CylinderGeometry(.13,.13,.1,20),toy('#ff3fa4',{emissive:'#ff3fa4',emissiveIntensity:.3}),s*.47,.4,0,0,0,Math.PI/2)}
 if(acc==='oculos'){for(const s of [-1,1])M('glass',()=>new THREE.CylinderGeometry(.11,.11,.04,22).rotateX(Math.PI/2),toy('#140c26',{roughness:.05,metalness:.4}),s*.17,.48,.48);M('glassB',()=>new THREE.BoxGeometry(.12,.025,.03),toy('#140c26'),0,.5,.5)}
 if(acc==='faixa')M('band',()=>new THREE.TorusGeometry(.43,.05,10,36).rotateX(Math.PI/2),toy(contrast),0,.6,0,-.1);
 if(acc==='coroa'){const c=M('crownB',()=>new THREE.CylinderGeometry(.2,.18,.12,20,1,true),toy('#ffd34a',{metalness:.6,roughness:.25,side:THREE.DoubleSide}),0,.9,0);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;M('crownS',()=>new THREE.ConeGeometry(.045,.12,8),toy('#ffd34a',{metalness:.6,roughness:.25}),Math.sin(a)*.19,1.01,Math.cos(a)*.19)}}
}

// Animação procedural: idle (respira, pisca), wave (acena), dance (dança), cheer (comemora pulando), sad (frustração),
// fly (lançado: inclina e gira), fall (cai girando). Chamar a cada quadro.
export function animChar(g,dt){const u=g.userData;u.t+=dt;u.animT+=dt;const t=u.t,a=u.anim;
 const {root,torso,head,arms,eyes}=u;
 root.position.y=0;root.rotation.set(0,0,0);head.rotation.set(0,0,0);torso.rotation.set(0,0,0);
 arms[0].rotation.set(0,0,-.35);arms[1].rotation.set(0,0,.35);
 const breathe=Math.sin(t*2.2)*.02;root.scale.set(1+breathe*.5,1-breathe,1+breathe*.5);
 head.rotation.z=Math.sin(t*1.3)*.05;
 if(a==='wave'){arms[1].rotation.z=2.4+Math.sin(t*10)*.35;head.rotation.z=.12}
 else if(a==='dance'){root.position.y=Math.abs(Math.sin(t*6))*.12;root.rotation.y=Math.sin(t*3)*.5;arms[0].rotation.z=-1.2-Math.sin(t*6)*.6;arms[1].rotation.z=1.2+Math.sin(t*6+1)*.6;head.rotation.z=Math.sin(t*6)*.15}
 else if(a==='cheer'){root.position.y=Math.abs(Math.sin(t*7))*.35;arms[0].rotation.z=-2.6;arms[1].rotation.z=2.6;root.scale.y*=1+Math.sin(t*14)*.04}
 else if(a==='sad'){head.rotation.x=.35;torso.rotation.x=.12;arms[0].rotation.z=-.1;arms[1].rotation.z=.1}
 else if(a==='aim'){torso.rotation.x=-.12;arms[0].rotation.z=-.8;arms[1].rotation.z=.8;root.scale.y*=.95+Math.sin(t*8)*.02}
 else if(a==='fly'){torso.rotation.x=.5;head.rotation.x=.25;arms[0].rotation.z=-1.6;arms[1].rotation.z=1.6;root.rotation.z=Math.sin(t*12)*.1}
 else if(a==='hit'){root.rotation.z=Math.sin(u.animT*30)*.3*Math.max(0,1-u.animT*2);arms[0].rotation.z=-1.8;arms[1].rotation.z=1.8}
 else if(a==='fall'){root.rotation.x=u.animT*6;root.rotation.z=u.animT*4;arms[0].rotation.z=-2.8;arms[1].rotation.z=2.8}
 // piscar
 u.blink-=dt;const bl=u.blink<0?Math.max(.1,1-Math.abs(u.blink+.06)*16):1;if(u.blink<-.12)u.blink=2+Math.random()*3.5;
 for(const e of eyes)e.scale.y=a==='fall'||a==='hit'?.35:bl;
 u.mouth.scale.set(a==='sad'?1:1.15,a==='sad'?-1:a==='cheer'||a==='dance'?1.6:1,1)}
export function setAnim(g,a){const u=g.userData;if(u.anim!==a){u.anim=a;u.animT=0}}
