import {NextRequest,NextResponse} from 'next/server';
import {isStaffAuthenticated} from '@/lib/internal-auth';
import {validGtin} from '@/lib/image-engine';
import {readReferences,mergeReferences,type Reference} from '@/lib/reference-library';
export async function GET(){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 try{const items=await readReferences();return NextResponse.json({count:items.length,items});}catch{return NextResponse.json({error:'Biblioteca indisponível.'},{status:500});}
}
export async function POST(req:NextRequest){
 if(!(await isStaffAuthenticated()))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 try{
 const {page}=await req.json();if(!Number.isInteger(page)||page<1||page>100)return NextResponse.json({error:'Página inválida.'},{status:400});
 const u=new URL('https://world.openfoodfacts.org/api/v2/search');u.search=new URLSearchParams({brands_tags:'amanhecer',page_size:'50',page:String(page),fields:'code,product_name,product_name_pt,brands,quantity,categories_tags,image_front_url'}).toString();
 const r=await fetch(u,{headers:{'User-Agent':'DelmarCatalog/1.0 (CylinderMargin)'},signal:AbortSignal.timeout(20000),cache:'no-store'});if(!r.ok)throw Error('Fonte indisponível.');
 const d=await r.json();if(!Array.isArray(d.products)||!Number.isFinite(d.count))throw Error('Resposta inválida.');
 const items:Reference[]=[];
 for(const p of d.products){const ean=String(p.code),name=p.product_name_pt||p.product_name,brand=String(p.brands||'');if(!validGtin(ean)||typeof name!=='string'||!name.trim()||!brand.toLowerCase().split(',').some(b=>b.trim()==='amanhecer'))continue;
 const item:Reference={ean,name,brand,quantity:String(p.quantity||''),categories:Array.isArray(p.categories_tags)?p.categories_tags.filter((c:unknown)=>typeof c==='string'):[],source:'https://world.openfoodfacts.org/product/'+ean};
 if(typeof p.image_front_url==='string'){try{const url=new URL(p.image_front_url);if(url.protocol==='https:'&&url.hostname==='images.openfoodfacts.org'){item.imageUrl=url.href;item.imageLicense='CC BY-SA (Open Food Facts)';}}catch{}}
 items.push(item);}
 const summary=await mergeReferences(items);return NextResponse.json({...summary,page,sourceCount:d.count,hasMore:page*50<d.count,license:'ODbL'});
 }catch{return NextResponse.json({error:'Não foi possível importar esta página.'},{status:502});}
}
