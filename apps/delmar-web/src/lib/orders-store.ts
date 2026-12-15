import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { getCatalogProducts } from './catalog-store';

export type OrderStatus = 'pendente' | 'em_preparacao' | 'pronto' | 'entregue';
export type FulfillmentMode = 'levantamento' | 'entrega_furadouro';

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface StoreOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  fulfillment: FulfillmentMode;
  pickupWindow: string;
  deliveryAddress?: string;
  notes?: string;
  items: OrderLineItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

const DATA_FILE = path.join(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'orders.json');

// Serialize mutations within the single application process.
let pendingWrite: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = pendingWrite.then(task);
  pendingWrite = result.catch(() => undefined);
  return result;
}

async function readOrdersFromDisk(): Promise<StoreOrder[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
    if (!Array.isArray(parsed)) throw new Error('Invalid order storage');
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    console.error('Order storage read failed');
    throw new Error('Armazenamento de encomendas indisponível.');
  }
}

async function writeOrdersToDisk(orders: StoreOrder[]): Promise<void> {
  const temporary = DATA_FILE + '.tmp';
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const handle = await fs.open(temporary, 'w', 0o600);
    try {
      await handle.writeFile(JSON.stringify(orders, null, 2), 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await fs.rename(temporary, DATA_FILE);
  } catch {
    console.error('Order storage write failed');
    throw new Error('Não foi possível guardar a encomenda. Tente novamente.');
  }
}

export async function listOrders(): Promise<StoreOrder[]> {
  const orders = await readOrdersFromDisk();
  return [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function findOrderByCode(code: string): Promise<StoreOrder | null> {
  const normalized = code.trim().toUpperCase();
  const orders = await readOrdersFromDisk();
  return orders.find((o) => o.code.toUpperCase() === normalized) ?? null;
}

export interface CreateOrderPayload {
  customerName: string;
  customerPhone: string;
  fulfillment: FulfillmentMode;
  pickupWindow: string;
  deliveryAddress?: string;
  notes?: string;
  items: OrderItemInput[];
  consent?: boolean;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O, 1/I

function newOrderCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = randomBytes(8);
    let s = '';
    for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
    const code = `DM-${s}`;
    if (!existing.has(code)) return code;
  }
  throw new Error('Não foi possível gerar o código da encomenda. Tente novamente.');
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim() : '').slice(0, max + 1);

export async function createOrder(payload: CreateOrderPayload): Promise<StoreOrder> {
  if (!payload || typeof payload !== 'object') throw new Error('Pedido inválido.');
  const customerName = text(payload.customerName, 100);
  const customerPhone = text(payload.customerPhone, 20);
  const deliveryAddress = text(payload.deliveryAddress, 300);
  const notes = text(payload.notes, 1000);
  const pickupWindow = text(payload.pickupWindow, 100);
  if (customerName.length < 2 || customerName.length > 100) {
    throw new Error('Indique o seu nome (2 a 100 caracteres).');
  }
  if (!/^[+\d\s()-]{9,20}$/.test(customerPhone)) {
    throw new Error('Indique um número de telefone válido.');
  }
  if (payload.fulfillment !== 'levantamento' && payload.fulfillment !== 'entrega_furadouro') {
    throw new Error('Escolha levantamento na loja ou entrega.');
  }
  if (payload.fulfillment === 'entrega_furadouro' && !deliveryAddress) {
    throw new Error('Indique a morada no Furadouro para entrega.');
  }
  if (deliveryAddress.length > 300) throw new Error('A morada é demasiado longa (máximo 300 caracteres).');
  if (notes.length > 1000) throw new Error('A nota é demasiado longa (máximo 1000 caracteres).');
  if (pickupWindow.length > 100) throw new Error('Horário de levantamento inválido.');
  if (payload.consent !== true) {
    throw new Error('Confirme que leu a Política de Privacidade para enviar a encomenda.');
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error('Adicione pelo menos um produto à encomenda.');
  }
  if (payload.items.length > 100) throw new Error('Máximo de 100 produtos diferentes por encomenda.');

  const catalog = await getCatalogProducts();
  const lineItems: OrderLineItem[] = [];
  for (const reqItem of payload.items) {
    const product = catalog.find((p) => p.id === reqItem?.productId);
    if (!product) {
      throw new Error('Um dos produtos já não está disponível. Atualize o carrinho.');
    }
    if (!product.inStock || !(product.price > 0)) {
      throw new Error(`«${product.name}» está esgotado ou sem preço confirmado.`);
    }
    const qty = Math.max(1, Math.min(50, Math.floor(Number(reqItem.quantity) || 0)));
    const lineTotal = Number((product.price * qty).toFixed(2));
    lineItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      unitPrice: product.price,
      quantity: qty,
      lineTotal,
    });
  }

  const total = Number(lineItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  const now = new Date().toISOString();

  return serialize(async () => {
    const orders = await readOrdersFromDisk();
    const code = newOrderCode(new Set(orders.map((o) => o.code.toUpperCase())));
    const order: StoreOrder = {
      id: randomUUID(),
      code,
      customerName,
      customerPhone,
      fulfillment: payload.fulfillment,
      pickupWindow: pickupWindow || 'Hoje — Próxima hora disponível',
      deliveryAddress: payload.fulfillment === 'entrega_furadouro' ? deliveryAddress : undefined,
      notes: notes || undefined,
      items: lineItems,
      total,
      status: 'pendente',
      createdAt: now,
      updatedAt: now,
    };
    orders.unshift(order);
    await writeOrdersToDisk(orders);
    return order;
  });
}

export async function updateOrderStatus(idOrCode: string, status: OrderStatus): Promise<StoreOrder | null> {
  const validStatuses: OrderStatus[] = ['pendente', 'em_preparacao', 'pronto', 'entregue'];
  if (!validStatuses.includes(status)) {
    throw new Error('Estado de encomenda inválido.');
  }
  return serialize(async () => {
  const orders = await readOrdersFromDisk();
  const idx = orders.findIndex(
    (o) => o.id === idOrCode || o.code.toUpperCase() === idOrCode.trim().toUpperCase(),
  );
  if (idx === -1) return null;

  orders[idx] = {
    ...orders[idx],
    status,
    updatedAt: new Date().toISOString(),
  };
  await writeOrdersToDisk(orders);
  return orders[idx];
  });
}


