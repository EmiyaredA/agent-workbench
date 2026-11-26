export function evolutionNav(S,{button}){
 return `<nav class="evolution-nav" aria-label="项目演进">${[['acceptance','需求与交付'],['system','系统现状'],['journal','维护记录']].map(([view,title])=>button(title,'tab',`data-view="${view}"`,S.view===view?'primary':'')).join('')}</nav>`;
}
export function renderSystem(data,S,u){
 const {esc,button,markdown,icon}=u;
 const selected=data.docs.find(d=>d.file===S.systemFile)??data.docs.find(d=>d.file==='docs/系统设计.md')??data.docs[0];
 const title=d=>d.content.match(/^#\s+(.+)$/m)?.[1]??d.file;
 const action=(label,name,attrs='')=>button(label,name,attrs,'text context-link');
 const card=(name,glyph,body)=>`<section class="evolution-context-card"><h3>${icon(glyph)} ${name}</h3>${body}</section>`;
 return `<div class="system-workspace"><aside class="system-list"><h2>系统现状</h2><p class="muted">按当前文档与实现查看。</p>${data.docs.map(d=>button(esc(title(d)),'system-document',`data-file="${esc(d.file)}"`,selected===d?'primary doc-link':'text doc-link')).join('')}<p class="muted">历史决定作为来源关联，不直接替代当前实现。</p></aside><article class="system-reader"><div class="system-meta">${icon('git-branch')} 当前工作区 · ${esc(data.revision)}${data.dirty?' · 有未提交修改':''}</div>${selected?markdown(selected.content,selected.file,S.projectId):'<h1>尚无系统现状文档</h1><p>读取项目已有系统设计、架构和契约。</p>'}</article><aside class="evolution-inspector">${card('变更来源与去向','link',data.requirements.filter(r=>!r.title.includes('版本规划')&&(!selected||selected.content.includes(r.file.split('/').pop())||(r.closure.documents?.document??[]).some(d=>d.file===selected.file))).map(r=>`<div class="context-item"><strong>${esc(r.title)}</strong><small>${esc(r.closure.mergeCommit?'已记录合并 '+r.closure.mergeCommit:'合并情况未记录')}</small>${action('查看需求与交付 →','acceptance-go',`data-id="${esc(r.id)}"`)}</div>`).join(''))}${card('设计依据与经验','lightbulb',data.notes.filter(n=>selected&&(selected.content.includes(n.file)||selected.content.includes(n.title))).map(n=>action(esc(n.title)+' →','acceptance-decision',`data-file="${esc(n.file)}"`)).join('')||action('浏览维护记录 →','tab','data-view="journal"'))}${card('架构图','tree-structure',action('查看调用链与源码 →','tab','data-view="architecture"'))}</aside></div>`;
}
