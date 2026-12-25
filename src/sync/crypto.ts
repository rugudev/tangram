import { schnorr } from '@noble/curves/secp256k1.js';

type Bytes = Uint8Array<ArrayBuffer>;

export interface RelayEvent {
  readonly id: string;
  readonly pubkey: string;
  readonly created_at: number;
  readonly kind: number;
  readonly tags: readonly (readonly string[])[];
  readonly content: string;
  readonly sig: string;
}

export interface SyncKeys {
  /** Public address under which paired devices find each other's posts. */
  readonly address: string;
  readonly signing: Bytes;
  readonly sealing: CryptoKey;
}

export interface Pairing {
  readonly secret: string;
  readonly relays: readonly string[];
}

const utf8 = (text: string) => new TextEncoder().encode(text) as Bytes;
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

export function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Bytes {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}

export const createSecret = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

export async function deriveKeys(secret: string): Promise<SyncKeys> {
  const base = await crypto.subtle.importKey('raw', fromBase64Url(secret), 'HKDF', false, ['deriveBits']);
  const derive = async (info: string) => new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: utf8('tangram-sync-v1'), info: utf8(info) }, base, 256,
  ));
  const signing = await derive('sign');
  return {
    signing,
    address: hex(schnorr.getPublicKey(signing)),
    sealing: await crypto.subtle.importKey('raw', await derive('seal'), 'AES-GCM', false, ['encrypt', 'decrypt']),
  };
}

async function pipe(bytes: Bytes, through: CompressionStream | DecompressionStream): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
}

/** Compresses and encrypts. `label` is authenticated, so a relay cannot pass one post off as another. */
export async function seal(keys: SyncKeys, label: string, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = await pipe(utf8(JSON.stringify(value)), new CompressionStream('gzip'));
  const body = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8(label) }, keys.sealing, packed,
  ));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return toBase64Url(out);
}

/** Throws unless the content was sealed by a paired device. */
export async function unseal(keys: SyncKeys, label: string, content: string): Promise<unknown> {
  const bytes = fromBase64Url(content);
  const packed = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: utf8(label) }, keys.sealing, bytes.subarray(12),
  ));
  return JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream('gzip'))));
}

export async function signEvent(
  keys: SyncKeys, kind: number, created_at: number, tags: string[][], content: string,
): Promise<RelayEvent> {
  const body = utf8(JSON.stringify([0, keys.address, created_at, kind, tags, content]));
  const id = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return { id: hex(id), pubkey: keys.address, created_at, kind, tags, content, sig: hex(schnorr.sign(id, keys.signing)) };
}

const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** The secret sits after #, which browsers never send to the web server. */
export function pairingLink({ secret, relays }: Pairing, base: string): string {
  return `${base.split('#')[0]}#pair=${secret}.${relays.map(r => r.replace('wss://', '')).join(',')}`;
}

export function parsePairing(text: string): Pairing | null {
  const match = /#pair=([A-Za-z0-9_-]{43})\.([a-z0-9.,-]+)$/.exec(text.trim());
  const hosts = match?.[2]!.split(',');
  if (!match || !hosts || hosts.length > 6 || !hosts.every(host => HOST.test(host))) return null;
  return { secret: match[1]!, relays: hosts.map(host => 'wss://' + host) };
}
