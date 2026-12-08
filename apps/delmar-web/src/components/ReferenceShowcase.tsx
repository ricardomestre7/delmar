'use client';
import {useState} from 'react';
type Item={ean:string;name:string;quantity:string;imageUrl?:string;categories:string[]};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const groups:[string,RegExp][]=[
 ['Bebidas',/beverages|juices|waters|drinks|nectars/],
 ['Laticínios e ovos',/dairies|milk|cheeses|yogurts|eggs/],
 ['Congelados',/frozen|ice-cream/],
 ['Padaria e cereais',/breads|bakery|breakfast-cereals/],
 ['Doces e snacks',/snacks|chocolates|candies|biscuits/],
 ['Mercearia',/pastas|rice|oils|sauces|canned|legumes|groceries|flours/],
 ['Higiene e limpeza',/detergents|cleaning|hygiene/]
];
function department(p:Item){const tags=(p.categories||[]).join(' ').toLowerCase();return groups.find(([,pattern])=>pattern.test(tags))?.[0]||'Outros produtos';}
export default function ReferenceShowcase({items}:{items:Item[]}){
 const [query,setQuery]=useState(''),[group,setGroup]=useState(''),[limit,setLimit]=useState(48);
 const departments=[...new Set(items.map(department))].sort((a,b)=>a.localeCompare(b,'pt'));
 const filtered=items.filter(p=>(!group||department(p)===group)&&normalize(p.name+' '+p.ean+' '+p.quantity).includes(normalize(query.trim())));
 return <div className="mt-6">
 <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Pesquisar produtos<input type="search" className="mt-1 block w-full rounded-xl border border-stone-300 p-3" placeholder="Nome ou código EAN" value={query} onChange={e=>{setQuery(e.target.value);setLimit(48);}}/></label><label className="text-sm font-semibold">Departamento<select className="mt-1 block w-full rounded-xl border border-stone-300 p-3" value={group} onChange={e=>{setGroup(e.target.value);setLimit(48);}}><option value="">Todos os departamentos</option>{departments.map(d=><option key={d}>{d}</option>)}</select></label></div>
 <p className="my-4 text-sm text-amh-slate" role="status">{filtered.length} referências encontradas</p>
 <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">{filtered.slice(0,limit).map(p=><article key={p.ean} className="flex min-w-0 flex-col rounded-xl border border-stone-200 bg-white p-3" style={{height:270,overflow:"hidden"}}><div className="relative flex items-center justify-center rounded-lg bg-white" style={{height:160,minHeight:160,maxHeight:160,width:"100%",overflow:"hidden",flexShrink:0}}><img src={p.imageUrl} alt={p.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="object-contain" style={{display:"block",width:"100%",height:"100%",maxHeight:160,maxWidth:"100%",objectFit:"contain",objectPosition:"center"}}/></div><h3 className="mt-2 text-sm font-semibold leading-tight text-amh-navy" style={{height:36,minHeight:36,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>{p.name}</h3><p className="mt-1 text-xs text-amh-slate" style={{height:16,minHeight:16,overflow:"hidden"}}>{p.quantity}</p><a className="mt-auto pt-1 text-xs text-amh-slate underline" style={{fontSize:11,lineHeight:"14px"}} href={'https://world.openfoodfacts.org/product/'+p.ean} target="_blank" rel="noreferrer">Fonte · CC BY-SA</a></article>)}</div>
 {!filtered.length&&<p>Nenhuma referência encontrada.</p>}
 {limit<filtered.length&&<button className="mx-auto mt-6 block rounded-full bg-amh-navy px-6 py-3 text-white" onClick={()=>setLimit(n=>n+48)}>Ver mais produtos ({filtered.length-limit})</button>}
 </div>;
}
