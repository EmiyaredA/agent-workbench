export const spawnSync=()=>({status:1,stdout:'',stderr:'文件看板不执行本机命令'});
export const execFileSync=()=>{throw Error('文件看板不执行本机命令');};
