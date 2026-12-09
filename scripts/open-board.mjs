import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {syncBoardData} from '../src/board-data.mjs';
import {syncBrowserConfig} from '../src/browser-config.mjs';
const root=path.resolve(import.meta.dirname,'..');
process.chdir(root);
if(!fs.existsSync('board.html')){
 try{await import('./build-board.mjs');}catch(error){console.error('请先 npm ci --ignore-scripts，再 npm run build:board；也可直接打开分发包中的 board.html。');throw error;}
}
const file=path.join(root,'board.html');
syncBrowserConfig(path.join(root,'.runtime/workbench'));syncBoardData(path.join(root,'.runtime/workbench'));
const command=process.platform==='darwin'?['open',['-a','Google Chrome',file]]:process.platform==='win32'?['cmd',['/c','start','',file]]:['xdg-open',[file]];
const result=spawnSync(...command,{stdio:'inherit'});if(result.error||result.status!==0)console.log('直接用浏览器打开：'+file);
