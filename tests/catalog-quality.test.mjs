// Teste completo de Qualidade Premium do Catálogo Delmar Supermercados
// Uso: node tests/catalog-quality.test.mjs [pasta-artefactos]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = path.join(RAIZ, 'apps', 'delmar-web');
const ARTEFACTOS = process.argv[2] ? path.resolve(process.argv[2]) : null;
const SENHA = 'senha-delmar-auditoria-2026';

if (!fs.existsSync(path.join(APP_DIR, '.next', 'BUILD_ID'))) {
  console.log('ℹ apps/delmar-web/.next não compilado neste passo; teste HTTP saltado.');
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'delmar-cat-quality-'));
const seedCatalog = [
  {
    id: 'p-leite-cond',
    sku: 'AMA-101',
    ean: '5601234567890',
    brand: 'Amanhecer',
    name: 'Leite Condensado Tradicional Amanhecer 397g',
    category: 'Marca Própria Amanhecer',
    price: 1.49,
    unit: '397g',
    isOwnBrand: true,
    imageUrl: '/images/historia/fachada-amanhecer.jpg',
    description: 'Leite condensado tradicional ideal para sobremesas e pastelaria.',
    inStock: true,
  },
  {
    id: 'p-detergente-misclass',
    sku: 'AMA-202',
    ean: '5601234567891',
    brand: 'Amanhecer',
    name: 'Detergente Loiça Concentrado Amanhecer 750ml',
    category: 'Mercearia & Bebidas', // classificação inadequada propositada para testar correção
    price: 1.25,
    unit: '750ml',
    isOwnBrand: true,
    imageUrl: '/images/historia/delmar-ha-11-anos.png',
    description: 'Detergente líquido para loiça.',
    inStock: true,
  },
  {
    id: 'p-arroz-500g',
    sku: 'AMA-301',
    brand: 'Amanhecer',
    name: 'Arroz Agulha Amanhecer 500g',
    category: 'Mercearia',
    price: 0.89,
    unit: '500g',
    isOwnBrand: true,
    imageUrl: '/images/delmar-logo-novo.webp',
    description: 'Arroz agulha selecionado.',
    inStock: true,
  },
  {
    id: 'p-arroz-1kg',
    sku: 'AMA-302',
    brand: 'Amanhecer',
    name: 'Arroz Agulha Amanhecer 1kg',
    category: 'Mercearia',
    price: 1.59,
    unit: '1kg',
    isOwnBrand: true,
    imageUrl: '/images/delmar-logo.jpeg',
    description: 'Embalagem familiar de 1kg.',
    inStock: true,
  },
  {
    id: 'p-sem-imagem',
    sku: 'PAD-900',
    name: 'Broa Sem Foto Teste',
    category: 'Padaria e pastelaria',
    price: 1.95,
    unit: '500g',
    description: 'Deve ficar oculto na loja pública e visível no painel.',
    inStock: true,
  },
  {
    id: 'p-sem-preco',
    sku: 'REF-999',
    ean: '5609999999999',
    brand: 'Amanhecer',
    name: 'Cereais Recheados Chocolate Amanhecer 500g',
    category: 'Mercearia',
    price: 0,
    unit: '500g',
    isOwnBrand: true,
    previewOnly: true,
    imageUrl: '/images/historia/comunidade-vizinhos.jpg',
    description: 'Artigo em catálogo com preço ainda por confirmar.',
    inStock: false,
  },
  {
    id: 'p-dup-contradict',
    sku: 'AMA-101-B',
    ean: '5601234567890',
    brand: 'Amanhecer',
    name: 'Leite Condensado Tradicional Amanhecer 397g',
    category: 'Mercearia',
    price: 1.79, // preço contraditório — não fundir automaticamente
    unit: '397g',
    imageUrl: '/images/historia/origens-furadouro.jpg',
    description: 'Registo duplicado com preço diferente para revisão.',
    inStock: true,
  },
];
fs.writeFileSync(path.join(tmp, 'catalog.json'), JSON.stringify(seedCatalog, null, 2));

const port = 3482;
const base = `http://127.0.0.1:${port}`;
const srv = spawn(
  process.execPath,
  [path.join(APP_DIR, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port), '-H', '127.0.0.1'],
  {
    cwd: APP_DIR,
    env: {
      ...process.env,
      DATA_DIR: tmp,
      ADMIN_PASSWORD: SENHA,
      PUBLIC_ORIGIN: base,
    },
    stdio: 'ignore',
  }
);

