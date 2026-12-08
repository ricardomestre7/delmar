import {NextRequest,NextResponse} from 'next/server';
import {isStaffAuthenticated} from '@/lib/internal-auth';
import {readReferences} from '@/lib/reference-library';
import {importCatalogRows} from '@/lib/catalog-store';

export async function POST(req:NextRequest){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 try{
  const body=await req.json();
  const ean=typeof body.ean==='string'?body.ean.trim():'';
  const price=typeof body.price==='number'?body.price:NaN;
  const unit=typeof body.unit==='string'?body.unit.trim():'';
  const inStock=body.inStock;
  if(!/^[0-9]{8,14}$/.test(ean)||!Number.isFinite(price)||price<=0||price>100000||!unit||unit.length>80||typeof inStock!=='boolean'){
   return NextResponse.json({error:'Confirme referência, preço, unidade e disponibilidade.'},{status:400});
  }
  const references=await readReferences();
  const reference=references.find(item=>item.ean===ean);
  if(!reference)return NextResponse.json({error:'Referência não encontrada na biblioteca.'},{status:404});
  const summary=await importCatalogRows([{
   sku:'AMH-'+ean,ean,name:reference.name,price:Number(price.toFixed(2)),
   unit,category:'Marca Própria Amanhecer',isOwnBrand:true,inStock,
   description:reference.name+' — disponibilidade e preço confirmados pelo estabelecimento.'
  }]);
  return NextResponse.json({ok:true,...summary});
 }catch{
  return NextResponse.json({error:'Não foi possível guardar o produto no catálogo.'},{status:500});
 }
}
