import fs from 'node:fs';
import path from 'node:path';
import { markdownLinks } from './maintenance.mjs';

export const skillDirectory = '.agent-workbench/skills/agent-workbench';
export const skillEntry = `${skillDirectory}/SKILL.md`;
export const skillResources = Object.freeze(['SKILL.md','references/constraint-directory.md','references/acceptance.md','assets/acceptance/requirement.xml','assets/acceptance/run.xml','references/architecture.md','assets/architecture/version.xml','references/maintenance-records.md','assets/maintenance/record.xml','assets/constraints/change.xml','assets/constraints/propose.xml','references/decision-notes.md','references/note-operations.md','assets/notes/proposed.md','assets/notes/implemented.md','assets/notes/rejected.md']);

// Inspect only the designated entry; never scan arbitrary project directories.
export function skillIntegrations(store, root) {
  store.load();
  let source=path.resolve(root,'skills/agent-workbench'), sourceComplete=false;
  try {
    source=fs.realpathSync(source);
    sourceComplete=[...skillResources,'scripts/workbench.mjs','agents/openai.yaml'].every(file=>fs.statSync(path.join(source,file)).isFile());
  } catch { /* Broken source resources are reported as incomplete. */ }
  return { directory:skillDirectory, source, projects:store.registry.projects.map(project => {
    const directory=path.join(project.root,skillDirectory), problems=[];
    let linked=false, entryLinked=false, complete=false;
    try { linked=fs.realpathSync(directory)===source; }
    catch { problems.push('指定位置未接入或链接失效'); }
    if(!linked && !problems.length) problems.push('指定位置不是当前工作台的 Skill');
    if(linked) {
      complete=sourceComplete;
      if(!complete)problems.push('Skill 文件不完整');
    }
    try {
      const entry=store.text(store.safe(project,'AGENTS.md'));
      entryLinked=entry!==null && markdownLinks(entry,'AGENTS.md').includes(skillEntry);
    } catch { /* Report unreadable entry without failing checks for other projects. */ }
    if(!entryLinked)problems.push('AGENTS.md 未引用指定 Skill 入口');
    return {id:project.id,name:project.name,path:path.join(directory,'SKILL.md'),linked,entryLinked,complete,status:problems.length ? 'missing':'connected',problems};
  })};
}
