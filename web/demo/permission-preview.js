const query=new URLSearchParams(location.search),role=query.get('role')||'member',initial=query.get('stage')==='initial';
const names={member:'普通成员',admin:'管理员',guest:'未登录访客',demoted:'降级成员'};
document.querySelector('#identity').textContent=names[role]+' · member@example.test';
document.querySelector('#access').textContent=role==='admin'?'管理员 · 可编辑':'当前角色仅有查看权限';
if(role==='guest'){document.querySelector('#settings').hidden=true;document.querySelector('#login').hidden=false;}
function save(){const denied=role!=='admin'&&!initial;document.querySelector('#banner').textContent=denied?'无编辑权限：本次保存已被服务端拒绝（403）':'设置已保存'+(initial?' · 首轮缺陷：普通成员写入未被拦截':'');document.querySelector('#request').textContent='PUT /api/project/config → '+(denied?'403 forbidden · code=403001':'200 OK · version=43');document.querySelector('#state').textContent=denied?'配置版本：42 → 42（未改变）· 审计记录：0 条':'配置版本：42 → 43 · 审计记录：1 条';}
document.querySelector('#save').addEventListener('click',save);document.querySelector('#login-button').addEventListener('click',()=>{location.search='?role=member';});
if(query.get('result')==='saved')save();
