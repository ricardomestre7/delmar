import {NextResponse} from 'next/server';
import {staffWithRole} from '@/lib/internal-auth';
import {verifyLicense} from '@/lib/license-verifier';
export async function GET(){
 const headers={'Cache-Control':'private, no-store'};
 if(!(await staffWithRole(['encarregado','suporte'])))return NextResponse.json({error:'Acesso reservado.'},{status:401,headers});
 const token=process.env.MINHA_REDE_LICENSE||'',key=process.env.MINHA_REDE_PUBLIC_KEY||'',id=process.env.MINHA_REDE_INSTALLATION_ID||'',domain=process.env.MINHA_REDE_DOMAIN||'';
 const license=verifyLicense(token,key,id,domain);
 return NextResponse.json({configured:Boolean(token&&key&&id&&domain),valid:Boolean(license),edition:license?.edition??null,expiresAt:license?.expiresAt??null},{headers});
}
