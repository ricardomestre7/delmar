import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
const file=path.join(process.env.DATA_DIR||path.join(process.cwd(),'data'),'community.json');
type Member={id:string;name:string;digest:string;active:boolean};
type Post={id:string;title:string;body:string;createdAt:string};
type Store={members:Member[];posts:Post[]};
let queue:Promise<unknown>=Promise.resolve();
export const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
export async function readCommunity():Promise<Store>{
 try{const d=JSON.parse(await fs.readFile(file,'utf8'));if(!Array.isArray(d.members)||!Array.isArray(d.posts))throw Error('Invalid community data');return d;}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {members:[],posts:[]};throw e;}
}
export function changeCommunity<T>(fn:(d:Store)=>T):Promise<T>{
 const next=queue.then(async()=>{const d=await readCommunity();const result=fn(d);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file+'.tmp',JSON.stringify(d),{mode:0o600});await fs.rename(file+'.tmp',file);return result;});queue=next.catch(()=>undefined);return next;
}
export function invite(name:string){return changeCommunity(d=>{const token=randomBytes(32).toString('hex');const id=randomUUID();d.members.push({id,name,digest:digest(token),active:true});return {id,token};});}
export async function memberFor(token:string){if(!/^[a-f0-9]{64}$/.test(token))return undefined;return (await readCommunity()).members.find(m=>m.active&&m.digest===digest(token));}
export function revoke(id:string){return changeCommunity(d=>{const m=d.members.find(m=>m.id===id);if(!m)return false;m.active=false;return true;});}
export function publish(title:string,body:string){return changeCommunity(d=>{const post={id:randomUUID(),title,body,createdAt:new Date().toISOString()};d.posts.unshift(post);return post;});}
