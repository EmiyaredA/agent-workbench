import path from 'node:path';
import {Architecture,architectureXML} from './architecture.mjs';
// Use the real importer for the fictional demo; never replace existing versions.
export async function seedDemoArchitecture(store){
 const project=store.registry.projects.find(p=>p.demo&&p.name==='agent-workbench');
 if(!project||!fs.realpathSync(project.root).startsWith(fs.realpathSync(store.dataDir)+path.sep))return;
 const service=new Architecture(store);if(service.list(project.id).versions.length)return;
 const file='demo/permissions.mjs';
 const snippet=(start,end,title)=>({file,start,end,title});
 const node=(id,title,description,start,end)=>({id,title,description,document:`# ${title}\n\n${description}\n\n隔离演示：这是示例代码的静态说明，不是工作台的真实多用户鉴权实现。\n\n相关需求见 .agent-workbench/requirements/进行中/项目成员权限.md；实测证据通过项目演进查看。`,snippets:[snippet(start,end,title)],files:[file]});
 const edge=(id,from,to,title)=>({id,from,to,title,description:'会话有效时继续核验，拒绝分支提前返回。',document:`# ${title}\n\n基于示例 authorize 函数的静态流程推断；没有采集运行 trace。`,evidence:'inferred',snippets:[snippet(3,5,'authorize 控制流')],annotations:[]});
 const model={title:'成员权限调用链（隔离示例）',description:'请求身份、当前角色与授权结果的关联代码。',rootGraphId:'permissions',graphs:[{id:'permissions',title:'权限检查',kind:'component',direction:'RIGHT',nodes:[node('session','校验会话','无会话或已撤销的会话返回 401。',3,4),node('role','读取当前角色','使用当前用户角色判断写权限，不信旧令牌中的角色。',2,2),node('result','输出授权结果','管理员返回成功，其他角色返回 403。',5,5)],edges:[edge('session-role','session','role','会话有效'),edge('role-result','role','result','按当前角色决策')]}]};
 const version=await service.import(project.id,architectureXML(model));service.adopt(project.id,{versionId:version.id,expectedCurrent:''});
}
