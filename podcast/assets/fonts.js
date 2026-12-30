// خط ثمانية: ينقرأ من جهاز المستخدم أول:
// مثبّت على الجهاز، أو ملف يختاره مرة وحدة وينحفظ في IndexedDB على نفس الجهاز.
const FAMILY = 'Thmanyah Site', W = { regular: '400', bold: '700' };
const LOCAL = { regular: 'local("thmanyahsans-Regular"),local("thmanyah sans Regular"),local("thmanyah sans")', bold: 'local("thmanyahsans-Bold"),local("thmanyah sans Bold")' };
// خطوط موقع ثامر الموجودة من قبل، لما ما يكون الخط على الجهاز
const SITE = { regular: 'url(/assets/fonts/thmanyahsans-Medium.woff2)', bold: 'url(/assets/fonts/thmanyahsans-Bold.woff2)' };
const db = () => new Promise((ok, no) => { const r = indexedDB.open('site-fonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const add = async (k, src) => { const f = new FontFace(FAMILY, src, { weight: W[k] }); await f.load(); document.fonts.add(f); };
async function load(k) {
  try { const buf = await tx('readonly', s => s.get(k)); if (buf) { await add(k, buf); return true; } } catch {}
  try { await add(k, LOCAL[k]); return true; } catch {}
  try { await add(k, SITE[k]); return true; } catch { return false; }
}
export const fontReady = Promise.all([load('regular'), load('bold')]).then(([regular, bold]) => ({ regular, bold }));
export async function pickFonts(files) {
  const got = { regular: false, bold: false };
  for (const f of files) {
    const k = /sans.*regular/i.test(f.name) ? 'regular' : /sans.*bold/i.test(f.name) ? 'bold' : null;
    if (!k) continue;
    const buf = await f.arrayBuffer(); await add(k, buf); await tx('readwrite', s => s.put(buf, k)); got[k] = true;
  }
  return got;
}
