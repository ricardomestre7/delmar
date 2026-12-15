import {NextRequest,NextResponse} from 'next/server';
import {staffWithRole,isOwnerAuthenticated} from '@/lib/internal-auth';
import {readCommunity,invite,revoke,publish,memberFor} from '@/lib/community-store';
const cookie='delmar_member';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:NextRequest){
 try{
 if(await staffWithRole(['encarregado','moderador'])){const d=await readCommunity();return reply({staff:true,members:d.members.map(({id,name,active})=>({id,name,active})),posts:d.posts});}
 const m=await memberFor(req.cookies.get(cookie)?.value||'');if(!m)return reply({error:'Acesso reservado.'},401);
 return reply({member:{id:m.id,name:m.name},posts:(await readCommunity()).posts});
 }catch{return reply({error:'Comunidade indisponível.'},503);}
}
export async function POST(req:NextRequest){
 try{
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Origem inválida.'},403);
 const d=await req.json();
 if(d.action==='login'){const token=typeof d.token==='string'?d.token:'';const m=await memberFor(token);if(!m)return reply({error:'Convite inválido.'},401);const res=reply({ok:true});res.cookies.set(cookie,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:86400*7});return res;}
 if(d.action==='logout'){const res=reply({ok:true});res.cookies.delete(cookie);return res;}
 if(!(await staffWithRole(['encarregado','moderador'])))return reply({error:'Acesso reservado à gestão.'},403);
 if((d.action==='invite'||d.action==='revoke')&&!(await isOwnerAuthenticated()))return reply({error:'Reservado ao encarregado da loja.'},403);
 if(d.action==='invite'&&typeof d.name==='string'&&d.name.trim().length>=2&&d.name.length<=100)return reply(await invite(d.name.trim()),201);
 if(d.action==='revoke'&&typeof d.id==='string')return reply({ok:await revoke(d.id)});
 if(d.action==='publish'&&typeof d.title==='string'&&typeof d.body==='string'&&d.title.trim()&&d.body.trim()&&d.title.length<=150&&d.body.length<=4000)return reply(await publish(d.title.trim(),d.body.trim()),201);
 return reply({error:'Pedido inválido.'},400);
 }catch{return reply({error:'Não foi possível concluir o pedido.'},400);}
}
