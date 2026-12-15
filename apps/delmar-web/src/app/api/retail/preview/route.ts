import {NextRequest,NextResponse} from 'next/server';
import {staffWithRole} from '@/lib/internal-auth';
import {configuredRetailConnector} from '@/lib/retail-http';
import {stageRetailPage} from '@/lib/retail-connect';
export async function GET(req:NextRequest){
 const headers={'Cache-Control':'private, no-store'};
 if(!(await staffWithRole(['encarregado','suporte'])))return NextResponse.json({error:'Acesso reservado.'},{status:401,headers});
 const cursor=req.nextUrl.searchParams.get('cursor')||undefined;
 if(cursor&&cursor.length>1024)return NextResponse.json({error:'Cursor inválido.'},{status:400,headers});
 try{return NextResponse.json(await stageRetailPage(configuredRetailConnector(),cursor),{headers});}
 catch{return NextResponse.json({error:'Fornecedor não configurado ou resposta incompatível.'},{status:502,headers});}
}
