// Bike de Força no telão (?tv=1, usado pelo Pop Play do Pop Live): 16:9, equipes sem limite, o tablet comanda.
// 1) Comandos (preparar/largar/rpm): a página calcula o cabo. 2) Modo seguir (render(state.play)): só desenha.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');(async()=>{
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const S=path.resolve(__dirname,'../test-output')+'/';fs.mkdirSync(S,{recursive:true});
const p=await b.newPage({viewport:{width:1280,height:720}});const e=[];p.on('pageerror',x=>e.push(x.message));
const ok=(c,m)=>{if(!c)throw new Error(m)};
await p.goto('file://'+path.resolve(__dirname,'../app/src/main/assets/index.html')+'?tv=1');await p.evaluate(()=>window.__ready);
// 1) 3×3 por comandos; a equipe rosa (lado a) pedala mais e puxa.
await p.evaluate(()=>{__game.FORCA.dist=1.2;const l=(b,r)=>b.map(n=>({bike:n,nome:'',sex:n%2?'f':'m'}));__tv.cmd({cmd:'preparar',a:l([1,2,3]),b:l([4,5,6]),tempo:60})});
await p.waitForTimeout(800);ok(await p.evaluate(()=>__game.sim.phase==='espera'&&__game.riders().length===6),'6 ciclistas esperando');
ok(/Equipe Rosa \(3\)/.test(await p.textContent('#tNa')),'nome da equipe rosa');
await p.screenshot({path:S+'tv-1espera.png'});
await p.evaluate(()=>{__tv.cmd({cmd:'largar'});window.__i=setInterval(()=>__tv.cmd({cmd:'rpm',bikes:{1:110,2:105,3:100,4:60,5:55,6:65}}),200)});
await p.waitForFunction(()=>__game.sim.phase==='race',null,{timeout:30000});await p.waitForTimeout(2500);await p.screenshot({path:S+'tv-2corrida.png'});
await p.waitForFunction(()=>__game.sim.phase==='done',null,{timeout:120000});await p.waitForFunction(()=>!document.getElementById('tvFim').hidden,null,{timeout:10000});
ok(!(await p.isHidden('#tvFim')),'vencedor no telão');ok(/Rosa/.test(await p.textContent('#tvVenc')),'rosa vence');await p.screenshot({path:S+'tv-3fim.png'});
await p.evaluate(()=>clearInterval(__i));
// 2) Modo seguir: o estado do tablet manda; 1×1 com nomes.
const st=x=>({play:{jogo:'forca',id:99,fase:'espera',tempo:45,cd:0,t:0,pos:0,venc:null,porTempo:false,a:[{bike:12,nome:'Ana',sex:'f',rpm:90}],b:[{bike:7,nome:'Rob',sex:'m',rpm:80}],...x}});
await p.evaluate(s=>render(s),st({}));await p.waitForTimeout(800);
ok(await p.evaluate(()=>__game.sim.phase==='espera'&&__game.riders().length===2),'1×1 esperando');
await p.evaluate(s=>render(s),st({fase:'race',t:2,pos:-.6}));await p.waitForTimeout(1500);
ok(await p.evaluate(()=>__game.sim.phase==='race'&&__game.forca.pos<-1),'segue a posição do tablet (azul puxando)');
await p.evaluate(s=>render(s),st({fase:'done',t:20,pos:-.4,venc:'b',porTempo:true}));await p.waitForFunction(()=>!document.getElementById('tvFim').hidden,null,{timeout:10000});
ok(/Bike 7/.test(await p.textContent('#tvVenc'))||/Rob/.test(await p.textContent('#tvVenc')),'vencedor azul no tempo');await p.screenshot({path:S+'tv-4seguir.png'});
if(e.length)throw new Error(e.join('\n'));console.log('PASS Bike de Força no telão: 3×3 por comandos e 1×1 seguindo o tablet');await b.close()})().catch(x=>{console.error(x);process.exit(1)});
