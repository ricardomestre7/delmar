import 'server-only';
export function validGtin(code:string){if(!/^(\d{8}|\d{12,14})$/.test(code))return false;const digits=code.split('').map(Number);const check=digits.pop();return (10-digits.reverse().reduce((s,n,i)=>s+n*(i%2===0?3:1),0)%10)%10===check;}
export async function findImage(code:string){
 if(!validGtin(code))return null;
 for(const host of ['world.openfoodfacts.org','world.openbeautyfacts.org','world.openproductsfacts.org']){
 try{const r=await fetch('https://'+host+'/api/v2/product/'+code+'.json?fields=code,product_name,image_front_url',{headers:{'User-Agent':'DelmarCatalog/1.0 (CylinderMargin)'},signal:AbortSignal.timeout(5000),cache:'no-store'});if(!r.ok)continue;const data=await r.json();const p=data.product;if(String(p?.code)!==code||!p?.image_front_url)continue;const u=new URL(p.image_front_url);if(u.protocol!=='https:'||u.hostname!=='images.openfoodfacts.org')continue;return {ean:code,name:p.product_name,imageUrl:u.href,source:'https://'+host+'/product/'+code};}catch{continue;}
 }return null;
}
