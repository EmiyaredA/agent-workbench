import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {syncBoardData} from '../src/board-data.mjs';
import {syncBrowserConfig} from '../src/browser-config.mjs';
const root=path.resolve('.');
const resources={};
const licenseFiles=Object.entries(JSON.parse(fs.readFileSync('package-lock.json','utf8')).packages).filter(([name])=>name.startsWith('node_modules/')).flatMap(([name])=>['LICENSE','LICENSE.txt','LICENSE.md','license','license.txt'].map(file=>path.join(name,file)).filter(file=>fs.existsSync(file)));
const licenses=licenseFiles.map(file=>'\n--- '+file+' ---\n'+fs.readFileSync(file,'utf8')).join('');
function walk(folder){for(const item of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,item.name);if(item.isDirectory())walk(file);else resources['/program/'+path.relative(root,file).split(path.sep).join('/')]=fs.readFileSync(file,'utf8');}}
walk('templates');walk('skills/agent-workbench');
const aliases={'node:events':'events/events.js','node:buffer':'buffer/index.js','node:stream':'stream-browserify','node:url':'browser/url.mjs','node:fs':'browser/fs.mjs','node:path':'path-browserify','node:crypto':'browser/crypto.mjs','node:child_process':'browser/process.mjs','node:os':'browser/os.mjs','mini-trellis-core/mem':'browser/mini.mjs','/vendor/marked.js':'marked','/vendor/purify.js':'dompurify'};
const bundle=await build({entryPoints:['browser/main.mjs'],bundle:true,write:false,platform:'browser',format:'esm',minify:true,target:'chrome120',inject:['browser/globals.mjs'],define:{'import.meta.url':JSON.stringify('file:///program/src/module.mjs')},plugins:[{name:'file-board',setup(b){
 b.onLoad({filter:/web\/app\.js$/},()=>({contents:fs.readFileSync('web/app.js','utf8').replaceAll('/assets/kurisu-avatar.png','data:image/png;base64,'+fs.readFileSync('web/assets/kurisu-avatar.png').toString('base64')),loader:'js'}));
 b.onResolve({filter:/^awb:program$/},()=>({path:'program',namespace:'embedded'}));b.onLoad({filter:/.*/,namespace:'embedded'},()=>({contents:'export const programFiles='+JSON.stringify(resources)+';',loader:'js'}));
 b.onResolve({filter:/.*/},args=>{
  if(args.path.endsWith('/io.mjs')||args.path==='./io.mjs')return {path:path.join(root,'browser/io.mjs')};
  const target=aliases[args.path];if(target)return {path:target.startsWith('browser/')?path.resolve(target):import.meta.resolve(target).replace('file://','')};
 });
}}],logLevel:'warning'});
let html=fs.readFileSync('web/index.html','utf8');
const data=(file,type)=>'data:'+type+';base64,'+fs.readFileSync(file).toString('base64');
html=html.replace(/<link[^>]*href="([^"]+)"[^>]*>/g,(tag,url)=>{
 const name=url.split('?')[0];if(name.endsWith('.css')){
  let css=name==='/icons/style.css'?fs.readFileSync('node_modules/@phosphor-icons/web/src/regular/style.css','utf8'):fs.readFileSync('web'+name,'utf8');
  if(name==='/icons/style.css')css=css.replace(/url\(["']?\.\/Phosphor\.(woff2|woff|ttf|svg)[^)]*\)/g,(match,ext)=>ext==='woff2'?'url('+data('node_modules/@phosphor-icons/web/src/regular/Phosphor.woff2','font/woff2')+')':'url(data:font/woff;base64,)');
  return '<style>'+css+'</style>';
 }
 const file=name==='/favicon.ico'?'web/assets/favicon.ico':'web'+name;return tag.replace(url,data(file,name.endsWith('.ico')?'image/x-icon':'image/png'));
});
const scriptBase64=Buffer.from(bundle.outputFiles[0].text).toString('base64');
html=html.replace(/<script type="module" src="\/app.js"><\/script>/,()=>'<script type="module">await import(URL.createObjectURL(new Blob([Uint8Array.from(atob("'+scriptBase64+'"),c=>c.charCodeAt(0))],{type:"text/javascript"})));</script>');
html=html.replace('</body>',()=>'<script type="application/json" id="third-party-licenses">'+JSON.stringify(licenses).replaceAll('<','\\u003c')+'</script></body>');
html=html.replace('</head>','<meta name="generator" content="agent-workbench-file-board">');
const output=process.argv[2]??'board.html';
if(fs.existsSync(output)&&!fs.readFileSync(output,'utf8').includes('agent-workbench-file-board'))throw Error('输出位置已有其他文件，未覆盖');
const dataDirectory=path.join(path.dirname(path.resolve(output)),'.runtime/workbench');syncBrowserConfig(dataDirectory);const readings=syncBoardData(dataDirectory);if(readings.some(item=>item.error))throw Error(JSON.stringify(readings.filter(item=>item.error))); 
fs.writeFileSync(output,html);console.log('Built '+path.resolve(output)+' ('+Math.round(Buffer.byteLength(html)/1024)+' KB); open directly, no server or port.');
