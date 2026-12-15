import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/** Avisos do encarregado à equipa: para uma moderadora ou para todas, com confirmação de leitura. */
export interface StaffNotice {
  id: string;
  to: string; // 'todos' ou id da moderadora
  toName: string;
  text: string;
  urgent: boolean;
  from: string;
  createdAt: string;
  readBy: Array<{ id: string; name: string; at: string }>;
}

const file = () => path.join(path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data')), 'staff-notices.json');

function readAll(): StaffNotice[] {
  try {
    const v = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeAll(list: StaffNotice[]) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 });
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list.slice(0, 500)), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file());
}

export function noticesFor(viewer: { role: string; id: string }): StaffNotice[] {
  const all = readAll();
  return viewer.role === 'encarregado' ? all : all.filter((n) => n.to === 'todos' || n.to === viewer.id);
}

export function createNotice(input: { to: string; toName: string; text: string; urgent: boolean; from: string }): StaffNotice {
  const text = input.text.trim();
  if (text.length < 2 || text.length > 500) throw new Error('O aviso deve ter entre 2 e 500 caracteres.');
  const n: StaffNotice = { id: randomUUID(), to: input.to, toName: input.toName, text, urgent: input.urgent, from: input.from, createdAt: new Date().toISOString(), readBy: [] };
  const all = readAll();
  all.unshift(n);
  writeAll(all);
  return n;
}

export function markRead(noticeId: string, reader: { id: string; name: string }): boolean {
  const all = readAll();
  const n = all.find((x) => x.id === noticeId);
  if (!n || (n.to !== 'todos' && n.to !== reader.id)) return false;
  if (!n.readBy.some((r) => r.id === reader.id)) n.readBy.push({ id: reader.id, name: reader.name, at: new Date().toISOString() });
  writeAll(all);
  return true;
}
