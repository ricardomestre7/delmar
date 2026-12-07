import 'server-only';
import {validGtin} from './image-engine';
export type RetailProduct={ean:string;name:string;sourceId:string;price?:number;stock?:number;currency?:'EUR';imageUrl?:string};
export type RetailPage={products:unknown[];nextCursor?:string};
export interface RetailConnector{
 readonly providerId:string;
 fetchPage(cursor?:string):Promise<RetailPage>;
}
export function normalizeRetailProduct(raw:unknown):RetailProduct|null{
 if(!raw||typeof raw!=='object')return null;
 const p=raw as Record<string,unknown>;
 if(typeof p.ean!=='string'||!validGtin(p.ean)||typeof p.name!=='string'||!p.name.trim()||p.name.length>500||typeof p.sourceId!=='string'||!p.sourceId.trim()||p.sourceId.length>200)return null;
 const result:RetailProduct={ean:p.ean,name:p.name.trim(),sourceId:p.sourceId};
 if(typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>=0&&p.currency==='EUR'){result.price=p.price;result.currency='EUR';}
 if(typeof p.stock==='number'&&Number.isSafeInteger(p.stock)&&p.stock>=0)result.stock=p.stock;
 if(typeof p.imageUrl==='string'){try{const u=new URL(p.imageUrl);if(u.protocol==='https:'&&!u.username&&!u.password)result.imageUrl=u.href;}catch{}}
 return result;
}
export async function stageRetailPage(connector:RetailConnector,cursor?:string){
 const page=await connector.fetchPage(cursor);
 if(!Array.isArray(page.products)||page.products.length>1000)throw Error('Invalid provider page');
 const items=new Map<string,RetailProduct>();let rejected=0;
 for(const raw of page.products){const p=normalizeRetailProduct(raw);if(!p){rejected++;continue;}items.set(p.ean,p);}
 return {providerId:connector.providerId,items:[...items.values()],received:page.products.length,rejected,nextCursor:page.nextCursor};
}
