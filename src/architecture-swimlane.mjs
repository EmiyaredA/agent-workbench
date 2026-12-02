/** Ordered responsibility lanes; explicit steps describe process order, not runtime timing. */
export function validateSwimlanes(graph, fail) {
  const lanes=graph.lanes ?? [];
  if (!lanes.length) {
    if (graph.nodes.some(n=>n.laneId || n.step!==undefined)) throw fail('泳道节点需要声明图的 lanes');
    return;
  }
  if (lanes.length>12 || !['DOWN','RIGHT'].includes(graph.direction)) throw fail('泳道图最多 12 条泳道，direction 必须为 DOWN 或 RIGHT');
  const ids=new Set(),cells=new Set();
  for (const lane of lanes) {
    if (!/^[\w.-]{1,120}$/.test(lane.id) || ids.has(lane.id) || !lane.title || lane.title.length>80 || (lane.description?.length ?? 0)>200) throw fail('泳道 ID 重复或标题无效');
    ids.add(lane.id);
  }
  for (const node of graph.nodes) {
    if (!ids.has(node.laneId) || !Number.isInteger(node.step) || node.step<1 || node.step>200) throw fail('泳道节点的 laneId 或 step 无效：'+node.title);
    if (!Number.isInteger(node.slot ?? 0) || (node.slot ?? 0)<0 || (node.slot ?? 0)>9 || !['','activity','decision','start','end'].includes(node.shape || '')) throw fail('泳道节点的 slot 或 shape 无效：'+node.title);
    const cell=node.laneId+'/'+node.step+'/'+(node.slot ?? 0);
    if (cells.has(cell)) throw fail('同一泳道与步骤只能放一个节点：'+node.title);
    cells.add(cell);
  }
  const stageSteps=new Set();
  for(const stage of graph.stages ?? []) {
    if(!Number.isInteger(stage.step) || stage.step<1 || stage.step>200 || stageSteps.has(stage.step) || !stage.title || stage.title.length>40) throw fail('流程阶段重复或无效');
    stageSteps.add(stage.step);
  }
  if(graph.nodes.some(n=>n.shape)) {
    if(!graph.nodes.some(n=>n.shape==='start') || !graph.nodes.some(n=>n.shape==='end')) throw fail('活动泳道需要开始与结束');
    for(const n of graph.nodes) {
      const outgoing=graph.edges.filter(e=>e.from===n.id);
      if(n.shape==='start' && graph.edges.some(e=>e.to===n.id)) throw fail('开始节点不能有入边');
      if(n.shape==='end' && outgoing.length) throw fail('结束节点不能有出边');
      if(n.shape==='decision' && (outgoing.length<2 || new Set(outgoing.map(e=>e.title)).size!==outgoing.length)) throw fail('判断节点需要明确且不同的分支条件');
    }
  }
}

export function layoutSwimlane(graph) {
  if(graph.direction==='RIGHT') return horizontalFlow(graph);
  const margin=24,laneWidth=370,gutter=16,nodeWidth=300,nodeHeight=96,header=64;
  const steps=[...new Set(graph.nodes.map(n=>n.step))].sort((a,b)=>a-b);
  const incoming=new Map(steps.map(step=>[step,graph.edges.filter(e=>graph.nodes.find(n=>n.id===e.to).step===step)]));
  const rows=new Map();let bottom=margin+header;
  for (const step of steps) { bottom+=Math.max(84,incoming.get(step).length*28+36);rows.set(step,bottom);bottom+=nodeHeight; }
  const height=bottom+48,width=margin*2+graph.lanes.length*(laneWidth+gutter)-gutter;
  const lanes=graph.lanes.map((lane,index)=>({...lane,x:margin+index*(laneWidth+gutter),y:margin,width:laneWidth,height:height-margin*2,headerHeight:header,index}));
  const nodes=graph.nodes.map(node=>{
    const lane=lanes.find(l=>l.id===node.laneId);
    return {id:node.id,x:lane.x+(laneWidth-nodeWidth)/2,y:rows.get(node.step),width:nodeWidth,height:nodeHeight,laneId:node.laneId,step:node.step};
  });
  const edges=graph.edges.map(edge=>{
    const source=nodes.find(n=>n.id===edge.from),target=nodes.find(n=>n.id===edge.to);
    const lane=lanes.find(l=>l.id===source.laneId);
    const index=incoming.get(target.step).findIndex(e=>e.id===edge.id);
    const channel=target.y-28-index*28;
    const direct=source.laneId===target.laneId && steps.indexOf(target.step)===steps.indexOf(source.step)+1;
    let points,labelX,labelY;
    if (direct) {
      points=[{x:source.x+nodeWidth/2,y:source.y+nodeHeight},{x:target.x+nodeWidth/2,y:target.y}];
      labelX=target.x+nodeWidth/2+8;labelY=(source.y+nodeHeight+target.y)/2-12;
    } else {
      const right=target.x>=source.x,exit=right?source.x+nodeWidth:source.x;
      const track=right?lane.x+laneWidth-10:lane.x+10;
      points=[{x:exit,y:source.y+nodeHeight/2},{x:track,y:source.y+nodeHeight/2},{x:track,y:channel},{x:target.x+nodeWidth/2,y:channel},{x:target.x+nodeWidth/2,y:target.y}];
      labelX=(track+target.x+nodeWidth/2)/2-Math.min(190,edge.title.length*13+16)/2;labelY=channel-25;
    }
    const labelWidth=Math.min(190,edge.title.length*13+16);
    return {id:edge.id,sections:[{id:edge.id+'-route',startPoint:points[0],bendPoints:points.slice(1,-1),endPoint:points.at(-1)}],labels:[{text:edge.title,x:Math.max(4,Math.min(width-labelWidth-4,labelX)),y:labelY,width:labelWidth,height:22}]};
  });
  return {width,height,lanes,nodes,edges};
}

