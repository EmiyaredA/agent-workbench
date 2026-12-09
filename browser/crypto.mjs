import {sha256} from '@noble/hashes/sha2.js';
import {Buffer} from 'buffer';
export const randomUUID=()=>crypto.randomUUID();
export const createHash=algorithm=>{
 if(algorithm!=='sha256')throw Error('不支持的摘要算法');
 const hash=sha256.create();return {update(data){hash.update(typeof data==='string'?new TextEncoder().encode(data):data);return this;},digest(format){const bytes=Buffer.from(hash.digest());return format?bytes.toString(format):bytes;}};
};
