import 'server-only';
import type {RetailConnector,RetailPage} from './retail-connect';
export function configuredRetailConnector():RetailConnector{
 const endpoint=process.env.RETAIL_FEED_URL,token=process.env.RETAIL_FEED_TOKEN,providerId=process.env.RETAIL_PROVIDER_ID;
 if(!endpoint||!token||!providerId)throw Error('Fornecedor não configurado.');
 const base=new URL(endpoint);
 if(base.protocol!=='https:'||base.username||base.password||base.hash)throw Error('Endpoint inválido.');
 return {providerId,async fetchPage(cursor?:string):Promise<RetailPage>{
 const url=new URL(base);if(cursor){if(cursor.length>1024)throw Error('Cursor inválido');url.searchParams.set('cursor',cursor);}
 const response=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Fornecedor indisponível.');
 if(!response.body)throw Error('Resposta vazia.');
 const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5*1024*1024){await reader.cancel();throw Error('Resposta demasiado grande.');}chunks.push(value);}}finally{reader.releaseLock();}
 const d=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!Array.isArray(d.products)||d.products.length>1000|| (d.nextCursor!==undefined&&(typeof d.nextCursor!=='string'||d.nextCursor.length>1024)))throw Error('Formato incompatível.');
 return {products:d.products,nextCursor:d.nextCursor};
 }};
}
