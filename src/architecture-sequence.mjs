/** Native sequence layout: participants are nodes, ordered messages are evidenced edges. */
export function validateSequence(graph, fail) {
  if(graph.kind!=='sequence') return;
  if(graph.lanes?.length || graph.nodes.length>12 || !graph.edges.length) throw fail('序列图需要 1–12 个参与方和消息，不能同时声明泳道');
  const ids=new Set(graph.nodes.map(n=>n.id)),orders=new Set();
  for(const n of graph.nodes) if(!['service','actor','database'].includes(n.participantType || 'service')) throw fail('序列图参与方类型无效');
  for(const e of graph.edges) {
    if(!ids.has(e.from) || !ids.has(e.to) || !Number.isInteger(e.order) || e.order<1 || e.order>500 || orders.has(e.order) || !['call','return','async'].includes(e.messageKind || 'call')) throw fail('序列消息顺序、参与方或类型无效：'+e.title);
    orders.add(e.order);
  }
  const groups=graph.fragments ?? [],groupIds=new Set();
  if(groups.length>60) throw fail('序列图片段过多');
  for(const f of groups) {
    if(!/^[\w.-]{1,120}$/.test(f.id) || groupIds.has(f.id) || !['loop','opt','alt','par','ref'].includes(f.kind) || !f.title || f.title.length>120 || !orders.has(f.start) || !orders.has(f.end) || f.start>f.end) throw fail('序列图片段无效');
    groupIds.add(f.id);
    const branches=f.branches ?? [];
    if(['alt','par'].includes(f.kind) ? branches.length<2 : branches.length>0) throw fail('alt/par 需要至少两个分支，loop/opt 不接受分支');
    let end=f.start-1;
    for(const b of branches) {
      if(!b.title || b.title.length>120 || !orders.has(b.start) || !orders.has(b.end) || b.start<=end || b.start<f.start || b.end>f.end || b.start>b.end) throw fail('序列图片段分支范围无效');
      end=b.end;
    }
    if(branches.length && (branches[0].start!==f.start || branches.at(-1).end!==f.end)) throw fail('序列图分支需要覆盖片段首尾');
  }
  for(let i=0;i<groups.length;i++) for(const b of groups.slice(i+1)) {
    const a=groups[i],overlap=a.start<=b.end && b.start<=a.end;
    const contains=(a.start<=b.start && a.end>=b.end)||(b.start<=a.start && b.end>=a.end);
    if(overlap && (!contains || (a.start===b.start && a.end===b.end))) throw fail('序列图片段只能完整嵌套，不能交叉');
  }
}

function wrap(text,width) {
  const lines=[];let row='',length=0;
  for(const c of Array.from(text)){const size=/[\u0000-\u00ff]/.test(c)?8:16;if(length+size>width && row){lines.push(row);row='';length=0;}row+=c;length+=size;}
  if(row)lines.push(row);return lines;
}

export function layoutSequence(graph) {
  const margin=64,headerWidth=184,spacing=248,headerY=24,headerHeight=60;
  const width=margin*2+headerWidth+(graph.nodes.length-1)*spacing+88;
  const nodes=graph.nodes.map((n,i)=>({id:n.id,x:margin+i*spacing,y:headerY,width:headerWidth,height:headerHeight,centerX:margin+i*spacing+headerWidth/2,participantType:n.participantType || 'service'}));
  const messages=[],fragments=(graph.fragments ?? []).map(f=>({...f,branches:(f.branches ?? []).map(b=>({...b}))}));
  for(const f of fragments) f.depth=fragments.filter(p=>p!==f && p.start<=f.start && p.end>=f.end).length;
  let cursor=120;
  for(const e of [...graph.edges].sort((a,b)=>a.order-b.order)) {
    for(const f of fragments.filter(f=>f.start===e.order).sort((a,b)=>b.end-a.end)) {f.y=cursor;cursor+=34;}
    for(const f of fragments) for(const b of f.branches.filter(b=>b.start===e.order)) {b.y=cursor;cursor+=30;}
    const from=nodes.find(n=>n.id===e.from),to=nodes.find(n=>n.id===e.to),self=from.id===to.id;
    const textWidth=self?200:Math.max(160,Math.abs(to.centerX-from.centerX)-28);
    const lines=wrap(e.title,textWidth),y=cursor+lines.length*21+10;
    const points=self?[{x:from.centerX,y},{x:from.centerX+64,y},{x:from.centerX+64,y:y+28},{x:from.centerX,y:y+28}]:[{x:from.centerX,y},{x:to.centerX,y}];
    messages.push({id:e.id,order:e.order,from:e.from,to:e.to,messageKind:e.messageKind || 'call',self,points,lines,labelX:self?from.centerX+16:(from.centerX+to.centerX)/2,labelY:y-10-(lines.length-1)*21,numberX:self?from.centerX-16:Math.min(from.centerX,to.centerX)+10,numberY:y+18});
    cursor=y+(self?55:34);
    for(const f of fragments.filter(f=>f.end===e.order).sort((a,b)=>b.depth-a.depth)) {cursor+=18;f.height=cursor-f.y;}
  }
  const height=cursor+116;
  for(const f of fragments){f.x=20+f.depth*12;f.width=width-f.x*2;}
  return {width,height,nodes,edges:[],messages,fragments,orientation:'SEQUENCE',lifelineTop:headerY+headerHeight,lifelineBottom:height-94,footerY:height-84};
}
