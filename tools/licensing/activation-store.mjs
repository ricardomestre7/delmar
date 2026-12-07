import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
export function activationStore(file,{windowMs=1800000}={}){
 let queue=Promise.resolve();
 return function record(license,instanceId,now=Date.now()){
 if(!/^[a-f0-9]{64}$/.test(instanceId))return Promise.reject(Error('Invalid instance identity'));
 const next=queue.then(async()=>{
 let state={licenses:{}};
 try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const key=license.licenseId;
 if(!/^[a-f0-9-]{36}$/.test(key))throw Error('Invalid license identity');
 const entry=state.licenses[key]??{instances:{},alerts:[]};
 const others=Object.entries(entry.instances).filter(([id,v])=>id!==instanceId&&now-v.lastSeen<windowMs);
 entry.instances[instanceId]={lastSeen:now};
 const duplicate=others.length>0;
 if(duplicate&&(!entry.alerts.length||now-entry.alerts.at(-1).at>windowMs))entry.alerts.push({at:now,instanceId,otherInstances:others.map(([id])=>id)});
 state.licenses[key]=entry;
 await mkdir(dirname(file),{recursive:true});await writeFile(file+'.tmp',JSON.stringify(state),{mode:0o600});await rename(file+'.tmp',file);
 return {duplicate,observedAt:now};
 });queue=next.catch(()=>{});return next;
 };
}
