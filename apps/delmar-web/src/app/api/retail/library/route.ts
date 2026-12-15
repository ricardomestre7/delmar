import {NextRequest,NextResponse} from 'next/server';
import {staffWithRole} from '@/lib/internal-auth';
import {configuredRetailConnector} from '@/lib/retail-http';
import {stageRetailPage} from '@/lib/retail-connect';
import {readRetail,saveRetail} from '@/lib/retail-store';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){if(!(await staffWithRole(['encarregado','suporte'])))return reply({error:'Acesso reservado.'},401);try{const items=await readRetail();return reply({total:items.length,items});}catch{return reply({error:'Biblioteca indisponível.'},503);}}
export async function POST(req:NextRequest){
 if(!(await staffWithRole(['encarregado','suporte'])))return reply({error:'Acesso reservado.'},401);
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Origem inválida.'},403);
 try{const d=await req.json();if(d.cursor!==undefined&&(typeof d.cursor!=='string'||d.cursor.length>1024))return reply({error:'Cursor inválido.'},400);
 const page=await stageRetailPage(configuredRetailConnector(),d.cursor);const summary=await saveRetail(page.providerId,page.items);return reply({...summary,nextCursor:page.nextCursor,rejected:page.rejected});}catch{return reply({error:'Importação indisponível.'},502);}
}
