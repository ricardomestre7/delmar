'use client';

import MarketplacePanel from '@/components/MarketplacePanel';

import CommunityAdmin from '@/components/CommunityAdmin';
import RetailConnectPanel from '@/components/RetailConnectPanel';
import ReferenceLibraryPanel from '@/components/ReferenceLibraryPanel';
import AmanhecerImportPanel from '@/components/AmanhecerImportPanel';
import CatalogImagePanel from '@/components/CatalogImagePanel';
import BusinessDashboard from '@/components/BusinessDashboard';
import EquipaPanel from '@/components/EquipaPanel';
import QrCodePanel from '@/components/QrCodePanel';
import PromoPushPanel from '@/components/PromoPushPanel';
import NewOrdersAlert from '@/components/NewOrdersAlert';
import StaffNoticesPanel from '@/components/StaffNoticesPanel';
import CommandCenter from '@/components/CommandCenter';
import ProductPhotosPanel from '@/components/ProductPhotosPanel';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Globe, Lock, LogOut, MessageSquareLock, RefreshCw, Upload } from 'lucide-react';
import { parseCatalogXml } from '@/lib/catalog-xml';
import { formatEur } from '@/lib/catalog-data';
import type { OrderStatus, StoreOrder } from '@/lib/orders-store';

type Role = 'encarregado' | 'moderador' | 'suporte';
const ROLE_LABEL: Record<Role, string> = { encarregado: 'Encarregado', moderador: 'Moderadora', suporte: 'Suporte técnico CylinderMargin' };

const STATUS_OPTIONS: Array<{ value: OrderStatus; label: string; color: string }> = [
  { value: 'pendente', label: 'Pendente', color: 'bg-amber-100 text-amber-900' },
  { value: 'em_preparacao', label: 'Em Preparação', color: 'bg-blue-100 text-blue-900' },
  { value: 'pronto', label: 'Pronta', color: 'bg-emerald-100 text-emerald-900' },
  { value: 'entregue', label: 'Entregue', color: 'bg-stone-200 text-stone-700' },
];

