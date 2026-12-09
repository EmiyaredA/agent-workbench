import {Volume,createFsFromVolume} from 'memfs';
import {programFiles} from 'awb:program';
export const volume=new Volume();
const raw=createFsFromVolume(volume);
raw.mkdirSync('/data',{recursive:true});
for(const [file,text] of Object.entries(programFiles)){raw.mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});raw.writeFileSync(file,text);}
const fs=new Proxy(raw,{get(target,key){const value=target[key];return typeof value==='function' ? (...args)=>value.apply(target,args.map(arg=>arg instanceof URL ? decodeURIComponent(arg.pathname):arg)) : value;}});
export default fs;
export const readFileSync=(...args)=>fs.readFileSync(...args),existsSync=(...args)=>fs.existsSync(...args),statSync=(...args)=>fs.statSync(...args),lstatSync=(...args)=>fs.lstatSync(...args),realpathSync=(...args)=>fs.realpathSync(...args),readdirSync=(...args)=>fs.readdirSync(...args),accessSync=(...args)=>fs.accessSync(...args);