function horizontalFlow(graph) {
  const margin=24,headerWidth=128,top=70,gap=76,slotHeight=126;
  const steps=[...new Set(graph.nodes.map(n=>n.step))].sort((a,b)=>a-b);
  const size=n=>n.shape==='start'||n.shape==='end' ? [56,56] : n.shape==='decision' ? [138,94] : [190,70];
  let x=margin+headerWidth;
  const columns=steps.map(step=>{
    const width=Math.max(...graph.nodes.filter(n=>n.step===step).map(n=>size(n)[0]))+gap;
    const column={step,x,width,title:graph.stages?.find(s=>s.step===step)?.title || ''};x+=width;return column;
  });
  const width=x+margin;let y=top;
  const lanes=graph.lanes.map(lane=>{
    const slots=Math.max(0,...graph.nodes.filter(n=>n.laneId===lane.id).map(n=>n.slot ?? 0))+1;
    const height=slots*slotHeight+32;
    const box={...lane,x:margin,y,width:width-margin*2,height,headerWidth};y+=height;return box;
  });
  const height=y+margin;
  const nodes=graph.nodes.map(n=>{
    const lane=lanes.find(l=>l.id===n.laneId),col=columns.find(c=>c.step===n.step),[w,h]=size(n);
    return {id:n.id,x:col.x+(col.width-w)/2,y:lane.y+16+(n.slot ?? 0)*slotHeight+(slotHeight-h)/2,width:w,height:h,laneId:n.laneId,step:n.step,slot:n.slot ?? 0,shape:n.shape || 'activity'};
  });
  const right=n=>({x:n.x+n.width,y:n.y+n.height/2});
  const left=n=>({x:n.x,y:n.y+n.height/2});
  const edges=graph.edges.map((e,index)=>{
    const s=nodes.find(n=>n.id===e.from),t=nodes.find(n=>n.id===e.to),lane=lanes.find(l=>l.id===s.laneId);
    const sc=columns.find(c=>c.step===s.step),tc=columns.find(c=>c.step===t.step);
    let points,label;
    if(s.laneId===t.laneId && s.slot===t.slot && steps.indexOf(t.step)===steps.indexOf(s.step)+1){
      points=[right(s),left(t)];label={x:(points[0].x+points[1].x)/2,y:points[0].y-28};
    }else{
      const exit=sc.x+sc.width-12-(index%3)*8,entry=tc.x+12+(index%3)*8;
      const track=t.y>s.y ? lane.y+lane.height-14-(index%2)*8 : lane.y+14+(index%2)*8;
      points=[right(s),{x:exit,y:right(s).y},{x:exit,y:track},{x:entry,y:track},{x:entry,y:left(t).y},left(t)];
      label={x:(exit+entry)/2,y:track-25};
    }
    const labelWidth=Math.max(28,Math.min(154,e.title.length*13+12));
    return {id:e.id,sections:[{startPoint:points[0],bendPoints:points.slice(1,-1),endPoint:points.at(-1)}],labels:[{text:e.title,x:label.x-labelWidth/2,y:label.y,width:labelWidth,height:22}]};
  });
  return {width,height,lanes,nodes,edges,columns,orientation:'RIGHT'};
}
