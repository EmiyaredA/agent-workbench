// Fixed project layout shared by registration, discovery, UI and Agent context.
export const projectLayout = Object.freeze({
  ruleFiles: Object.freeze(['AGENTS.md']),
  ruleRoots: Object.freeze(['.agent-workbench/rules']),
  journalDir: '.agent-workbench/maintenance',
  requirementRoots: Object.freeze(['.agent-workbench/requirements/进行中','.agent-workbench/requirements/已完成']),
  systemDir: '.agent-workbench/system',
  systemFiles: Object.freeze(['.agent-workbench/system/架构.md','.agent-workbench/system/系统设计.md','.agent-workbench/system/design.md','.agent-workbench/system/playbook.md']),
  documentRoots: Object.freeze(['.agent-workbench/system','.agent-workbench/verification']),
  documentFiles: Object.freeze(['.agent-workbench/index.md','.agent-workbench/structure.md']),
  decisionDir: '.agent-workbench/notes',
});
// Historical sources stay readable in place. Discovery never migrates or rewrites them.
export const journalDirs = Object.freeze([projectLayout.journalDir,'docs/maintenance']);
export const decisionDirs = Object.freeze([projectLayout.decisionDir,'.agents/notes']);
export const requirementRoots = Object.freeze([...projectLayout.requirementRoots,'docs/需求/进行中','docs/需求/已完成']);
export const systemFiles = Object.freeze([...projectLayout.systemFiles,'docs/架构.md','docs/系统设计.md','docs/design.md','docs/playbook.md']);
export const decisionRoot = file => decisionDirs.find(root => typeof file === 'string' && file.startsWith(root+'/'));
export const requirementRoot = file => requirementRoots.find(root => typeof file === 'string' && file.startsWith(root+'/'));
export const indexFiles = project => project.ruleRoots.map(dir => `${dir}/index.md`);
