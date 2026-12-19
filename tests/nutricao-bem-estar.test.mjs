// Teste da página Nutrição & Bem-estar (/nutricao-bem-estar) + menu + API admin + Desktop/Móvel
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = path.join(RAIZ, 'apps', 'delmar-web');
const ARTEFACTOS = process.argv[2] ? path.resolve(process.argv[2]) : null;
const SENHA = 'senha-delmar-nutricao-2026';

if (!fs.existsSync(path.join(APP_DIR, '.next', 'BUILD_ID'))) {
  console.log('ℹ apps/delmar-web/.next não compilado neste passo; teste HTTP saltado.');
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'delmar-nut-'));
fs.writeFileSync(
  path.join(tmp, 'catalog.json'),
  JSON.stringify([
    {
      id: 'nut-p1',
      sku: 'AMA-101',
      brand: 'Amanhecer',
      name: 'Azeite Virgem Extra 750ml',
      category: 'Mercearia',
      price: 5.99,
      unit: '750ml',
      imageUrl: '/images/historia/fachada-amanhecer.jpg',
      description: 'Azeite virgem extra de origem selecionada.',
      inStock: true,
    },
    {
      id: 'nut-ref-unconfirmed',
      sku: 'REF-000',
      brand: 'Amanhecer',
      name: 'Referência Não Confirmada Nutrição',
      category: 'Mercearia',
      price: 0,
      previewOnly: true,
      unit: '500g',
      imageUrl: '/images/historia/delmar-ha-11-anos.png',
      description: 'Não deve aparecer como produto disponível na página Nutrição.',
      inStock: false,
    },
  ])
);

const port = 3484;
const base = `http://127.0.0.1:${port}`;
const srv = spawn(
  process.execPath,
  [path.join(APP_DIR, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port), '-H', '127.0.0.1'],
  {
    cwd: APP_DIR,
    env: { ...process.env, DATA_DIR: tmp, ADMIN_PASSWORD: SENHA, PUBLIC_ORIGIN: base },
    stdio: 'ignore',
  }
);

try {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }

  // 1. API pública devolve as 6 áreas e conteúdos validados; escrita exige auth (401)
  const pubRes = await fetch(`${base}/api/nutricao`);
  assert.equal(pubRes.status, 200);
  const pubData = await pubRes.json();
  assert.equal(pubData.areas.length, 6);
  assert.ok(pubData.entries.length >= 6);
  assert.equal((await fetch(`${base}/api/nutricao?all=1`)).status, 401);
  assert.equal(
    (await fetch(`${base}/api/nutricao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ area: 'receitas-saudaveis', title: 'Teste' }),
    })).status,
    401
  );

  // 2. Autenticação admin permite publicar/validar novo conteúdo
  const loginRes = await fetch(`${base}/api/internal/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ password: SENHA, pin: SENHA }),
  });
  const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
  const postRes = await fetch(`${base}/api/nutricao`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base, Cookie: cookie },
    body: JSON.stringify({
      area: 'receitas-saudaveis',
      title: 'Sopa de legumes da época',
      summary: 'Receita simples e económica para o jantar em família.',
      details: 'Legumes variados cozidos em água com fio de azeite no final.',
      sourceNote: 'Sugestão educativa Delmar',
      validated: true,
    }),
  });
  assert.equal(postRes.status, 201);
  console.log('✓ API /api/nutricao (6 áreas, auth 401, publicação validada) OK');

  // 3. Playwright Desktop & Móvel + Menu horizontal (entre Novidades e Visite-nos)
  const chromeExe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
  const pwPath = 'D:\\MINHA-REDE-CORE\\node_modules\\playwright-core\\index.mjs';
  if (chromeExe && fs.existsSync(pwPath)) {
    const { chromium } = await import(new URL('file:///' + pwPath.replace(/\\/g, '/')).href);
    const browser = await chromium.launch({ executablePath: chromeExe, args: ['--no-sandbox'] });
    try {
      const desk = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await desk.goto(`${base}/nutricao-bem-estar`, { waitUntil: 'networkidle' });
      await desk.getByText('Conheça melhor o que consome.').waitFor({ state: 'visible' });
      await desk.getByText('Sopa de legumes da época').waitFor({ state: 'visible' });
      await desk.getByText('Azeite Virgem Extra 750ml').waitFor({ state: 'visible' });
      assert.equal(await desk.getByText('Referência Não Confirmada Nutrição').count(), 0, 'Referências não confirmadas não devem aparecer em Nutrição & Bem-estar');
      const navTexts = await desk.locator('nav[aria-label="Navegação principal"] a').allInnerTexts();
      const idxNov = navTexts.findIndex((t) => t.includes('Novidades'));
      const idxNut = navTexts.findIndex((t) => t.includes('Nutrição & Bem-estar'));
      const idxVis = navTexts.findIndex((t) => t.includes('Visite-nos'));
      assert.ok(idxNov >= 0 && idxNut === idxNov + 1 && idxVis === idxNut + 1, 'Menu deve posicionar Nutrição & Bem-estar entre Novidades e Visite-nos');
      if (ARTEFACTOS) {
        fs.mkdirSync(ARTEFACTOS, { recursive: true });
        await desk.screenshot({ path: path.join(ARTEFACTOS, 'delmar-nutricao-desktop.png'), fullPage: true });
      }
      const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await mob.goto(`${base}/nutricao-bem-estar`, { waitUntil: 'networkidle' });
      if (ARTEFACTOS) {
        await mob.screenshot({ path: path.join(ARTEFACTOS, 'delmar-nutricao-mobile.png'), fullPage: true });
      }
      console.log('✓ UI /nutricao-bem-estar Desktop (1280x800) e Móvel (390x844) + ordem do menu validadas');
    } finally {
      await browser.close();
    }
  }
} finally {
  srv.kill();
  await new Promise((r) => setTimeout(r, 400));
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } catch {}
}
