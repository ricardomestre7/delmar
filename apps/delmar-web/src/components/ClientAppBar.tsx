'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bell, BellOff, Download, X } from 'lucide-react';

/**
 * Barra para clientes (só visualização): instalar a aplicação e receber
 * promoções. Não aparece nas áreas internas da equipa.
 */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

const HIDDEN_ON = ['/painel', '/rede-interna'];

export default function ClientAppBar() {
  const pathname = usePathname() || '/';
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [closed, setClosed] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then(async (reg) => {
        const sub = await reg.pushManager?.getSubscription().catch(() => null);
        setSubscribed(Boolean(sub));
      }).catch(() => undefined);
    }
    setPushSupported('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    try { setClosed(localStorage.getItem('delmar_app_bar') === 'fechada'); } catch { setClosed(false); }
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;
  const canInstall = !standalone && (installEvt || ios);
  const canPush = pushSupported && (!ios || standalone); // no iPhone, só depois de instalada
  if (closed || (!canInstall && !canPush)) return null;

  async function install() {
    if (installEvt) {
      await installEvt.prompt();
      setInstallEvt(null);
    } else if (ios) {
      setMsg('No iPhone: toque em Partilhar e depois em «Adicionar ao ecrã principal».');
    }
  }

  async function togglePush() {
    setBusy(true); setMsg('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const current = await reg.pushManager.getSubscription();
      if (current) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: current.endpoint }) });
        await current.unsubscribe();
        setSubscribed(false);
        setMsg('Deixou de receber promoções.');
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted') { setMsg('As notificações foram bloqueadas neste telemóvel.'); return; }
      const { publicKey } = await (await fetch('/api/push/key')).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
      if (!r.ok) throw new Error();
      setSubscribed(true);
      setMsg('Pronto! Vai receber as promoções e descontos do Delmar.');
    } catch {
      setMsg('Não foi possível ativar as notificações. Tente novamente.');
    } finally { setBusy(false); }
  }

  function close() {
    setClosed(true);
    try { localStorage.setItem('delmar_app_bar', 'fechada'); } catch { /* sem armazenamento */ }
  }

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-3 shadow-xl sm:bottom-5">
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-wrap gap-2">
          {canInstall && (
            <button type="button" onClick={install} className="inline-flex items-center gap-1.5 rounded-full bg-amh-red px-4 py-2 text-xs font-bold text-white">
              <Download className="h-4 w-4" /> Instalar a app Delmar
            </button>
          )}
          {canPush && (
            <button type="button" disabled={busy} onClick={togglePush} className="inline-flex items-center gap-1.5 rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
              {subscribed ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              {subscribed ? 'Desligar promoções' : 'Receber promoções'}
            </button>
          )}
        </div>
        <button type="button" onClick={close} aria-label="Fechar" className="rounded-full p-1 text-stone-400 hover:text-stone-700"><X className="h-4 w-4" /></button>
      </div>
      {msg && <p role="status" className="mt-2 text-xs font-semibold text-stone-700">{msg}</p>}
      {ios && !standalone && !msg && <p className="mt-2 text-[11px] text-stone-500">No iPhone, instale primeiro a app para poder receber promoções.</p>}
    </div>
  );
}
