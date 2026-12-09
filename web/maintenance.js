const viewNames = {list:'演进时间线',pitfalls:'避坑智库'};
const categories = {architecture:'架构设计',feature:'功能特性','bug-fix':'缺陷修复',simplification:'化简裁撤',process:'流程规范',testing:'测试基建'};
export function renderMaintenance(data,S,u) {
  const {esc,icon,button,dropdown,markdown,empty} = u;
  const badge = status => u.badge(status).replace('已拒绝','已否决');
  const attr = (name,value) => `data-${name}="${esc(value)}"`;
  const open = (kind,key,label,classes='text small') => button(label,'maintenance-open',`${attr('kind',kind)} ${attr('key',key)}`,classes);
  const active = note => note.status === 'implemented' && !note.superseded && note.validation?.ok!==false;
  const noteBadge = note => note.validation?.ok===false ? '<span class="pill warning">格式待修</span>' : badge(note.superseded ? 'superseded' : note.status);
  const noteMap = new Map(data.notes.map(note => [note.file,note]));
  const entryMap = new Map(data.entries.map(entry => [entry.key,entry]));
  const category = item => `<span class="pill ${item.category ? 'category-'+esc(item.category) : 'unlabeled'}">${esc(categories[item.category] ?? '未标注')}</span>`;
  const match = item => (!S.month || item.date?.startsWith(S.month)) && (!S.maintenanceCategory || item.category === S.maintenanceCategory) && (!S.maintenanceQuery || JSON.stringify([item.title,item.summary,item.sections,item.alternatives,item.rejectionReason,item.content,item.file]).toLowerCase().includes(S.maintenanceQuery.toLowerCase()));
  const sorted = items => items.slice().sort((a,b) => (b.date ?? '').localeCompare(a.date ?? '') || a.file.localeCompare(b.file));
  const view = ['list','pitfalls'].includes(S.maintenanceView)?S.maintenanceView:'list';
  const status = note => note.superseded ? 'superseded' : note.status;
  // The timeline includes both decisions and the actual monthly modification records.
  const notes = sorted(data.notes.filter(match).filter(note => S.noteStatus === 'all' || status(note) === S.noteStatus));
  if (S.maintenanceSort === 'oldest') notes.reverse();
  if (S.maintenanceSort === 'references') notes.sort((a,b)=>b.inbound.length-a.inbound.length);
  const entries=sorted(data.entries.filter(match).filter(()=>S.noteStatus==='all'||S.noteStatus==='recorded'));
  if(S.maintenanceSort==='oldest')entries.reverse();
  const months = [...new Set([...data.notes,...data.entries].map(item => item.date?.slice(0,7)).filter(Boolean))].sort().reverse();
  const pitfalls = notes.flatMap(note => {
    const rows = [];
    if (note.status === 'rejected') rows.push({note,kind:'rejected',title:note.title,reason:note.rejectionReason || note.sections.problem});
    for (const alternative of note.alternatives ?? (note.sections.alternatives ? [{title:note.sections.alternatives,reason:note.sections.alternatives}] : [])) rows.push({note,kind:'alternative',...alternative});
    return rows;
  });
  const summary = `${notes.length} 条决策${view === 'pitfalls' ? ` · ${pitfalls.length} 条取舍` : ` · ${entries.length} 条维护记录`}`;
  const viewIcons = {baseline:'bank',timeline:'clock-counter-clockwise',pitfalls:'lightbulb',list:'clock-counter-clockwise'};
  const nav = u.viewSwitcher('维护记录视图','maintenance-view',Object.entries(viewNames).map(([key,label]) => [key,label,viewIcons[key]]),view,'maintenance-tabs');
  const toolbar = `<div class="maintenance-nav">${nav}<span class="toolbar-count"></span></div><div class="maintenance-filters">${dropdown('month-filter','按月份筛选',[{value:'',label:'全部月份'},...months.map(value => ({value,label:value}))],S.month)}${dropdown('maintenance-category','按类别筛选',[{value:'',label:'全部类别'},...Object.entries(categories).map(([value,label]) => ({value,label}))],S.maintenanceCategory)+dropdown('maintenance-status','按状态筛选',[{value:'all',label:'全部状态'},...['recorded','implemented','proposed','rejected','archived','superseded'].map(value => ({value,label:{recorded:'维护记录',implemented:'已落地',proposed:'方案稿',rejected:'已否决',archived:'已归档',superseded:'已替代'}[value]}))],S.noteStatus)+dropdown('maintenance-sort','排序',[{value:'newest',label:'最新优先'},{value:'oldest',label:'最早优先'},{value:'references',label:'引用最多'}],S.maintenanceSort)}<span class="maintenance-summary" aria-live="polite">${esc(summary)}</span><form class="maintenance-search" id="maintenance-search"><label class="sr-only" for="maintenance-query">搜索维护记录</label><input id="maintenance-query" name="query" placeholder="搜索维护记录…" value="${esc(S.maintenanceQuery)}" maxlength="200"><button class="btn icon" type="submit" aria-label="搜索维护记录">${icon('magnifying-glass')}</button></form>${button('重置','maintenance-reset','','text small')}</div>`;
  const card = note => {
    const slug=note.file.split('/').pop().replace(/\.mdx?$/i,'');
    return `<button class="decision-card ${S.maintenanceSelection === 'note:'+note.file ? 'selected':''}" data-action="maintenance-open" data-kind="note" data-key="${esc(note.file)}"><div class="row wrap pillar-meta">${category(note)}<span class="reference-weight">被引用 × ${note.inbound.length}</span>${noteBadge(note)}</div><h3>${esc(note.title)}</h3><p>${esc(note.summary || '打开查看原始决定。')}</p><div class="pillar-footer"><time>${esc(note.date || '日期未标注')}</time><span class="pillar-slug" title="${esc(note.file)}">#${esc(slug)}</span><span>${note.entryKeys.length} 次关联迭代</span></div></button>`;
  };
  let body = '';
  if (view === 'pitfalls') {
    const dossier = item => {
      const note=item.note; const adopted=active(note); const proposed=note.status==='proposed';
      const state = item.kind==='rejected' || note.status==='rejected' ? 'rejected' : adopted ? 'adopted' : proposed ? 'proposed' : 'historical';
      const verdict = state==='rejected' ? '已否决方案' : state==='adopted' ? '采纳决策' : state==='proposed' ? '拟议方案' : '历史决定';
      const label = item.kind==='rejected' ? '否决方案' : adopted ? '放弃备选' : proposed ? '曾考虑备选' : '历史备选';
      const slug=note.file.split('/').pop().replace(/\.mdx?$/i,'');
      return `<button type="button" class="pitfall-card pitfall-dossier ${S.maintenanceSelection==='note:'+note.file ? 'selected':''}" data-action="maintenance-open" data-kind="note" data-key="${esc(note.file)}" aria-label="查看取舍：${esc(note.title)} · ${esc(item.title)}"><span class="pitfall-meta">${category(note)}<span class="pitfall-source" title="${esc(note.file)}">#${esc(slug)}</span></span><span class="pitfall-hazard">${icon('prohibit')}<span>${label}：${esc(item.title)}</span></span><span class="pitfall-reason">${icon('lightbulb')}<span><strong>权衡依据：</strong>${esc(item.reason || '原文未单独注明原因，打开查看完整上下文。')}</span></span><span class="pitfall-verdict ${state}">${icon(state==='adopted' ? 'check-square' : state==='proposed' ? 'clock' : state==='rejected' ? 'prohibit':'archive')}<span>${verdict}：${esc(note.title)}</span>${icon('arrow-up-right')}</span></button>`;
    };
    body = `<section class="decision-panel pitfalls-panel"><div class="section-heading"><h2>${icon('shield-warning')} 避坑与反思智库</h2><span>记录放弃的备选与否决理由，便于后续查阅</span></div><div class="pitfall-list">${pitfalls.map(dossier).join('')}</div>${!pitfalls.length ? empty('暂无匹配的取舍记录','试试备选名称、权衡理由或决策标题。') : ''}</section>`;
  }
  if (view === 'list') {
    const records=sorted([...notes.map(note=>({...note,kind:'note'})),...entries.map(entry=>({...entry,kind:'entry'}))]);
    if(S.maintenanceSort==='oldest')records.reverse();
    if(S.maintenanceSort==='references')records.sort((a,b)=>(b.inbound?.length??b.links.length)-(a.inbound?.length??a.links.length));
    const monthGroups=new Map();for(const item of records){const month=item.date?.slice(0,7)||'日期未标注';if(!monthGroups.has(month))monthGroups.set(month,[]);monthGroups.get(month).push(item);}
    const groups=[...monthGroups].sort(([a],[b])=>S.maintenanceSort==='oldest'?a.localeCompare(b):b.localeCompare(a));
    body=`<section class="decision-panel evolution-panel"><div class="section-heading"><h2>${icon('timer')} 演进时间线</h2><span>维护事实与决策按原始日期排列</span></div><div class="maintenance-timeline">`+groups.map(([month,items])=>`<h3 class="month-heading">${esc(month)} · ${items.length} 条</h3>`+items.map(item=>{
      const entry=item.kind==='entry',summary=item.summary||item.result||item.background||item.content?.replace(/<!--[^]*?-->/g,'').replace(/[#*`]/g,'').replace(/\s+/g,' ').slice(0,180)||'查看原始记录了解背景。';
      return `<article class="iteration-row"><div class="iteration-heading"><div class="row wrap"><time>${esc(item.date||'日期未标注')}</time>${category(item)}${entry?'<span class="pill">维护记录</span>':noteBadge(item)}</div><h3>${open(item.kind,entry?item.key:item.file,esc(item.title),'text iteration-title')}</h3></div><p>${esc(summary)}</p><div class="iteration-footer"><span class="card-meta">${entry?esc(item.file):item.entryKeys.length+' 次关联迭代'}</span></div></article>`;
    }).join('')).join('')+'</div>';
    if(!records.length)body+=empty('没有匹配的维护记录','调整月份、类别、状态或关键词后重新查找。');
    body += '</section>';
  }
  let detail = '';
  const selectedNote = data.notes.find(n=>'note:'+n.file===S.maintenanceSelection);
  const selectedEntry = data.entries.find(e=>'entry:'+e.key===S.maintenanceSelection);
  const selectedDoc = S.catalog.docs.find(doc=>'document:'+doc.file===S.maintenanceSelection);
  const selected = selectedNote || selectedEntry || selectedDoc;
  if (selected) {
    const source = selectedEntry ? selectedEntry.content : S.maintenanceDocument?.content ?? '';
    const files = (selected.links ?? []).filter(link=>!noteMap.has(link.file)).map(link => link.exists ? button(icon('file-text')+' '+esc(link.title),'document',`${attr('file',link.file)} ${attr('project',S.projectId)}`,'lineage-chip') : `<p class="notice warning small">关联未找到：${esc(link.file)}</p>`).join('');
    const outgoing = selectedNote ? selectedNote.links.filter(link=>noteMap.has(link.file)).map(link=>open('note',link.file,icon('arrow-up-left')+' '+esc(link.title),'lineage-chip')).join('') : '';
    const incoming = selectedNote ? selectedNote.inbound.filter(item=>noteMap.has(item.file)).map(item=>open('note',item.file,icon('arrow-down-right')+' '+esc(item.title),'lineage-chip')).join('') : selectedDoc ? data.notes.filter(note=>note.links.some(link=>link.file===selected.file)).map(note=>open('note',note.file,icon('arrow-down-right')+' '+esc(note.title),'lineage-chip')).join('') : '';
    const iterations = selectedNote ? selectedNote.entryKeys.map(key=>entryMap.get(key)).filter(Boolean).sort((a,b)=>(b.date ?? '').localeCompare(a.date ?? '')).map(entry=>open('entry',entry.key,`${esc(entry.date)} · ${esc(entry.title)}`,'lineage-chip')).join('') : '';
    const decisions = selectedEntry ? selectedEntry.links.filter(link=>noteMap.has(link.file)).map(link=>open('note',link.file,esc(link.title),'lineage-chip')).join('') : '';
    const group = (label,html) => html ? `<div class="lineage-group"><h3>${label}</h3><div class="lineage-chips">${html}</div></div>` : '';
    const requirements=(data.requirements ?? []).filter(item=>item.decisions.includes(selected.file)).map(item=>button(esc(item.model.title),'acceptance-go',attr('id',item.model.id),'lineage-chip')).join('');
    const relations = group('关联需求',requirements)+group('前置引用',outgoing)+group('被以下决定引用',incoming)+group('关联迭代',iterations)+group('关联决策',decisions)+group('关联文档',files);
    const chapter = (number,title,glyph,content,sourceHeading='') => `<section class="decision-chapter" data-source-heading="${esc(sourceHeading)}"><h2>${icon(glyph)}<span>${String(number).padStart(2,'0')}. ${title}</span></h2>${content}</section>`;
    let body;
    if (S.maintenanceFormat==='raw') body=`<pre class="decision-raw">${esc(source)}</pre>`;
    else if (selectedNote) {
      const groups=[];let current;
      for (const token of u.lexer(source)) {
        if (token.type==='heading' && token.depth<=2) {
          current=token.depth===2 ? {title:token.text,content:''} : null;
          if (current) groups.push(current);
        } else if (current) current.content+=token.raw;
      }
      const consumed=new Set();
      const part = aliases => { const value=groups.find(group=>aliases.includes(group.title.trim().toLowerCase()));if(value)consumed.add(value);return value; };
      const parts=[
        ['问题','target',['problem','问题','背景']],
        [selectedNote.status==='proposed' ? '拟议方案' : selectedNote.status==='rejected' ? '被否决的方案' : selectedNote.status==='archived' || selectedNote.superseded ? '历史裁定记录' : '采用方案','lightning',['decision','proposal','决策','提案','采用的方案']],
        [active(selectedNote) ? '备选与取舍' : '曾考虑的备选','prohibit',['alternatives considered','曾考虑的替代方案','曾考虑的备选','放弃的备选','考虑过的备选']],
        ['收益与代价','scales',['consequences','risks','后果','收益与代价','风险','风险与取舍']],
      ];
      body=parts.map(([title,glyph,aliases],index)=>{
        const value=part(aliases);
        const alternatives=index===2 && selectedNote.alternatives?.length ? `<div class="decision-alternative-scroll"><table class="table"><thead><tr><th>备选</th><th>未采用的原因</th></tr></thead><tbody>${selectedNote.alternatives.map(item=>`<tr><td>${esc(item.title)}</td><td>${esc(item.reason)}</td></tr>`).join('')}</tbody></table></div>` : '';
        return chapter(index+1,title,glyph,alternatives || (value?.content.trim() ? markdown(value.content,selected.file,S.projectId) : '<p class="muted">原文未独立记录这一部分。</p>'),value?.title ?? '');
      }).join('');
      body+=chapter(5,'关联记录','link',relations || '<p class="muted">暂无明确的交叉引用。</p>');
      let number=6;
      for (const extra of groups.filter(group=>!consumed.has(group))) {
        const linkHeading=['关联','关联文档','相关决定','相关文档','links','references'].includes(extra.title.trim().toLowerCase());
        const onlyLinks=!extra.content.replace(/\[[^\]]*\]\([^)]*\)/g,'').replace(/[\s·|,*#-]/g,'');
        if (linkHeading && onlyLinks) continue;
        body+=chapter(number++,esc(extra.title),'note',markdown(extra.content,selected.file,S.projectId),extra.title);
      }
      if(!groups.length)body+=chapter(number,'原始记录','file-text',markdown(source,selected.file,S.projectId,true));
    } else {
      const entryText = selectedEntry ? u.lexer(source.replace(/^##[^\n]*\n/,'')) .map(token=> {
        if(token.type!=='list')return token.raw;
        return token.items.filter(item=> {
          if(!/^\*\*关联(?:决策|文档)\*\*[：:]/.test(item.text))return true;
          return !!item.text.replace(/^\*\*关联(?:决策|文档)\*\*[：:]\s*/,'').replace(/\[[^\]]*\]\([^)]*\)/g,'').replace(/[\s·,，;；]/g,'');
        }).map(item=>item.raw).join('\n')+'\n\n';
      }).join('') : source;
      body=markdown(entryText,selected.file,S.projectId);
      if(relations)body+=chapter(1,'相关记录','link',relations);
    }
    const slug=selected.file.split('/').pop().replace(/\.mdx?$/i,'');
    const heading=selectedNote || selectedEntry ? `<h1 id="maintenance-detail-title">${esc(selected.title)}</h1><div class="decision-timestamp"><time>${esc(selected.date || '日期未标注')}</time><span>·</span><span>${esc(slug)}</span>${selectedNote ? `<span>·</span><strong>被引用 ${selectedNote.inbound.length} 次</strong>`:''}</div>` : '';
    detail=`<div class="maintenance-backdrop" data-action="maintenance-dismiss" aria-hidden="true"></div><aside class="maintenance-detail" aria-label="维护详情" data-selection="${esc(S.maintenanceSelection)}" data-format="${esc(S.maintenanceFormat)}" tabindex="-1"><div class="decision-drawer-bar"><div class="row wrap">${selectedNote ? noteBadge(selectedNote)+category(selectedNote) : `<span class="pill">${selectedEntry ? '迭代记录':'文档阅读'}</span>`}</div>${button(icon('x'),'maintenance-close','aria-label="关闭维护详情"','icon ghost')}</div><div class="decision-drawer-body">${heading}${body}${selectedNote?.supersededBy ? `<div class="lineage-chips">${button('查看替代决定','document',`${attr('file',selectedNote.supersededBy)} ${attr('project',S.projectId)}`,'lineage-chip')}</div>`:''}<div class="decision-drawer-footer"><div class="actions">${button(S.maintenanceFormat==='raw' ? '返回阅读':'查看原文','maintenance-raw')}${button(icon('copy')+' 复制交接摘要','copy',attr('text',`${selected.title}\n来源：${selected.file}\n${selectedNote ? Object.entries(selected.sections).filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`).join('\n') : [selected.result,selected.verification,selected.next].filter(Boolean).join('\n')}`),'small')}</div><p class="path-line">${esc(selected.file)}</p></div></div></aside>`;
    if(selectedNote){
      const related=(data.requirements??[]).filter(r=>r.decisions.includes(selectedNote.file));
      const info=(title,glyph,content)=>`<section class="evolution-context-card"><h3>${icon(glyph)} ${title}</h3>${content}</section>`;
      const list=notes.map(note=>`<button class="decision-list-card ${note===selectedNote?'active':''}" data-action="maintenance-open" data-kind="note" data-key="${esc(note.file)}"><strong>${esc(note.title)}</strong><span>${noteBadge(note)} ${category(note)}</span><p>${esc(note.summary||note.sections.problem||'查看原文')}</p></button>`).join('');
      const right=info('关联需求','target',related.map(r=>button(esc(r.model.title)+' →','acceptance-go',`${attr('id',r.model.id)} ${attr('tab','design')}`,'text context-link')).join('')||'<p class="muted small">独立经验，暂无关联需求。</p>')+info('验证与问题','flask',related.map(r=>button('查看 '+esc(r.model.title)+' 实测 →','acceptance-go',`${attr('id',r.model.id)} ${attr('tab','report')}`,'text context-link')).join('')||'<p class="muted small">暂无明确验证关联</p>')+info('当前说明','file-text',button('查看系统现状 →','tab',attr('view','system'),'text context-link'))+info('历史事实与原文','clock-counter-clockwise',iterations||'<p class="muted small">暂无关联维护事实。</p>');
      return `<div class="evolution-decisions"><header class="decision-page-heading"><h1>维护记录</h1><p>查看采用方案、放弃的选择与长期经验，关联原始文档。</p></header><div class="decision-toolbar">${toolbar}</div><div class="inline-decision-workspace"><aside class="decision-list-rail">${list}</aside>${detail}<aside class="evolution-inspector">${right}</aside></div></div>`;
    }
  } else if (S.maintenanceSelection) detail=`<div class="maintenance-backdrop" data-action="maintenance-dismiss" aria-hidden="true"></div><aside class="maintenance-detail" aria-label="维护详情" tabindex="-1"><div class="decision-drawer-bar"><strong>记录不可用</strong>${button(icon('x'),'maintenance-close','aria-label="关闭维护详情"','icon ghost')}</div><div class="decision-drawer-body"><p>所选记录已移动或不再可读。</p></div></aside>`;
  const sources=data.entries.length ? `<details class="journal-sources decision-panel" ${data.notes.length ? '' : 'open'}><summary>原始维护日志 · ${data.entries.length} 条</summary><p class="muted small">按时间阅读实际修改与验证；此来源列表独立于上方的决策筛选。</p><div class="journal-source-list">${sorted(data.entries).map(entry=>open('entry',entry.key,`<time>${esc(entry.date || '日期未标注')}</time><span>${esc(entry.title)}</span>`,'journal-source-row')).join('')}</div></details>` : '';
  return `<div class="page maintenance-page decision-board-view ${view==='pitfalls' ? 'pitfalls-view':''}"><h1 class="sr-only">维护路径</h1><div class="decision-toolbar">${toolbar}</div>${data.warnings.length ? `<details class="maintenance-warnings"><summary>${data.warnings.length} 条来源或关联提示</summary>${data.warnings.map(w=>`<p>${esc(w.message)}</p>`).join('')}</details>`:''}<div class="maintenance-layout ${detail ? 'has-detail':''}"><section class="maintenance-content">${body}${sources}</section>${detail}</div></div>`;
}
