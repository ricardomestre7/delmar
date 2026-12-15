import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/** Fotografias da loja, guardadas no volume persistente (/app/data/media). */
export const mediaDir = () => path.join(path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data')), 'media');
export const MEDIA_NAME = /^[a-f0-9-]{36}\.(png|jpg|webp)$/;
export const MAX_PHOTO = 4 * 1024 * 1024;

export function detectImage(bytes: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length > 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export async function saveImage(bytes: Buffer): Promise<string> {
  const ext = detectImage(bytes);
  if (!ext) throw new Error('Envie uma fotografia PNG, JPEG ou WebP.');
  await fs.mkdir(mediaDir(), { recursive: true, mode: 0o700 });
  const name = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(mediaDir(), name), bytes, { flag: 'wx', mode: 0o600 });
  return `/media/${name}`;
}

export async function removeImage(url: string | undefined) {
  const name = url?.startsWith('/media/') ? url.slice(7) : '';
  if (MEDIA_NAME.test(name)) await fs.unlink(path.join(mediaDir(), name)).catch(() => undefined);
}
