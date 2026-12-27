// Teste no navegador do Bike de Força online: dois celulares na mesma sala (servidor local tests/room-server.mjs na porta 8799).
// Quem cria a sala pedala a 10 toques/s e o amigo a 6: quem criou vence, o amigo perde, e os dois veem o cabo espelhado.
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const OUT=path.resolve(__dirname,'../test-output')+'/';fs.mkdirSync(OUT,{recursive:true});
const url=r=>'file://'+path.resolve(__dirname,'../app/src/main/assets/index.html')+'?srv=ws://127.0.0.1:8799&auto='+r;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
 const mk=async(nome,r)=>{const p=await b.newPage({viewport:{width:412,height:860},hasTouch:true});p.on('pageerror',x=>errs.push(nome+': '+x.message));
  await p.goto(url(r));await p.evaluate(()=>window.__ready);await p.click('#abrirForca');await p.fill('#nmF',nome);return p};
 const a=await mk('Dono',10),c=await mk('Amigo',6);
 await a.click('#fRoom');await a.waitForFunction(()=>/^[A-Z0-9]{4}$/.test(document.getElementById('rCode').textContent));const code=await a.textContent('#rCode');
 await c.fill('#fjc',code);await c.click('#fJoin');
 await a.waitForFunction(()=>!document.getElementById('rStart').disabled,null,{timeout:30000});
 const modo=await c.textContent('#rMode');if(!/Bike de Força/.test(modo))throw new Error('o amigo deveria ver a sala do Bike de Força: '+modo);
 await a.screenshot({path:OUT+'forca-sala-1.png'});await a.click('#rStart');
 for(const p of [a,c])await p.waitForFunction(()=>__game.sim.game==='forca'&&__game.sim.phase==='race',null,{timeout:120000});
 await a.waitForFunction(()=>Math.abs(__game.forca.pos)>.6,null,{timeout:120000});await c.waitForTimeout(600);
 const [pa,pc]=await Promise.all([a.evaluate(()=>__game.forca.pos),c.evaluate(()=>__game.forca.pos)]);
 if(!(pa>0&&pc<0))throw new Error(`cabo deveria estar espelhado: dono ${pa} amigo ${pc}`);
 await c.screenshot({path:OUT+'forca-sala-2-amigo.png'});
 for(const p of [a,c])await p.waitForFunction(()=>__game.sim.phase==='done',null,{timeout:300000});
 const ra=await a.evaluate(()=>__game.forca.res),rc=await c.evaluate(()=>__game.forca.res);
 if(ra!=='win'||rc!=='lose')throw new Error(`resultado errado: dono ${ra}, amigo ${rc}`);
 await c.waitForSelector('#result:not([hidden])',{timeout:60000});await c.screenshot({path:OUT+'forca-sala-3-fim.png'});
 await c.click('#again');await c.waitForSelector('#room:not([hidden])',{timeout:10000});
 if(errs.length)throw new Error(errs.join('\n'));
 console.log('PASS Bike de Força online: sala, largada juntos, cabo espelhado, mesmo resultado nos dois, revanche');await b.close()})().catch(x=>{console.error(x);process.exit(1)});
