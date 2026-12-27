// Gera as páginas do POP PARTY (cada uma num único HTML, sem nada externo) e o Worker do servidor.
// Uso: cd party && npm ci && node build.mjs [pasta]            → pasta/public/*.html + pasta/worker.mjs (padrão: party/dist)
//      node build.mjs --loja ../../loja-pop                     → copia para loja-pop/games/pop-party (servidor publicado)
import {build} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const here=new URL('.',import.meta.url).pathname;const a=process.argv.slice(2);
const out=a[0]==='--loja'?a[1].replace(/\/$/,'')+'/games/pop-party':(a[0]||here+'dist');
mkdirSync(out+'/public',{recursive:true});
const PAGES=[['src/tv.js','src/tv-tpl.html','telao.html'],['src/celular.js','src/celular-tpl.html','celular.html'],['src/prof.js','src/prof-tpl.html','professor.html'],['src/proto.js','src/proto-tpl.html','prototipo.html']];
for(const [entry,tpl,name] of PAGES){
 const r=await build({entryPoints:[here+entry],bundle:true,minify:true,format:'iife',target:'es2020',write:false,legalComments:'none'});
 const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
 writeFileSync(`${out}/public/${name}`,readFileSync(here+tpl,'utf8').replace('/*BUNDLE*/',()=>js));console.log(name,(js.length/1048576).toFixed(2)+' MB')}
// Servidor: um arquivo só, legível (sem minificar), para o Cloudflare.
const w=await build({absWorkingDir:here,entryPoints:[here+'server/worker.mjs'],bundle:true,format:'esm',target:'es2022',write:false,legalComments:'none'});
writeFileSync(out+'/worker.mjs','// GERADO a partir de rvilelas1984/bike-pop-race (party/server). Não edite aqui: edite lá e rode party/build.mjs --loja.\n'+w.outputFiles[0].text);
console.log('worker.mjs ok →',out);
