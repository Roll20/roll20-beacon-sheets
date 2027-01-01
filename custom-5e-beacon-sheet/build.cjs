// Beacon distribution build. Keep the local sandbox entry points unchanged.
const fs=require('node:fs'),es=require('esbuild')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const main=read('main.js'),html=read('index.html')
const styles=Array.from(html.matchAll(/<style>([\s\S]*?)<\/style>/gi),m=>m[1])
if(!styles.length||styles.length!==(html.match(/<style/g)||[]).length)throw Error('Check style extraction')
const markup=html.split('<body>')[1].split('<script')[0].trim()
if(!markup.includes('id="app"')||!markup.includes('id="editor"'))throw Error('Missing sheet shell')
fs.mkdirSync('dist',{recursive:true})
const opts={bundle:true,minify:true,format:'iife',platform:'browser',target:'es2021',loader:{'.html':'text'},legalComments:'inline'}
es.buildSync({...opts,entryPoints:['main.js'],outfile:'dist/sheet.js',
 banner:{js:'(()=>{const mount=()=>{document.body.insertAdjacentHTML("beforeend",'+JSON.stringify(markup)+');'},
 footer:{js:'};if(document.body)mount();else document.addEventListener("DOMContentLoaded",mount,{once:true})})();'}})
fs.writeFileSync('dist/sheet.css',es.transformSync(styles.join('\n'),{loader:'css',minify:true,target:'es2021'}).code)
// Share pure functions with the browser without importing DOM code into the Mod VM.
function section(start,end){
 const a=main.indexOf(start),b=main.indexOf(end,a+start.length)
 if(a<0||b<0)throw Error('Check worker boundary '+start)
 return main.slice(a,b)
}
const source=[
 "import {initRelay} from '@roll20-official/beacon-sdk';import {num} from './model.js';import {slots as gearSlots,worn} from './equipment.js';",
 "const key='parthas_beacon_v2',noop=()=>{},cache52=()=>undefined;",
 'const '+section('esc=x=>String(x??',',cap=x=>')+';',
 'const '+section("yes=v=>v===true",',signed=')+';',
 section('function decode(t)','function inline('),
 section('function active3(', 'const condition3=').replace('data=pc','data').replace('if(data===state.monster)return 0;','').replace('(data===pc?sum4(30,target):0)+',''),
 section('function formula(raw)','async function dice('),
 section('const plain=s=>esc','async function emit31'),
 section('function plan31(','async function attackCard31'),
 section('const computed={parthas_equipment','// The SDK checks'),
 "initRelay({actions,computed,handlers:{onInit:noop,onChange:noop,onSettingsChange:noop,onSharedSettingsChange:noop,onTranslationsRequest:()=>({}),onDragOver:noop,onDropOver:noop}}).catch(e=>{if(String(e)!=='Headless')throw e});"
].join('\n')
if(/\b(document|window|localStorage|sum4)\b/.test(source))throw Error('Browser dependency in worker')
es.buildSync({...opts,stdin:{contents:source,resolveDir:__dirname},inject:['./worker-runtime.js'],define:{IN_API:'true'},outfile:'dist/worker.js'})
console.log('Beacon files built in dist/')
