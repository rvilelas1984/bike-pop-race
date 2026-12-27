// Rei da Arena · regras e física (código puro, sem desenho): o mesmo arquivo roda no telão (protótipo)
// e no servidor da sala (partida oficial). Passo fixo de 1/120 s → mesmo resultado em qualquer máquina.
export const ARENA={
 raio0:9,             // raio inicial da plataforma (m)
 encolhe:.84,         // a cada rodada o raio é multiplicado por isto
 raioMin:3.6,
 tempoMira:5,         // s para escolher direção e força
 vMax:13,             // m/s com força 100% (para ≈16 m sem bater em ninguém)
 atrito:5.2,          // m/s² de desaceleração
 raioBoneco:.75,      // raio de colisão de cada personagem
 restituicao:.92,     // quanto da energia fica na batida
 tempoMax:4.5,        // s máximos de movimento por rodada
 h:1/120
};
// Posições iniciais em círculo, viradas para o centro.
export function startPositions(n,R){const out=[];const r=Math.min(R*.62,1.2+n*.35);for(let i=0;i<n;i++){const a=i/n*Math.PI*2-Math.PI/2;out.push({x:Math.cos(a)*r,z:Math.sin(a)*r})}return out}
// Mira: ângulo (rad, no plano x/z) e força 0..1 → velocidade.
export function launchVel(aim){const p=Math.max(0,Math.min(1,aim.power||0));return {vx:Math.cos(aim.angle)*p*ARENA.vMax,vz:Math.sin(aim.angle)*p*ARENA.vMax}}
// Um passo da física. bodies: [{id,x,z,vx,vz,m,out,outT}] (só os vivos se movem). Devolve eventos de batida/queda.
export function stepArena(bodies,R,t){const h=ARENA.h,ev=[];
 for(const b of bodies){if(b.out)continue;const sp=Math.hypot(b.vx,b.vz);if(sp>0){const ns=Math.max(0,sp-ARENA.atrito*h);b.vx*=ns/sp;b.vz*=ns/sp}b.x+=b.vx*h;b.z+=b.vz*h}
 const rr=ARENA.raioBoneco*2;
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){const a=bodies[i],b=bodies[j];if(a.out||b.out)continue;
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=rr||d===0)continue;const nx=dx/d,nz=dz/d;
  const rel=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;const ov=rr-d,ma=a.m||1,mb=b.m||1;
  a.x-=nx*ov*mb/(ma+mb);a.z-=nz*ov*mb/(ma+mb);b.x+=nx*ov*ma/(ma+mb);b.z+=nz*ov*ma/(ma+mb);
  if(rel>0){const j2=(1+ARENA.restituicao)*rel/(1/ma+1/mb);a.vx-=j2*nx/ma;a.vz-=j2*nz/ma;b.vx+=j2*nx/mb;b.vz+=j2*nz/mb;if(rel>1.5)ev.push({type:'hit',a:a.id,b:b.id,force:rel,x:(a.x+b.x)/2,z:(a.z+b.z)/2})}}
 for(const b of bodies){if(b.out)continue;if(Math.hypot(b.x,b.z)>R+ARENA.raioBoneco*.35){b.out=true;b.outT=t;ev.push({type:'out',id:b.id,x:b.x,z:b.z,vx:b.vx,vz:b.vz})}}
 return ev}
export const moving=bodies=>bodies.some(b=>!b.out&&Math.hypot(b.vx,b.vz)>.05);
// Roda uma rodada inteira de uma vez (servidor): devolve a linha do tempo resumida e quem caiu.
export function simulateRound(bodies,aims,R){for(const b of bodies){if(b.out)continue;const v=launchVel(aims[b.id]||{angle:0,power:0});b.vx=v.vx;b.vz=v.vz}
 const frames=[],events=[];let t=0;
 while(t<ARENA.tempoMax&&moving(bodies)){t+=ARENA.h;const ev=stepArena(bodies,R,t);for(const e of ev)events.push({...e,t});if(Math.round(t/ARENA.h)%6===0)frames.push({t,b:bodies.map(b=>[b.x,b.z,b.out?1:0])})}
 return {frames,events,dur:t}}
// Classificação: quem ficou vivo vem antes (empate: mais perto do centro); quem caiu depois fica na frente de quem caiu antes.
const nota=p=>p.alive?1e9-Math.hypot(p.x||0,p.z||0):p.outAt||0;
export function ranking(players){return [...players].sort((a,b)=>nota(b)-nota(a))}
// Raio inicial conforme o número de jogadores (até 34 cabem na arena).
export const arenaR0=n=>Math.max(ARENA.raio0,+(2.6*Math.sqrt(n)+1.5).toFixed(2));
export const RODADAS_MAX=12;
export const PREMIO=[10,6,4,2,1];
// Mira dos jogadores virtuais: mira em quem está mais perto da borda ou no centro, com erro.
export function botAim(me,others,R,rnd=Math.random){const alvos=others.filter(o=>!o.out&&o.id!==me.id);let ang,pw;
 if(alvos.length&&rnd()<.8){const t=alvos.reduce((b,o)=>{const s=Math.hypot(o.x,o.z)/R-Math.hypot(o.x-me.x,o.z-me.z)*.04;return s>b[0]?[s,o]:b},[-1e9,null])[1];
  ang=Math.atan2(t.z-me.z,t.x-me.x)+(rnd()-.5)*.5;pw=Math.min(1,.45+Math.hypot(t.x-me.x,t.z-me.z)/(R*2)+rnd()*.25)}
 else{ang=Math.atan2(-me.z,-me.x)+(rnd()-.5)*.8;pw=.25+rnd()*.3}
 // não se jogar para fora sozinho: se a direção leva para a borda com força alta, reduz
 const ex=me.x+Math.cos(ang)*pw*ARENA.vMax**2/(2*ARENA.atrito),ez=me.z+Math.sin(ang)*pw*ARENA.vMax**2/(2*ARENA.atrito);
 if(Math.hypot(ex,ez)>R*1.05)pw*=.55;return {angle:ang,power:pw}}
