import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

async function encryptionKey(env, directory, create = false) {
 const configured = env.MERCADO_PAGO_ENCRYPTION_KEY;
 if (configured && /^[a-f\d]{64}$/i.test(configured)) return Buffer.from(configured, 'hex');
 if (configured || env.NODE_ENV === 'production' || env.VERCEL) return null;

 const path = join(directory, 'mercado-pago.key');
 if (create) {
  try { await writeFile(path, randomBytes(32), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
 }
 try {
  const key = await readFile(path);
  return key.length === 32 ? key : null;
 } catch (error) {
  if (error.code === 'ENOENT') return null;
  throw error;
 }
}

export async function sealToken(token, env, directory) {
 const key = await encryptionKey(env, directory, true);
 if (!key) return null;
 const iv = randomBytes(12);
 const cipher = createCipheriv('aes-256-gcm', key, iv);
 const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
 return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

export async function openToken(value, env, directory) {
 const key = await encryptionKey(env, directory);
 if (!key) return null;
 const bytes = Buffer.from(value, 'base64');
 try {
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
 } catch { return null; }
}

export function getCheckout(db) {
 return db.prepare('SELECT credential, mode FROM mercado_pago WHERE id=1').get();
}

export async function mercadoPago(path, token, body) {
 return fetch('https://api.mercadopago.com' + path, {
  method: body ? 'POST' : 'GET',
  headers: {
   Authorization: 'Bearer ' + token,
   ...(body ? { 'Content-Type': 'application/json' } : {})
  },
  ...(body ? { body: JSON.stringify(body) } : {}),
  redirect: 'error',
  signal: AbortSignal.timeout(10000)
 });
}
