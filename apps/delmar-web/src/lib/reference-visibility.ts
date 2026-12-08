import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';

const file = path.join(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'hidden-references.json');
let queue: Promise<unknown> = Promise.resolve();

export async function readHiddenReferences(): Promise<string[]> {
  try {
    const value: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!Array.isArray(value) || !value.every(v => typeof v === 'string' && /^\d{8,14}$/.test(v))) throw Error('Lista de exclusões inválida');
    return value;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

export function setReferenceVisibility(eans: string[], hidden: boolean): Promise<number> {
  const next = queue.then(async () => {
    const current = new Set(await readHiddenReferences());
    for (const ean of eans) hidden ? current.add(ean) : current.delete(ean);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temp = file + '.tmp';
    await fs.writeFile(temp, JSON.stringify([...current], null, 2), { mode: 0o600 });
    await fs.rename(temp, file);
    return current.size;
  });
  queue = next.catch(() => undefined);
  return next;
}
