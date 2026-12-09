import fs from './fs.mjs';
import {Buffer} from 'buffer';
import path from 'path-browserify';
import {bundleAsset,mime} from '../src/evidence.mjs';
export function resourceLinks(store,acceptance){
 const blob=(file,read,cache=new Map())=>{
  if(cache.has(file))return cache.get(file);
  const resource=read(file);let data=resource.data;
  const resolve=href=>{if(/^(?:[a-z]+:|\/\/|#|\/)/i.test(href))return href;const target=path.normalize(path.join(path.dirname(file),decodeURIComponent(href.split(/[?#]/)[0])));return blob(target,read,cache);};
  if(/\.css$/i.test(file))data=new TextDecoder().decode(data).replace(/url\(["']?([^)'"\s]+)["']?\)/g,(_,href)=>`url("${resolve(href)}")`);
  if(/\.html$/i.test(file)){
   const doc=new DOMParser().parseFromString(new TextDecoder().decode(data),'text/html');
   for(const el of doc.querySelectorAll('[src],[href]'))for(const attribute of ['src','href'])if(el.hasAttribute(attribute)){const href=el.getAttribute(attribute);if(el.tagName==='A'){el.removeAttribute('href');continue;}el.setAttribute(attribute,resolve(href));}
   for(const el of doc.querySelectorAll('[srcset]'))el.removeAttribute('srcset');
   const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data:; media-src data:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";doc.head.prepend(csp);data='<!doctype html>'+doc.documentElement.outerHTML;
  }
  const url=/\.html$/i.test(file)?URL.createObjectURL(new Blob([data],{type:resource.type??mime(file)})):'data:'+(resource.type??mime(file))+';base64,'+Buffer.from(data).toString('base64');cache.set(file,url);return url;
 };
 return route=>{const url=new URL(route,'https://files.invalid'),report=url.pathname.match(/^\/api\/projects\/([^/]+)\/acceptance\/report\/([^/]+)\/([^/]+)\/(.+)$/);
  try{
   if(report){const [,id,key,runId,file]=report.map(decodeURIComponent);const run=(acceptance.read(id,key).model.runs?.run??[]).find(r=>r.id===runId);if(!run)throw Error('报告轮次不存在');return blob(file,f=>bundleAsset(store,store.project(id),run,f));}
   const evidence=url.pathname.match(/^\/api\/projects\/([^/]+)\/acceptance\/evidence$/);if(evidence){const id=evidence[1],key=url.searchParams.get('id'),file=url.searchParams.get('file');return blob(file,f=>f===file?acceptance.evidence(id,key,f):{data:fs.readFileSync(store.safe(store.project(id),f,false)),type:mime(f)});}
  }catch(error){return URL.createObjectURL(new Blob([error.message],{type:'text/plain'}));}
  return route;
 };
}
