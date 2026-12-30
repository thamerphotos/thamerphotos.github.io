// الصور: تتصغّر على الجهاز، وتبقى فيه لين تنحفظ في المستودع الخاص
import { getPhoto, putPhoto, rid } from './store.js?v=ceaa0b19';
const mem = new Map(), urls = new Map(), MAX = 2000;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('podcast-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('p', mode), q = fn(t.objectStore('p')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const keep = async (k, buf) => { mem.set(k, buf); try { await tx('readwrite', s => s.put(buf, k)); } catch {} };
const local = async k => { if (k && !mem.has(k)) try { const b = await tx('readonly', s => s.get(k)); if (b) mem.set(k, b); } catch {} return mem.get(k); };
export async function prepare(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const z = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * z)), h = Math.max(1, Math.round(im.naturalHeight * z));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); if (!b) throw new Error('encode');
    const k = rid(); await keep(k, await b.arrayBuffer()); return { k, w, h };
  } finally { URL.revokeObjectURL(u); }
}
export async function bytes(p) {
  let b = await local(p.s) || await local(p.k);
  if (!b) { if (!p.s) throw new Error('missing'); b = (await getPhoto(p.s)).buffer; await keep(p.s, b); }
  return b;
}
export async function url(p) { const k = p.s || p.k; if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([await bytes(p)], { type: 'image/jpeg' }))); return urls.get(k); }
export async function upload(p) { if (p.s) return; const b = await bytes(p); p.s = await putPhoto(p.k, new Uint8Array(b)); await keep(p.s, b); try { await tx('readwrite', s => s.delete(p.k)); } catch {} }
