import {NextRequest,NextResponse} from 'next/server';
import {isStaffAuthenticated} from '@/lib/internal-auth';
import {validGtin} from '@/lib/image-engine';
export async function GET(req:NextRequest){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 const page=Number(req.nextUrl.searchParams.get('page')||1);
 if(!Number.isInteger(page)||page<1||page>100)return NextResponse.json({error:'Página inválida.'},{status:400});
 try{
 const u=new URL('https://world.openfoodfacts.org/api/v2/search');
 u.search=new URLSearchParams({brands_tags:'amanhecer',page_size:'50',page:String(page),fields:'code,product_name,product_name_pt,brands,quantity,categories_tags,image_front_url'}).toString();
 const r=await fetch(u,{headers:{'User-Agent':'DelmarCatalog/1.0 (CylinderMargin)'},signal:AbortSignal.timeout(20000),cache:'no-store'});
 if(!r.ok)throw Error();
 const data=await r.json();
 const items=(Array.isArray(data.products)?data.products:[]).filter((p:any)=>validGtin(String(p.code))&&typeof (p.product_name_pt||p.product_name)==='string'&&String(p.brands||'').toLowerCase().split(',').some((b:string)=>b.trim()==='amanhecer')).map((p:any)=>({ean:String(p.code),name:p.product_name_pt||p.product_name,brand:p.brands,quantity:p.quantity||'',categories:p.categories_tags||[],source:'https://world.openfoodfacts.org/product/'+p.code}));
 return NextResponse.json({page,count:data.count,items,license:'ODbL',source:'Open Food Facts'});
 }catch{return NextResponse.json({error:'Fonte indisponível. Tente novamente mais tarde.'},{status:502});}
}
