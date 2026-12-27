// Gera as páginas do POP PARTY (tudo num HTML cada, sem nada externo).
// Uso: cd party && npm ci && node build.mjs [pasta de saída]   (padrão: party/dist)
import {build} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const here=new URL('.',import.meta.url).pathname,out=process.argv[2]||here+'dist';mkdirSync(out,{recursive:true});
for(const [entry,tpl,name] of [['src/proto.js','src/proto-tpl.html','prototipo.html']]){
 const r=await build({entryPoints:[here+entry],bundle:true,minify:true,format:'iife',write:false,legalComments:'none'});
 const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
 writeFileSync(out+'/'+name,readFileSync(here+tpl,'utf8').replace('/*BUNDLE*/',()=>js));console.log(out+'/'+name,(js.length/1048576).toFixed(2)+' MB')}
