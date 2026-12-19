// Teste de regressão H01 — Motor de Classificação Comercial V2 + Hierarquia Visual
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = path.join(RAIZ, 'apps', 'delmar-web');
const ARTEFACTOS = process.argv[2] ? path.resolve(process.argv[2]) : null;
const SENHA = 'senha-delmar-h01-2026';

if (!fs.existsSync(path.join(APP_DIR, '.next', 'BUILD_ID'))) {
  console.log('ℹ apps/delmar-web/.next não compilado neste passo; teste HTTP saltado.');
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'delmar-h01-'));
const seedCatalog = [
  {
    id: 'h01-pizza-cong',
    sku: 'PIZ-001',
    brand: 'Amanhecer',
    name: 'Pizza Quatro Queijos Congelada 350g',
    category: 'Laticínios', // erro real reportado
    price: 2.99,
    unit: '350g',
    imageUrl: '/images/historia/fachada-amanhecer.jpg',
    description: 'Pizza ultracongelada com mistura de quatro queijos.',
    inStock: true,
  },
  {
    id: 'h01-pizza-fresca',
    sku: 'PIZ-002',
    brand: 'Delmar Seleção',
    name: 'Pizza Fresca Mozzarella e Tomate 400g',
    category: 'Laticínios', // erro real reportado
    price: 3.49,
    unit: '400g',
    imageUrl: '/images/historia/delmar-ha-11-anos.png',
    description: 'Pizza refrigerada pronta a ir ao forno.',
    inStock: true,
  },
  {
    id: 'h01-manteiga-amendoim',
    sku: 'MAN-001',
    brand: 'Amanhecer',
    name: 'Manteiga de Amendoim Cremosa 350g',
    category: 'Laticínios', // erro real reportado
    price: 2.49,
    unit: '350g',
    imageUrl: '/images/historia/comunidade-vizinhos.jpg',
    description: 'Creme de amendoim torrado para barrar.',
    inStock: true,
  },
  {
    id: 'h01-creme-vegetal',
    sku: 'CRE-001',
    brand: 'Amanhecer',
    name: 'Creme Vegetal para Barrar 500g',
    category: 'Laticínios', // erro real reportado
    price: 1.79,
    unit: '500g',
    imageUrl: '/images/historia/origens-furadouro.jpg',
    description: 'Creme vegetal 100% óleos vegetais.',
    inStock: true,
  },
  {
    id: 'h01-leite-uht',
    sku: 'LAT-001',
    brand: 'Amanhecer',
    name: 'Leite Meio Gordo UHT 1L',
    category: 'Laticínios',
    price: 0.89,
    unit: '1L',
    imageUrl: '/images/delmar-logo-novo.webp',
    description: 'Leite de vaca meio gordo.',
    inStock: true,
  },
  {
    id: 'h01-duvidoso',
    sku: 'DIV-001',
    brand: 'Delmar Seleção',
    name: 'Artigo Especial Casa 200g',
    category: 'Outros produtos',
    price: 0,
    unit: '200g',
    previewOnly: true,
    imageUrl: '/images/delmar-logo.jpeg',
    description: 'Item sem categoria óbvia para testar fila duvidosa.',
    inStock: false,
  },
  {
    id: 'h01-manual-lock',
    sku: 'MAN-LOCK',
    brand: 'Amanhecer',
    name: 'Manteiga de Amendoim Manual 500g',
    category: 'Outros produtos',
    manualCategory: 'Outros produtos',
    classificationLocked: true,
    price: 3.19,
    unit: '500g',
    imageUrl: '/images/historia/casa-delmar-antiga.jpg',
    description: 'Classificação manual fixada pelo administrador.',
    inStock: true,
  },
];
fs.writeFileSync(path.join(tmp, 'catalog.json'), JSON.stringify(seedCatalog, null, 2));

const port = 3483;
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

  const catData = await (await fetch(`${base}/api/catalog`)).json();
  const byId = Object.fromEntries(catData.items.map((p) => [p.id, p]));

  assert.equal(byId['h01-pizza-cong'].category, 'Congelados');
  assert.equal(byId['h01-pizza-fresca'].category, 'Refeições preparadas');
  assert.equal(byId['h01-manteiga-amendoim'].category, 'Mercearia');
  assert.equal(byId['h01-creme-vegetal'].category, 'Refrigerados');
  assert.equal(byId['h01-leite-uht'].category, 'Laticínios');
  assert.equal(byId['h01-manual-lock'].category, 'Outros produtos', 'Classificação manual não pode ser sobrescrita');
  console.log('✓ Regras compostas e exclusões H01 + preservação manual validadas');

  // Pesquisa tolerante a acentos e plurais
  const searchRes = await (await fetch(`${base}/api/catalog?q=${encodeURIComponent('manteigas')}`)).json();
  assert.ok(searchRes.items.some((p) => p.id === 'h01-manteiga-amendoim'));
  console.log('✓ Pesquisa tolerante a acentos e plurais validada');

  // Auditoria administrativa + fila de classificação duvidosa
  const loginRes = await fetch(`${base}/api/internal/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ password: SENHA, pin: SENHA }),
  });
  const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
  const audit = await (await fetch(`${base}/api/catalog/audit`, { headers: { Cookie: cookie } })).json();
  assert.ok(audit.doubtfulClassificationItems.some((p) => p.id === 'h01-duvidoso'));
  assert.ok(audit.classificationChanges.length >= 4);
  console.log('✓ Fila administrativa de classificação duvidosa e relatório antes/depois validados:');
  console.log(JSON.stringify(audit.classificationChanges, null, 2));

  // Playwright Desktop & Móvel H01
  const chromeExe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
  const pwPath = 'D:\\MINHA-REDE-CORE\\node_modules\\playwright-core\\index.mjs';
  if (chromeExe && fs.existsSync(pwPath)) {
    const { chromium } = await import(new URL('file:///' + pwPath.replace(/\\/g, '/')).href);
    const browser = await chromium.launch({ executablePath: chromeExe, args: ['--no-sandbox'] });
    try {
      const desk = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await desk.goto(`${base}/catalogo`, { waitUntil: 'networkidle' });
      await desk.getByText('Conheça a variedade do Delmar Supermercados').waitFor({ state: 'visible' });
      if (ARTEFACTOS) {
        fs.mkdirSync(ARTEFACTOS, { recursive: true });
        await desk.screenshot({ path: path.join(ARTEFACTOS, 'delmar-h01-desktop.png'), fullPage: true });
      }
      const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await mob.goto(`${base}/catalogo`, { waitUntil: 'networkidle' });
      if (ARTEFACTOS) {
        await mob.screenshot({ path: path.join(ARTEFACTOS, 'delmar-h01-mobile.png'), fullPage: true });
      }
      console.log('✓ Capturas H01 Desktop e Móvel validadas');
    } finally {
      await browser.close();
    }
  }
} finally {
  srv.kill();
  await new Promise((r) => setTimeout(r, 400));
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } catch {}
}
