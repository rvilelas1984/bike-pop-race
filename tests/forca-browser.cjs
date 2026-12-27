// Teste no navegador do Bike de Força (cabo de guerra): abre pela lista de jogos e vence o bot fácil pedalando 9 toques/s.
const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const S=require('path').resolve(__dirname,'../test-output')+'/';require('fs').mkdirSync(S,{recursive:true});const rate=process.argv[2]||'9';
const c=await b.newContext({viewport:{width:412,height:860},hasTouch:true});const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('file://'+require('path').resolve(__dirname,'../app/src/main/assets/index.html')+'?auto='+rate);await p.evaluate(()=>window.__ready);await p.waitForTimeout(800);await p.screenshot({path:S+'f-0hub.png'});
await p.click('#abrirForca');await p.waitForTimeout(800);await p.screenshot({path:S+'f-1menu.png'});
await p.click('[data-nivel=facil]');await p.evaluate(()=>{__game.FORCA.dist=1.2});await p.click('#fJogar');await p.waitForTimeout(1500);await p.screenshot({path:S+'f-2cd.png'});
await p.waitForFunction(()=>__game.sim.phase==='race',null,{timeout:120000});await p.waitForTimeout(4000);await p.screenshot({path:S+'f-3jogo.png'});
console.log('pos',await p.evaluate(()=>__game.forca.pos.toFixed(2)));
await p.waitForFunction(()=>__game.sim.phase==='done',null,{timeout:300000});await p.waitForTimeout(1200);await p.screenshot({path:S+'f-4fim.png'});
await p.waitForSelector('#result:not([hidden])',{timeout:60000});await p.screenshot({path:S+'f-5res.png'});
const res=await p.evaluate(()=>__game.forca.res);console.log('res',res);if(res!=='win')throw new Error('com 9 toques/s deveria vencer o bot fácil');
await p.click('#toMenu');await p.waitForTimeout(500);if(!(await p.isVisible('#forcaMenu')))throw new Error('deveria voltar ao menu do Bike de Força');
if(e.length)throw new Error(e.join('\n'));console.log('PASS Bike de Força: lista de jogos, menu, contagem, cabo de guerra contra o bot, vitória e volta ao menu');await b.close()})().catch(x=>{console.error(x);process.exit(1)});
