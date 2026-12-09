import fs from 'node:fs';
import path from 'node:path';
import {atomic} from './io.mjs';
import {parseProjectConfig,browserProjectConfig} from './project-config.mjs';

export function syncBrowserConfig(dataDir) {
 const source=path.join(dataDir,'projects.json');
 if(!fs.existsSync(source))return false;
 atomic(path.join(dataDir,'projects.js'),browserProjectConfig(parseProjectConfig(fs.readFileSync(source,'utf8'))));
 return true;
}
