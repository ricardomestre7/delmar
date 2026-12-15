'use client';

import { useCallback, useEffect, useState } from 'react';
import { Camera, ImageOff } from 'lucide-react';

type P = { sku: string; name: string; category: string; imageUrl?: string; isFlyerOffer?: boolean };

/** Reduz a fotografia no telemóvel antes de enviar (máx. 1200 px, JPEG). */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha'))), 'image/jpeg', 0.85));
}

/** Fotografias dos produtos: tirar com o telemóvel e aparece logo na montra pública. */
export default function ProductPhotosPanel() {
  const [items, setItems] = useState<P[]>([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(true);

  const load = useCallback(async () => {
    const r = await fetch('/api/catalog', { cache: 'no-store' });
    if (r.ok) setItems((await r.json()).items.filter((p: P & { previewOnly?: boolean }) => !p.previewOnly));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function upload(p: P, file?: File) {
    if (!file) return;
    setBusy(p.sku); setMsg('');
    try {
      const body = await shrink(file).catch(() => file);
      const r = await fetch('/api/catalog/photo?sku=' + encodeURIComponent(p.sku), { method: 'POST', body });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Não foi possível guardar.');
      setMsg(`Fotografia de «${p.name}» já está na montra.`);
      await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Falha de comunicação.'); }
    finally { setBusy(''); }
  }

  async function remove(p: P) {
    if (!window.confirm(`Retirar a fotografia de «${p.name}»?`)) return;
    setBusy(p.sku);
    await fetch('/api/catalog/photo?sku=' + encodeURIComponent(p.sku), { method: 'DELETE' });
    setBusy(''); await load();
  }

  const missing = items.filter((p) => !p.imageUrl).length;
  const list = onlyMissing ? items.filter((p) => !p.imageUrl) : items;

  return (
    <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-amh-navy"><Camera className="h-5 w-5 text-amh-red" /> Fotografias dos produtos</h2>
        <label className="flex items-center gap-2 text-xs font-bold text-amh-slate"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} className="accent-amh-red" /> Só os que faltam ({missing})</label>
      </div>
      <p className="mt-1 text-sm text-amh-slate">Toque em «Tirar foto», fotografe o produto e ele aparece de imediato na montra dos clientes. Use fotografias da própria loja.</p>
      {msg && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {list.length === 0 && <li className="text-sm text-emerald-800">Todos os produtos têm fotografia.</li>}
        {list.map((p) => (
          <li key={p.sku} className="flex items-center gap-3 rounded-2xl border border-stone-200 p-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-stone-100">
              {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full w-full object-cover" /> : <ImageOff className="h-6 w-6 text-stone-400" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-amh-navy">{p.name}</p>
              <p className="text-xs text-stone-500">{p.category}{p.isFlyerOffer ? ' · Em promoção' : ''}</p>
              <div className="mt-1.5 flex gap-2">
                <label className={`cursor-pointer rounded-full bg-amh-red px-3 py-1 text-xs font-bold text-white ${busy === p.sku ? 'opacity-50' : ''}`}>
                  {busy === p.sku ? 'A enviar…' : p.imageUrl ? 'Trocar foto' : 'Tirar foto'}
                  <input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy === p.sku} onChange={(e) => { upload(p, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {p.imageUrl && <button type="button" onClick={() => remove(p)} className="rounded-full border border-stone-200 px-3 py-1 text-xs font-bold text-stone-600">Retirar</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
