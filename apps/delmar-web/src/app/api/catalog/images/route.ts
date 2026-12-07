import {NextRequest,NextResponse} from 'next/server';
import {isStaffAuthenticated} from '@/lib/internal-auth';
import {getCatalogProducts} from '@/lib/catalog-store';
import {findImage,validGtin} from '@/lib/image-engine';
export async function POST(req:NextRequest){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 try{const v=await req.json();if(typeof v.sku!=='string')return NextResponse.json({error:'SKU inválido.'},{status:400});const p=(await getCatalogProducts()).find(x=>x.sku===v.sku);if(!p||p.imageUrl)return NextResponse.json({error:'Produto indisponível para enriquecimento.'},{status:400});const code=p.ean||p.sku;if(!validGtin(code))return NextResponse.json({error:'EAN válido necessário.'},{status:422});return NextResponse.json({sku:p.sku,candidate:await findImage(code)});}catch{return NextResponse.json({error:'Pesquisa indisponível.'},{status:400});}
}
