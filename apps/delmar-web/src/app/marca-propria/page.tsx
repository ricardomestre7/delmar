import type { Metadata } from 'next';
import ReferenceShowcase from '@/components/ReferenceShowcase';
import { CatalogClient } from '@/components/CatalogClient';
import { readReferences } from '@/lib/reference-library';
import { hasValidProductImage } from '@/lib/catalog-quality';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Marca Própria Amanhecer', description: 'Coleção comercial e montra de referências Amanhecer no Delmar Supermercados.' };

export default async function MarcaPropriaPage() {
  let refs: Awaited<ReturnType<typeof readReferences>> = [];
  let unavailable = false;
  try { refs = await readReferences(); } catch { unavailable = true; }
  const illustrated = refs.filter(p => {
    if (!hasValidProductImage(p.imageUrl)) return false;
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
          <ReferenceShowcase items={illustrated.map(({ean,name,quantity,imageUrl,categories})=>({ean,name,quantity,imageUrl,categories}))} />
          <p className="mt-4 text-xs">Dados de referência: Open Food Facts (ODbL). Fotografias: colaboradores Open Food Facts (CC BY-SA), atribuição na página de cada produto.</p>
        </section>
      </div>
    </main>
  );
}
