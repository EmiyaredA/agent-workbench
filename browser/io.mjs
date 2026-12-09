import fs from './fs.mjs';
import path from 'path-browserify';
export const info=file=>{try{return fs.lstatSync(file);}catch(error){if(error.code==='ENOENT')return null;throw error;}};
// These operations prepare an in-memory transaction. workspace.mjs rechecks the
// disk baseline and commits its durable intent before applying any project file.
export function atomic(file,text){if(info(file)?.isSymbolicLink())throw Error('不经符号链接写入文件');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);}
export const exclusive=(directory,operation)=>operation();
