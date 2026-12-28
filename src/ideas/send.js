// Sending one of Jasper's ideas to Dad and Claude, with no account and no sign-in.
// The idea is locked (encrypted) here with the public lock in key.js, so only the key on Dad's Mac can read it,
// then posted to our own little relay (a tiny server on Dad's Vercel account, shared with Countless; its code is the
// relay/ folder of the countless project), which passes it on, unopened, to a free message service (ntfy.sh).
// Why not straight to ntfy.sh: since December 2026 it refuses anything posted from a web page (403 "blocked"), but
// still takes posts from a server. The relay only takes locked messages, from our own pages, for our own channels.
// Twice an hour a GitHub job copies new locked ideas from ntfy.sh into the project's idea-inbox branch, so none are
// lost; tools/read-ideas.mjs unlocks them on Dad's Mac.
// How the lock works: a fresh random key (AES-GCM) locks the words; the public lock (RSA-OAEP) locks that key.
import { IDEA_LOCK, IDEA_TOPIC, IDEA_RELAY } from './key.js';

const b64 = buf => { let s = ''; for (const x of new Uint8Array(buf)) s += String.fromCharCode(x); return btoa(s); };
async function lock(text) {
  const subtle = crypto.subtle;
  const pub = await subtle.importKey('jwk', IDEA_LOCK, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(text));
  const k = await subtle.encrypt({ name: 'RSA-OAEP' }, pub, await subtle.exportKey('raw', aes));
  return JSON.stringify({ v: 1, k: b64(k), iv: b64(iv), c: b64(c) });
}
// Resolves false if the relay didn't take it; otherwise ntfy.sh's id for it, which the relay hands back unchanged (a
// meaningless code, used to check later that the GitHub job really copied it into the inbox), or true if there was none.
async function sendIdea(idea) {
  const body = await lock(JSON.stringify(idea));
  const res = await fetch(IDEA_RELAY + '?to=' + encodeURIComponent(IDEA_TOPIC) + '&title=' + encodeURIComponent('Jasper sent a Skyrender idea'), { method: 'POST', body });
  if (!res.ok) return false;
  try { const j = await res.json(); return typeof j.id === 'string' && /^[A-Za-z0-9_-]{4,40}$/.test(j.id) ? j.id : true; } catch { return true; }
}

export { lock, sendIdea };