try {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }

  // 1. Catálogo público oculta sem imagem, reclassifica detergente e preserva variantes
  const catRes = await fetch(`${base}/api/catalog`);
  assert.equal(catRes.status, 200);
  const catData = await catRes.json();
  assert.equal(catData.items.some((p) => p.id === 'p-sem-imagem'), false, 'Produto sem imagem não pode aparecer na API pública');
  const det = catData.items.find((p) => p.id === 'p-detergente-misclass');
  assert.equal(det?.category, 'Limpeza do lar', 'Detergente deve ser reclassificado para Limpeza do lar');
  assert.equal(det?.brand, 'Amanhecer');
  assert.ok(catData.items.some((p) => p.id === 'p-arroz-500g') && catData.items.some((p) => p.id === 'p-arroz-1kg'), 'Variantes de tamanho devem ser preservadas');
  console.log('✓ Limpeza pública, reclassificação de detergentes e preservação de variantes validadas');

  // 2. Auditoria administrativa protegida por sessão (401 sem login)
  assert.equal((await fetch(`${base}/api/catalog/audit`)).status, 401);
  const loginRes = await fetch(`${base}/api/internal/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ password: SENHA, pin: SENHA }),
  });
  assert.equal(loginRes.status, 200);
  const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

  const auditData = await (await fetch(`${base}/api/catalog/audit`, { headers: { Cookie: cookie } })).json();
  assert.equal(auditData.summary.withoutImage, 1);
  assert.equal(auditData.withoutImageItems[0].id, 'p-sem-imagem');
  assert.ok(auditData.duplicateGroups.length >= 1, 'Deve detetar grupo de duplicidade por EAN');
  assert.equal(auditData.duplicateGroups[0].hasContradiction, true, 'Preços contraditórios devem ser sinalizados sem fusão automática');
  console.log('✓ Auditoria administrativa (Produtos sem imagem + Duplicidades para revisão) validada');

  // 3. Completar produto sem imagem no painel e republicar sem eliminar
  const patchRes = await fetch(`${base}/api/catalog/audit`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: base, Cookie: cookie },
    body: JSON.stringify({ id: 'p-sem-imagem', imageUrl: '/images/historia/casa-delmar-antiga.jpg' }),
  });
  assert.equal(patchRes.status, 200);
  const catAfter = await (await fetch(`${base}/api/catalog`)).json();
  assert.equal(catAfter.items.some((p) => p.id === 'p-sem-imagem'), true, 'Produto completado deve voltar ao catálogo público');
  console.log('✓ Conclusão e republicação de produto sem imagem validadas');

  // 4. Playwright Desktop (1280x800) & Móvel (390x844) + Preço a confirmar
  const chromeExe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
  const pwPath = 'D:\\MINHA-REDE-CORE\\node_modules\\playwright-core\\index.mjs';
  if (chromeExe && fs.existsSync(pwPath)) {
    const { chromium } = await import(new URL('file:///' + pwPath.replace(/\\/g, '/')).href);
    const browser = await chromium.launch({ executablePath: chromeExe, args: ['--no-sandbox'] });
    try {
      const desk = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await desk.goto(`${base}/catalogo`, { waitUntil: 'networkidle' });
      await desk.getByText('Conheça a variedade do Delmar Supermercados').waitFor({ state: 'visible' });
      await desk.getByText('Preço a confirmar').first().waitFor({ state: 'visible' });
      await desk.getByRole('button', { name: 'Ver produto' }).first().waitFor({ state: 'visible' });
      if (ARTEFACTOS) {
        fs.mkdirSync(ARTEFACTOS, { recursive: true });
        await desk.screenshot({ path: path.join(ARTEFACTOS, 'delmar-catalogo-desktop.png'), fullPage: true });
      }

      const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await mob.goto(`${base}/catalogo`, { waitUntil: 'networkidle' });
      await mob.getByText('Conheça a variedade do Delmar Supermercados').waitFor({ state: 'visible' });
      if (ARTEFACTOS) {
        await mob.screenshot({ path: path.join(ARTEFACTOS, 'delmar-catalogo-mobile.png'), fullPage: true });
      }
      console.log('✓ UI /catalogo Desktop (1280x800) e Móvel (390x844) + Preço a confirmar validados');
    } finally {
      await browser.close();
    }
  }
} finally {
  srv.kill();
  await new Promise((r) => setTimeout(r, 400));
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } catch {}
}
