import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import {validGtin} from './image-engine';
export type Reference={ean:string;name:string;brand:string;quantity:string;categories:string[];source:string;imageUrl?:string;imageLicense?:string};
const file=path.join(process.env.DATA_DIR||path.join(process.cwd(),'data'),'reference-library.json');
let queue:Promise<unknown>=Promise.resolve();
export async function readReferences():Promise<Reference[]>{
 try{const data:unknown=JSON.parse(await fs.readFile(file,'utf8'));if(!Array.isArray(data)||!data.every(p=>p&&validGtin(p.ean)&&typeof p.name==='string'))throw Error('Biblioteca inválida');return data;}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}
}
export function mergeReferences(items:Reference[]){
 const next=queue.then(async()=>{const current=await readReferences();const map=new Map(current.map(p=>[p.ean,p]));for(const p of items){if(!validGtin(p.ean)||!p.name.trim())continue;map.set(p.ean,{...map.get(p.ean),...p});}const result=[...map.values()];await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(result,null,2),{mode:0o600});await fs.rename(file+'.tmp',file);return {received:items.length,added:result.length-current.length,total:result.length};});queue=next.catch(()=>undefined);return next;
}
