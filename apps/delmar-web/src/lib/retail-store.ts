import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {RetailProduct} from './retail-connect';
type Entry=RetailProduct&{providerId:string;updatedAt:string};
const file=path.join(process.env.DATA_DIR||path.join(process.cwd(),'data'),'retail-references.json');
let queue:Promise<unknown>=Promise.resolve();
export async function readRetail():Promise<Entry[]>{
 try{const d=JSON.parse(await fs.readFile(file,'utf8'));if(!Array.isArray(d))throw Error('Invalid retail library');return d;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}
}
export function saveRetail(providerId:string,items:RetailProduct[]){
 const next=queue.then(async()=>{const old=await readRetail();const map=new Map(old.map(p=>[JSON.stringify([p.providerId,p.ean]),p]));for(const p of items)map.set(JSON.stringify([providerId,p.ean]),{...p,providerId,updatedAt:new Date().toISOString()});const all=[...map.values()];await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(all),{mode:0o600});await fs.rename(file+'.tmp',file);return {total:all.length,saved:items.length};});queue=next.catch(()=>undefined);return next;
}
