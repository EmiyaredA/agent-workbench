import path from 'node:path';
import {syncBoardData} from '../src/board-data.mjs';
import {syncBrowserConfig} from '../src/browser-config.mjs';
const directory=path.resolve(import.meta.dirname,'../.runtime/workbench');
console.log(syncBrowserConfig(directory)?'已同步看板项目配置。':'尚未登记项目。');
console.log(JSON.stringify(syncBoardData(directory),null,2));