export default function PainelLojaPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [userInput, setUserInput] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const [staffName, setStaffName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetValid, setResetValid] = useState<'checking' | 'valid' | 'invalid' | null>(null);
  const [resetInfo, setResetInfo] = useState<string | null>(null);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [resetting, setResetting] = useState(false);
  const [recoveryLink, setRecoveryLink] = useState<{ url: string; whatsappUrl: string; expiresAt: string } | null>(null);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryStatus, setRecoveryStatus] = useState<string | null>(null);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [pendingCatalog, setPendingCatalog] = useState<{body:string; summary:{added:number;updated:number;skipped:number;total:number}; sample:Record<string,unknown>[]}|null>(null);

  const [syncResult, setSyncResult] = useState<{
    checkedAt?: string;
    flyerLinks?: string[];
    error?: string;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      const data = await res.json();
      if(!res.ok){setAuthenticated(false);setOrders([]);return;}
      if (Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const tok = new URLSearchParams(window.location.search).get('reset');
    if (tok) {
      setResetToken(tok);
      setResetValid('checking');
      fetch(`/api/internal/auth/recovery?token=${encodeURIComponent(tok)}`, { cache: 'no-store' })
        .then(async (r) => {
          const d = await r.json();
          if (!active) return;
          if (!r.ok || !d.valid) {
            setResetValid('invalid');
            setResetInfo(d.error || 'Ligação de recuperação expirada ou já utilizada.');
          } else {
            setResetValid('valid');
            setResetInfo(`Válido até ${new Date(d.expiresAt).toLocaleString('pt-PT')} (utilização única).`);
          }
        })
        .catch(() => {
          if (active) {
            setResetValid('invalid');
            setResetInfo('Não foi possível validar a ligação de recuperação.');
          }
        });
    }
    fetch('/api/internal/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const ok = d.authenticated === true;
        setAuthenticated(ok);
        setRole(ok ? d.role : null);
        setStaffName(ok ? d.name || '' : '');
        setAuthChecked(true);
        if (ok && d.role !== 'suporte') {
          loadOrders();
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [loadOrders]);

  async function handleForgotSubmit() {
    if (!forgotEmail.trim()) return;
    setForgotBusy(true);
    setForgotMsg(null);
    try {
      const res = await fetch('/api/internal/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      setForgotMsg(data.message || data.error || 'Pedido processado.');
    } catch {
      setForgotMsg('Não foi possível enviar o pedido neste momento.');
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetToken) return;
    setAuthError(null);
    if (newPass.length < 16) {
      setAuthError('A nova senha deve ter pelo menos 16 caracteres.');
      return;
    }
    if (newPass !== confirmPass) {
      setAuthError('As senhas não coincidem.');
      return;
    }
    setResetting(true);
    try {
      const res = await fetch('/api/internal/auth/recovery', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: newPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Não foi possível redefinir a senha.');
        return;
      }
      window.history.replaceState(null, '', '/painel');
      setResetToken(null);
      setResetValid(null);
      setNewPass('');
      setConfirmPass('');
      setAuthenticated(false);
      setAuthNotice('Senha redefinida com sucesso. Todas as sessões anteriores foram encerradas. Entre com a nova senha.');
    } catch {
      setAuthError('Falha ao redefinir a senha.');
    } finally {
      setResetting(false);
    }
  }

  async function handleGenerateRecoveryLink() {
    setRecoveryBusy(true);
    setRecoveryStatus(null);
    try {
      const res = await fetch('/api/internal/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecoveryStatus(data.error || 'Não foi possível gerar o link.');
        return;
      }
      setRecoveryLink(data);
      setRecoveryStatus('Link temporário gerado. Encaminhe ao Sr. Pedro por WhatsApp.');
    } catch {
      setRecoveryStatus('Erro ao gerar link de recuperação.');
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/internal/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: userInput, password: pinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Senha incorreta.');
        return;
      }
      setAuthenticated(true);
      setRole(data.role);
      setStaffName(data.name || '');
      setPinInput('');
      if (data.role !== 'suporte') await loadOrders();
      else setLoading(false);
    } catch {
      setAuthError('Falha ao validar senha.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/internal/auth', { method: 'DELETE' });
    setAuthenticated(false);
    setRole(null);
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg(null);
    setImportErr(null);
    setPendingCatalog(null);
    setImporting(true);
    try {
      if (file.size > 10_000_000) throw Error('Ficheiro demasiado grande (máximo 10 MB).');
      const text = await file.text();
      const ext = file.name.toLowerCase().split('.').pop();
      const payload = ext === 'xml' ? {items:parseCatalogXml(text)} : ext === 'json' ? JSON.parse(text) : {csv:text};
      const body = JSON.stringify(Array.isArray(payload) ? {items:payload} : payload);
      const res = await fetch('/api/catalog/import?preview=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        setImportErr(data.error || 'Erro ao importar ficheiro.');
      } else {
        setPendingCatalog({body,summary:data.summary,sample:data.sample});
      }
    } catch (error) {
      setImportErr(error instanceof Error ? error.message : 'Falha ao ler ou enviar o ficheiro.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  }

  async function confirmCatalogImport() {
    if (!pendingCatalog || importing) return;
    setImporting(true); setImportErr(null);
    try {
      const res = await fetch('/api/catalog/import', {method:'POST',headers:{'Content-Type':'application/json'},body:pendingCatalog.body});
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Erro na importação.');
      const s = data.summary;
      setImportMsg(`Catálogo atualizado: ${s.added} novos, ${s.updated} atualizados, ${s.skipped} ignorados (total: ${s.total} artigos).`);
      setPendingCatalog(null);
    } catch(error) { setImportErr(error instanceof Error ? error.message : 'Erro na importação.'); }
    finally { setImporting(false); }
  }

  async function handleSyncAmanhecer() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch('/api/sync/amanhecer', { cache: 'no-store' });
      const data = await res.json();
      setSyncResult(data);
    } catch {
      setSyncResult({ error: 'Falha ao consultar amanhecer.pt.' });
    } finally {
      setSyncing(false);
    }
  }

  async function changeStatus(id: string, status: OrderStatus) {
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadOrders();
    }
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-amh-cream/40 px-4 py-16">
        <p className="text-sm font-semibold text-stone-500">A verificar acesso…</p>
      </div>
    );
  }

  if (!authenticated || resetToken) {
    if (resetToken) {
      return (
        <div className="flex min-h-[75vh] items-center justify-center bg-amh-cream/40 px-4 py-16">
          <div className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-8 text-center shadow-[0_20px_50px_-15px_rgba(0,0,0,0.08)] sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amh-red text-white shadow-sm">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-5 font-serif text-2xl font-bold text-stone-900 sm:text-3xl">
              Redefinir Senha — Loja 3206
            </h1>
            <p className="mt-2 text-sm text-stone-600">{resetInfo || 'A validar ligação…'}</p>

            {resetValid === 'valid' && (
              <form onSubmit={handleConfirmReset} className="mt-6 space-y-3 text-left">
                <div>
                  <label className="block text-xs font-bold text-stone-600">Nova senha (mínimo 16 caracteres)</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={16}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-900 focus:border-amh-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600">Confirmar nova senha</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={16}
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-900 focus:border-amh-red focus:outline-none"
                  />
                </div>
                {authError && <p role="alert" className="text-xs font-bold text-amh-red">{authError}</p>}
                <button
                  type="submit"
                  disabled={resetting}
                  className="w-full rounded-full bg-amh-red px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-amh-red-deep disabled:opacity-50"
                >
                  {resetting ? 'A guardar...' : 'Guardar nova senha'}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                window.history.replaceState(null, '', '/painel');
                setResetToken(null);
                setResetValid(null);
                setAuthError(null);
              }}
              className="mt-5 text-xs font-bold text-stone-500 underline hover:text-amh-red"
            >
              Voltar ao login
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-amh-cream/40 px-4 py-16">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-3xl border border-stone-200/80 bg-white p-8 text-center shadow-[0_20px_50px_-15px_rgba(0,0,0,0.08)] sm:p-10"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amh-red text-white shadow-sm">
            <Lock className="h-5 w-5" />
          </div>

          <h1 className="mt-5 font-serif text-2xl font-bold text-stone-900 sm:text-3xl">
            Admin Central — Casa Del Mar
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Gestão interna da Loja 3206 — encarregado e equipa.
          </p>

          {authNotice && (
            <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              {authNotice}
            </p>
          )}

          <div className="mt-6 space-y-2">
            <input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Utilizador (encarregado: deixar vazio)"
              className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3.5 text-center text-sm font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:border-amh-red focus:outline-none focus:ring-2 focus:ring-amh-red/15"
            />
            <input
              type="password"
              autoComplete="current-password"
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Senha"
              className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3.5 text-center text-sm font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:border-amh-red focus:outline-none focus:ring-2 focus:ring-amh-red/15"
            />
          </div>

          {authError && (
            <p role="alert" className="mt-3 text-xs font-bold text-amh-red">{authError}</p>
          )}

          <button
            type="submit"
            disabled={loggingIn || !pinInput.trim()}
            className="mt-4 w-full rounded-full bg-amh-red px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-amh-red-deep disabled:opacity-50"
          >
            {loggingIn ? 'A entrar...' : 'Entrar no Painel Admin'}
          </button>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowForgot((v) => !v)}
              className="text-xs font-bold text-stone-500 underline hover:text-amh-red"
            >
              Esqueci-me da palavra-passe
            </button>
          </div>

          {showForgot && (
            <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-left text-xs leading-relaxed text-stone-700">
              <p className="font-bold text-stone-900">Recuperação autónoma · Loja 3206</p>
              <p className="mt-1">
                Introduza o e-mail administrativo verificado do estabelecimento para receber um link temporário e de utilização única.
              </p>
              <div className="mt-3 space-y-2">
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="E-mail verificado da loja"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-amh-red focus:outline-none"
                />
                <button
                  type="button"
                  disabled={forgotBusy || !forgotEmail.trim()}
                  onClick={handleForgotSubmit}
                  className="w-full rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white hover:bg-amh-red disabled:opacity-50"
                >
                  {forgotBusy ? 'A enviar...' : 'Enviar link por e-mail'}
                </button>
              </div>
              {forgotMsg && <p role="status" className="mt-2 font-semibold text-emerald-800">{forgotMsg}</p>}
            </div>
          )}
        </form>
      </div>
    );
  }
  return (
    <div className="bg-amh-cream/35 py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amh-red">
              Operação Interna · Loja 3206
            </span>
            <h1 className="amh-h1 mt-1 text-amh-navy">{role === 'suporte' ? 'Ajustes técnicos' : 'Resultados & Encomendas'}</h1>
            {role && <p className="mt-1 text-xs font-bold text-amh-slate">Sessão: {staffName && staffName !== ROLE_LABEL[role] ? `${staffName} · ${ROLE_LABEL[role]}` : ROLE_LABEL[role]}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {role !== 'suporte' && <Link
              href="/rede-interna"
              className="inline-flex items-center gap-2 rounded-full bg-amh-red px-5 py-2.5 text-sm font-bold text-white hover:bg-amh-red-deep"
            >
              <MessageSquareLock className="h-4 w-4" />
              Chat Interno (Equipa)
            </Link>}
            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex items-center gap-2 rounded-full bg-amh-navy px-5 py-2.5 text-sm font-bold text-white hover:bg-amh-red"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 hover:border-amh-red hover:text-amh-red"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>

        {role === 'encarregado' && <CommandCenter />}
        {role !== 'suporte' && <NewOrdersAlert onNew={loadOrders} />}
        {(role === 'encarregado' || role === 'moderador') && <div id="sec-avisos" className="scroll-mt-4"><StaffNoticesPanel role={role} /></div>}

        {role === 'encarregado' && (
        <div className="mt-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-amh-navy">Recuperação Segura de Acesso · Loja 3206</h2>
              <p className="text-xs text-amh-slate">
                Gere um link individual, temporário (30 min) e de utilização única para enviar ao Sr. Pedro por WhatsApp.
              </p>
            </div>
            <button
              type="button"
              disabled={recoveryBusy}
              onClick={handleGenerateRecoveryLink}
              className="rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white hover:bg-amh-red disabled:opacity-50"
            >
              {recoveryBusy ? 'A gerar...' : 'Gerar link de recuperação (WhatsApp)'}
            </button>
          </div>
          {recoveryStatus && <p className="mt-2 text-xs font-semibold text-stone-700">{recoveryStatus}</p>}
          {recoveryLink && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3">
              <input
                readOnly
                value={recoveryLink.url}
                className="min-w-[220px] flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800"
              />
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(recoveryLink.url)}
                className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-amh-navy hover:bg-stone-100"
              >
                Copiar link
              </button>
              <a
                href={recoveryLink.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Encaminhar por WhatsApp ↗
              </a>
            </div>
          )}
        </div>

        )}

        {role === 'encarregado' && <BusinessDashboard name="Delmar · Encarregado" />}
        {role === 'encarregado' && <div id="sec-equipa" className="scroll-mt-4"><EquipaPanel /></div>}
        <div id="sec-promocoes" className="scroll-mt-4"><PromoPushPanel canSend={role === 'encarregado' || role === 'moderador'} /></div>
        <div id="sec-fotos" className="scroll-mt-4"><ProductPhotosPanel /></div>
        <div id="sec-qr" className="scroll-mt-4"><QrCodePanel /></div>
        {role !== 'suporte' && <CommunityAdmin />}
        {role !== 'moderador' && <RetailConnectPanel />}
        {role === 'encarregado' && <MarketplacePanel />}
        <ReferenceLibraryPanel />
        <AmanhecerImportPanel />
        <CatalogImagePanel />
        {/* Ferramentas de Catálogo & Sincronização */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-amh-navy">
              Importar Preços & Promoções (CSV / JSON / XML)
            </h2>
            <p className="mt-1 text-sm text-amh-slate">
              Carregue a tabela exportada do POS da loja ou do portal Recheio para atualizar preços,
              stock e destaques de folheto.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-amh-red px-5 py-2.5 text-xs font-bold text-white hover:bg-amh-red-deep">
                <Upload className="h-4 w-4" />
                {importing ? 'A importar...' : 'Carregar CSV / JSON / XML'}
                <input
                  type="file"
                  accept=".csv,.json,.xml,text/csv,application/json,application/xml,text/xml"
                  onChange={handleCsvUpload}
                  disabled={importing}
                  className="hidden"
                />
              </label>
              <a
                href="/api/catalog/import"
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-stone-50 px-4 py-2.5 text-xs font-bold text-amh-navy hover:bg-stone-100"
              >
                <Download className="h-3.5 w-3.5" />
                Descarregar Modelo CSV
              </a>
            </div>
            {pendingCatalog && (
              <div className="mt-4 rounded-xl border p-3 text-sm space-y-3">
                <strong>Pré-visualização — ainda não gravado</strong>
                <p>{pendingCatalog.summary.added} novos · {pendingCatalog.summary.updated} atualizados · {pendingCatalog.summary.skipped} ignorados</p>
                <ul className="max-h-48 overflow-auto text-xs">{pendingCatalog.sample.map((r,i)=><li key={i} className="border-b py-1">{String(r.sku??r.codigo??'')} · {String(r.nome??r.name??r.produto??'')} · {String(r.preco??r.price??r['preço']??'')}</li>)}</ul>
                <button type="button" disabled={importing || pendingCatalog.summary.added+pendingCatalog.summary.updated===0} onClick={confirmCatalogImport} className="rounded-full bg-amh-red px-4 py-2 text-white disabled:opacity-50">Confirmar importação</button>
                <button type="button" disabled={importing} onClick={()=>setPendingCatalog(null)} className="ml-3 underline">Cancelar</button>
              </div>
            )}
            {importMsg && (
              <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {importMsg}
              </p>
            )}
            {importErr && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-amh-red">
                {importErr}
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-amh-navy">
              Monitor de Folhetos da Rede (amanhecer.pt)
            </h2>
            <p className="mt-1 text-sm text-amh-slate">
              Verifica o bundle público da rede Amanhecer para detetar novos links de folhetos
              publicados.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleSyncAmanhecer}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-full bg-amh-navy px-5 py-2.5 text-xs font-bold text-white hover:bg-amh-red disabled:opacity-60"
              >
                <Globe className="h-4 w-4" />
                {syncing ? 'A consultar amanhecer.pt...' : 'Verificar Folhetos da Rede'}
              </button>
            </div>
            {syncResult?.error && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-amh-red">
                {syncResult.error}
              </p>
            )}
            {syncResult?.flyerLinks && (
              <div className="mt-3 rounded-xl bg-amh-cream/60 p-3 text-xs text-amh-navy">
                <p className="font-bold">
                  {syncResult.flyerLinks.length} links encontrados em amanhecer.pt:
                </p>
                <ul className="mt-1.5 space-y-1">
                  {syncResult.flyerLinks.map((link) => (
                    <li key={link} className="truncate text-amh-slate">
                      {link}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div id="sec-encomendas" className="scroll-mt-4" />
        {role === 'suporte' ? null : orders.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-10 text-center">
            <p className="font-bold text-amh-navy">Ainda não existem encomendas registadas.</p>
            <p className="mt-1 text-sm text-amh-slate">
              As reservas submetidas em /encomendar aparecem aqui automaticamente.
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {orders.map((order) => {
              const badge = STATUS_OPTIONS.find((s) => s.value === order.status);
              return (
                <article
                  key={order.id}
                  className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-lg font-extrabold text-amh-navy">{order.code}</span>
                        <span
                          className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                            badge?.color ?? 'bg-stone-100'
                          }`}
                        >
                          {badge?.label ?? order.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-amh-navy">
                        {order.customerName} · {order.customerPhone}
                      </p>
                      <p className="text-xs text-amh-slate">
                        {order.fulfillment === 'levantamento'
                          ? 'Levantamento na Loja'
                          : `Entrega Furadouro: ${order.deliveryAddress}`}{' '}
                        · {order.pickupWindow}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => changeStatus(order.id, opt.value)}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                            order.status === opt.value
                              ? 'bg-amh-red text-white'
                              : 'border border-stone-200 bg-stone-50 text-amh-slate hover:bg-stone-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ul className="mt-4 space-y-1 border-t border-stone-100 pt-3 text-sm">
                    {order.items.map((item) => (
                      <li key={item.productId} className="flex justify-between">
                        <span>
                          {item.quantity}x {item.name}
                        </span>
                        <span className="font-bold">{formatEur(item.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  {order.notes && (
                    <p className="mt-2 rounded-xl bg-amh-cream/50 px-3 py-2 text-xs text-amh-navy">
                      <strong>Nota:</strong> {order.notes}
                    </p>
                  )}
                  <div className="mt-3 text-right text-base font-extrabold text-amh-navy">
                    Total: {formatEur(order.total)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


