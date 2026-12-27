// Ciclistas 3D da Bike Pop (assets/ciclistas-3d): modelo com esqueleto e animação "Pedalar" (1 volta do pé de vela).
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import AZUL from '../assets/ciclistas-3d/Ciclista_Azul.glb';
import VERM from '../assets/ciclistas-3d/Ciclista_Vermelho.glb';
import FAZUL from '../assets/ciclistas-3d/Ciclista_Feminina_Azul.glb';
import FVERM from '../assets/ciclistas-3d/Ciclista_Feminina_Vermelha.glb';
export async function loadPop(){const L=new GLTFLoader();
 const p=b=>new Promise((ok,err)=>L.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,err));
 const [a,v,fa,fv]=await Promise.all([p(AZUL),p(VERM),p(FAZUL),p(FVERM)]);return {azul:a,verm:v,fazul:fa,fverm:fv}}
// Troca o tom das partes azuis do uniforme/bike (pele, branco e preto ficam iguais).
function hueMat(src,hue){const m=src.clone();if(hue==null)return m;const U={uHue:{value:hue}};
 m.onBeforeCompile=s=>{s.uniforms.uHue=U.uHue;
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uHue;
vec3 rgb2hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);float e=1.0e-10;return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x);}
vec3 hsv2rgb(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
  {vec3 h=rgb2hsv(diffuseColor.rgb);float blue=smoothstep(.08,.03,abs(h.x-.62))*step(.25,h.y);h.x=fract(h.x+uHue*blue);diffuseColor.rgb=hsv2rgb(h);}`)};
 m.customProgramCacheKey=()=>'hue';m.userData.U=U;return m}
const mats=new Map();
function matFor(src,hue){const k=src.uuid+'|'+hue;if(!mats.has(k))mats.set(k,hueMat(src,hue));return mats.get(k)}
// r.sex: 'f' usa a ciclista feminina; r.kit: 'verm' ou 'azul'; r.hue: giro de cor (0..1) aplicado ao azul.
export function makePopCyclist(P,r){const f=r.sex==='f';const base=r.kit==='verm'?(f?P.fverm:P.verm):(f?P.fazul:P.azul);const root=SkeletonUtils.clone(base.scene);
 root.rotation.y=-Math.PI/2;const g=new THREE.Group();g.add(root);
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;o.material=Array.isArray(o.material)?o.material.map(m=>matFor(m,r.kit==='verm'?null:r.hue)):matFor(o.material,r.kit==='verm'?null:r.hue)}});
 const mixer=new THREE.AnimationMixer(root);const act=mixer.clipAction(base.animations[0]);act.play();
 g.userData={pop:true,mixer,act,dur:base.animations[0].duration};return g}
// a = ângulo do pé de vela (rad). Longe da câmera, atualiza menos (economia).
export function posePop(g,a,near){const u=g.userData;const t=((a/(Math.PI*2))%1+1)%1*u.dur;
 if(!near&&u.lastT!==undefined&&Math.abs(t-u.lastT)<u.dur*.08)return;u.lastT=t;u.mixer.setTime(t)}
