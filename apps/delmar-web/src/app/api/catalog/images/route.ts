import {NextRequest,NextResponse} from 'next/server';
import {isStaffAuthenticated} from '@/lib/internal-auth';
import {getCatalogProducts,approveCatalogImage} from '@/lib/catalog-store';
import {findImage,validGtin} from '@/lib/image-engine';
export async function POST(req:NextRequest){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 try{const v=await req.json();if(typeof v.sku!=='string')return NextResponse.json({error:'SKU inválido.'},{status:400});const p=(await getCatalogProducts()).find(x=>x.sku===v.sku);if(!p||p.imageUrl)return NextResponse.json({error:'Produto indisponível para enriquecimento.'},{status:400});const code=p.ean||p.sku;if(!validGtin(code))return NextResponse.json({error:'EAN válido necessário.'},{status:422});const candidate=await findImage(code);
 if(v.action==='approve'){
 if(v.rightsConfirmed!==true||!candidate||candidate.imageUrl!==v.imageUrl||candidate.source!==v.source)return NextResponse.json({error:'Candidato ou autorização inválidos.'},{status:400});
 await approveCatalogImage(p.sku,candidate);return NextResponse.json({ok:true});
 }
 return NextResponse.json({sku:p.sku,candidate});}catch{return NextResponse.json({error:'Pesquisa indisponível.'},{status:400});}
}
