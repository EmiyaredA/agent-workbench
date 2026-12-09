import path from 'node:path';
import {marked} from 'marked';
import {createHash} from 'node:crypto';
export const historyHash=text=>createHash('sha256').update(text).digest('hex');

// Active relation paths follow moved documents; historical source/digest stay intact.
export function relocateJournalRelations(content,root,moves){
 return content.replace(/<!-- awb-record:(\{[^]*?\}) -->/g,(comment,json)=>{
  let metadata;try{metadata=JSON.parse(json);}catch{return comment;}
  let changed=false;
  for(const field of ['relatedFiles','decisionFiles'])if(Array.isArray(metadata[field]))metadata[field]=metadata[field].map(file=>{
   if(typeof file!=='string')return file;
   const target=moves.get(path.resolve(root,file));if(!target)return file;
   changed=true;return path.relative(root,target).split(path.sep).join('/');
  });
  return changed?'<!-- awb-record:'+JSON.stringify(metadata)+' -->':comment;
 });
}

// Preserve fenced examples. Relocate actual Markdown links and image destinations.
export function relocateMarkdown(content,from,to,moves){
 const rewrite=href=>{
  if(!href||/^(?:[a-z][a-z\d+.-]*:|\/|#|\?)/i.test(href))return href;
  const split=href.search(/[?#]/),raw=split<0?href:href.slice(0,split),suffix=split<0?'':href.slice(split);
  let decoded;try{decoded=decodeURIComponent(raw.replace(/\\([() ])/g,'$1'));}catch{return href;}
  const original=path.resolve(path.dirname(from),decoded),target=moves.get(original)??original;
  if(from===to&&target===original)return href;
  return path.relative(path.dirname(to),target).split(path.sep).map(part=>encodeURIComponent(part).replace(/[()]/g,char=>'%'+char.charCodeAt(0).toString(16))).join('/')+suffix;
 };
 let cursor=0,result='';
 const definitions=raw=>raw.replace(/(^[ ]{0,3}\[[^\]\n]+\]:\s*)(?:<([^>\n]+)>|([^\s]+))/gm,(all,prefix,angle,plain)=>prefix+(angle!==undefined?'<'+rewrite(angle)+'>':rewrite(plain)));
 for(const token of marked.lexer(content)){
  const position=content.indexOf(token.raw,cursor);if(position<0)continue;
  result+=definitions(content.slice(cursor,position));let raw=token.raw;
  if(!['code','html'].includes(token.type))raw=raw.split(/(`+[^`]*`+)/g).map((part,index)=>index%2?part:part.replace(/(\]\(\s*)(?:<([^>\n]+)>|([^\s)]+))/g,(all,prefix,angle,plain)=>prefix+(angle!==undefined?'<'+rewrite(angle)+'>':rewrite(plain)))).join('');
  result+=['code','html'].includes(token.type)?raw:definitions(raw);cursor=position+token.raw.length;
 }
 return result+definitions(content.slice(cursor));
}
export function legacyDecisionEntries(content,source,currentMonth='2026-12'){
 const entries=[];let current=null,month=currentMonth;
 for(const token of marked.lexer(content)){
  if(token.type==='heading'&&token.depth===2){if(current)entries.push(current);const date=token.text.match(/^(\d{4}-\d{2})-\d{2}/)?.[1];if(date)month=date;current={title:token.text,month,key:'history-'+historyHash(source+'\n'+token.text).slice(0,24),raw:token.raw};}
  else if(current)current.raw+=token.raw;
 }
 if(current)entries.push(current);return entries;
}
