// Shared by read, write, verification and archive: a recorded result is not proof
// that all applicable requirements have been met.
const rows = value => Array.isArray(value) ? value : [];
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const meaningful = value => typeof value === 'string' && value.trim().length > 0;
const ordered = model => rows(model.runs?.run).slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
export function completionChecks(model, {asset, document, documentContent, snapshot} = {}) {
  const checks=[];
  const add=(id,title,reason,extra={})=>checks.push({id,title,reason,...extra});
  const kind=model.verification?.kind;
  if(!['ui','api','documentation','maintenance'].includes(kind))add('scope','实测范围','须明确 ui、api、documentation 或 maintenance，才能判断报告和截图是否适用');
  if(!validDate(model.design?.confirmedAt))add('confirmation','设计确认','尚未记录确认日期或本次明确实施授权');
  const runs=ordered(model), latest=new Map(), latestCases=new Map();
  for(const run of runs) {
    for(const result of rows(run.results?.result))latest.set(result.criterionId,{run,result});
    for(const c of rows(run.cases?.case))latestCases.set(c.id,{run,c});
  }
  const criteria=rows(model.criteria?.criterion), ids=new Set(criteria.map(c=>c.id));
  const relevant=new Set();
  for(const criterion of criteria){
    const record=latest.get(criterion.id);
    if(!record||!['passed','na'].includes(record.result.status)||record.result.standard!==criterion.text||record.run.version!==model.version){add('standard:'+criterion.id,'验收标准未通过或待复核',criterion.text);continue;}
    const {run,result}=record; relevant.add(run);
    if(kind!=='documentation' && !run.snapshot&&!rows(run.sources?.source).length)add('source:'+run.id,'被测代码依据',`轮次 ${run.id} 缺少源码快照或显式来源`,{runId:run.id});
    if(run.snapshot&&snapshot&&run.snapshot!==snapshot())add('source-stale:'+run.id,'被测代码已变化',run.id,{runId:run.id});
    for(const source of rows(run.sources?.source))try{if(document?.(source.file)!==source.hash)add('source-file:'+source.file,'被测来源已变化',source.file,{file:source.file});}catch{add('source-file:'+source.file,'被测来源缺失',source.file,{file:source.file});}
    const cases=[...latestCases.values()].filter(v=>v.c.criterionId===criterion.id);
    for(const {run:r,c} of cases){
      relevant.add(r);
      const caseStandard=rows(r.results?.result).find(v=>v.criterionId===criterion.id)?.standard??c.standard;
      if(r.version!==model.version||caseStandard!==criterion.text||!['passed','na'].includes(c.status))add('case:'+c.id,'详细用例未通过或待复核',c.title,{runId:r.id});
      if(result.status==='na'&&c.status==='passed')add('case-na:'+c.id,'标准与用例结果矛盾',`${criterion.text} 标记不适用，但 ${c.title} 已执行通过`);
    }
    if(result.status==='passed') {
      const evidence=[...rows(result.evidenceList?.evidence),...cases.flatMap(v=>rows(v.c.evidenceList?.evidence))];
      if(!evidence.length)add('evidence:'+criterion.id,'验收标准缺少实测证据',criterion.text,{runId:run.id});
    }
  }
  for(const {run,c} of latestCases.values())if(!ids.has(c.criterionId))add('orphan:'+c.id,'用例未关联有效标准',c.title,{runId:run.id});
  const applies=(field,defaultRequired)=>{
    const setting=model.verification?.[field];
    if(setting?.status==='na'){
      if(!meaningful(setting.reason))add(field+'-reason','不适用原因缺失',field==='report'?'报告':'截图');
      return false;
    }
    return defaultRequired;
  };
  const reportRequired=applies('report',true), screenshotsRequired=applies('screenshots',kind==='ui');
  for(const run of relevant){
    const assets=rows(run.bundle?.files?.asset),files=new Set(assets.map(a=>a.file));
    if(reportRequired&&run.reportFile&&!/\.html?$/i.test(run.reportFile))add('report-format:'+run.id,'实测报告格式不符','完整报告应为 HTML，其他附件单独保留',{runId:run.id});
    if(reportRequired&&(!run.reportFile||!files.has(run.reportFile)))add('report:'+run.id,'完整实测报告缺失',run.id,{runId:run.id});
    const runCases=[...latestCases.values()].filter(v=>v.run===run&&v.c.status==='passed');
    if(screenshotsRequired){
      const scopes=runCases.length?runCases:[{c:null}];
      for(const {c} of scopes){
        const evidence=c?rows(c.evidenceList?.evidence):rows(run.results?.result).flatMap(r=>rows(r.evidenceList?.evidence));
        if(!evidence.some(e=>/\.(png|jpe?g|webp|svg)$/i.test(e.file)&&files.has(e.file)))add('screenshot:'+run.id+':'+(c?.id??'run'),'页面用例缺少截图',c?.title??run.id,{runId:run.id});
      }
    }
    const referenced=[run.reportFile,...rows(run.results?.result).flatMap(r=>rows(r.evidenceList?.evidence).map(e=>e.file)),...rows(run.cases?.case).flatMap(c=>rows(c.evidenceList?.evidence).map(e=>e.file))].filter(Boolean);
    for(const file of referenced)if(!files.has(file))add('unarchived:'+run.id+':'+file,'证据未按轮留存',file,{runId:run.id,file});
    for(const a of assets)try{asset?.(run,a.file);}catch(e){add('asset:'+run.id+':'+a.file,'留存证据不可用',e.message,{runId:run.id,file:a.file});}
  }
  if(model.review?.status!=='passed'||model.review?.version!==model.version)add('review','代码审核未通过或待复核','须记录当前版本的实际审核结论');
  for(const [i,issue] of rows(model.review?.issues?.issue).entries()){
    const contradictory=['open','pending','unresolved','未解决','待处理'].includes(issue.status)||['open','pending','unresolved','未解决','待处理'].includes(issue.resolution);
    const closed=!contradictory&&['fixed','resolved','verified','closed','已修复','已解决'].includes(issue.status??issue.resolution);
    if(closed)continue;
    const low=['low','低'].includes(issue.severity);
    if(!low)add('review-issue:'+i,'审核问题尚未解决',issue.summary??issue.problem??issue.title??'未注明严重度的问题');
    else {
      const planning=model.closure?.planning;
      let present=false;
      if(planning?.status==='recorded'&&planning.file)try{
        const content=documentContent?.(planning.file)??'';
        const key=issue.id??issue.summary??issue.problem??issue.title;
        present=meaningful(key)&&content.includes(key);
      }catch{}
      if(!present)add('review-low:'+i,'低严重度问题尚未转入版本规划',issue.summary??issue.title??'低严重度问题');
    }
  }
  const docs=model.closure?.documents;
  if(docs?.status==='na'){
    if(!meaningful(docs.reason))add('documents','文档同步适用性','须说明无需同步文档的原因');
  }else if(!rows(docs?.document).length)add('documents','文档同步未记录','列出已同步的系统设计／架构／契约，或说明不适用原因');
  else for(const d of docs.document){
    if(d.status!=='synced'||!meaningful(d.hash)){add('document:'+d.file,'文档同步未完成',d.file??'未记录文件');continue;}
    try{if(document?.(d.file)!==d.hash)add('document:'+d.file,'已同步文档已变化',d.file,{file:d.file});}catch{add('document:'+d.file,'已同步文档不可用',d.file,{file:d.file});}
  }
  const planning=model.closure?.planning;
  if(planning?.status==='na'){
    if(!meaningful(planning.reason))add('planning','版本规划适用性','须说明没有遗留项的原因');
  }else if(planning?.status!=='recorded'||!meaningful(planning.file)||!meaningful(planning.hash))add('planning','版本规划未记录','遗留项需有版本规划文件及内容快照');
  else try{if(document?.(planning.file)!==planning.hash)add('planning','版本规划已变化',planning.file,{file:planning.file});}catch{add('planning','版本规划不可用',planning.file,{file:planning.file});}
  const cleanup=model.closure?.cleanup;
  if(cleanup?.status==='na'){if(!meaningful(cleanup.reason))add('cleanup','收尾适用性','须说明无需清理恢复的原因');}
  else if(cleanup?.status!=='done'||!meaningful(cleanup.summary))add('cleanup','收尾未记录完成','记录设置恢复、测试实例和数据处理；外部残留另列说明');
  return [...new Map(checks.map(c=>[c.id,c])).values()];
}
