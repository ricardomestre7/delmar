import type { Metadata } from 'next';
import { CatalogClient } from '@/components/CatalogClient';
import { readReferences } from '@/lib/reference-library';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Marca Própria Amanhecer', description: 'Catálogo comercial e montra de referências Amanhecer.' };

export default async function MarcaPropriaPage() {
  let refs: Awaited<ReturnType<typeof readReferences>> = [];
  let unavailable = false;
  try { refs = await readReferences(); } catch { unavailable = true; }
  const illustrated = refs.filter(p => {
    try { const u = new URL(p.imageUrl || ''); return u.protocol === 'https:' && u.hostname === 'images.openfoodfacts.org' && p.imageLicense?.includes('CC BY-SA'); } catch { return false; }
  }).sort((a,b) => a.name.localeCompare(b.name,'pt'));
  return (
    <main className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="amh-h1 text-amh-navy">Marca Própria Amanhecer</h1>
        <section className="mt-8">
          <h2 className="text-2xl font-bold text-amh-navy">Catálogo comercial</h2>
          <CatalogClient initialFilterOwnBrand />
        </section>
        <section className="mt-12 border-t pt-8" aria-labelledby="reference-title">
          <h2 id="reference-title" className="text-2xl font-bold text-amh-navy">Descubra a gama Amanhecer</h2>
          <p className="mt-2 text-amh-slate">Montra de referência: {illustrated.length} produtos ilustrados. Preço e disponibilidade no Delmar sujeitos a confirmação. Esta secção não permite encomendas.</p>
          {unavailable && <p>Biblioteca temporariamente indisponível.</p>}
          {!unavailable && !illustrated.length && <p>Montra em preparação.</p>}
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {illustrated.map(p => <article key={p.ean} className="rounded-2xl border border-stone-200 p-3">
              <img src={p.imageUrl} alt={p.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="aspect-square w-full object-contain bg-white" />
              <h3 className="mt-3 font-semibold text-amh-navy">{p.name}</h3>
              <p className="text-sm text-amh-slate">{p.quantity}</p>
              <a className="text-xs underline" href={'https://world.openfoodfacts.org/product/'+p.ean} target="_blank" rel="noreferrer">Open Food Facts · CC BY-SA</a>
            </article>)}
          </div>
          <p className="mt-4 text-xs">Dados de referência: Open Food Facts (ODbL). Fotografias: colaboradores Open Food Facts (CC BY-SA), atribuição na página de cada produto.</p>
        </section>
      </div>
    </main>
  );
}
