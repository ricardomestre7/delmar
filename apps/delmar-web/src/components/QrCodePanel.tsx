'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, QrCode } from 'lucide-react';

/** QR Code de acesso dos clientes à loja/app Delmar, para imprimir na caixa, montra e sacos. */
export default function QrCodePanel() {
  const [url, setUrl] = useState('');
  const [svg, setSvg] = useState('');
  const [png, setPng] = useState('');

  useEffect(() => {
    const target = `${window.location.origin}/?origem=qr`;
    setUrl(target);
    const opts = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark: '#1a1a2e', light: '#ffffff' } };
    QRCode.toString(target, { ...opts, type: 'svg' }).then(setSvg).catch(() => undefined);
    QRCode.toDataURL(target, { ...opts, width: 1024 }).then(setPng).catch(() => undefined);
  }, []);

  function print() {
    const w = window.open('', '_blank', 'width=600,height=800');
    if (!w) return;
    w.document.write(`<!doctype html><html lang="pt-PT"><head><title>QR Code Delmar</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px}img{width:320px;height:320px}h1{color:#ed1b28;margin:0 0 8px}p{color:#333}</style></head><body><h1>Delmar na sua mão</h1><p>Aponte a câmara, instale a app e receba as nossas promoções.</p><img src="${png}" alt="QR Code"><p style="font-size:12px;color:#777">${url}</p><script>onload=()=>print()<\/script></body></html>`);
    w.document.close();
  }

  return (
    <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <QrCode className="h-5 w-5 text-amh-red" />
        <h2 className="text-lg font-extrabold text-amh-navy">QR Code para os clientes</h2>
      </div>
      <p className="mt-1 text-sm text-amh-slate">
        Os clientes apontam a câmara, abrem a loja e instalam a app. Só veem produtos, preços e promoções; não têm acesso a nada da gestão.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        {svg && <div className="h-44 w-44 rounded-2xl border border-stone-200 p-2" dangerouslySetInnerHTML={{ __html: svg }} />}
        <div className="space-y-2 text-sm">
          <p className="break-all text-xs text-stone-500">{url}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={print} disabled={!png} className="inline-flex items-center gap-1.5 rounded-full bg-amh-red px-4 py-2 text-xs font-bold text-white disabled:opacity-50"><Printer className="h-4 w-4" /> Imprimir cartaz</button>
            {png && <a href={png} download="qr-delmar.png" className="rounded-full border border-stone-300 px-4 py-2 text-xs font-bold text-amh-navy">Descarregar PNG</a>}
            {svg && <a href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} download="qr-delmar.svg" className="rounded-full border border-stone-300 px-4 py-2 text-xs font-bold text-amh-navy">Descarregar SVG</a>}
          </div>
        </div>
      </div>
    </section>
  );
}
