// الحفظ في مستودع GitHub خاص. كل حفظ ملف جديد، ولا يوجد هنا أي أمر يحذف أو يكتب فوق ملف.
export const OWNER = 'thamerphotos', REPO = 'podcast-data';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`, SESSION = 'podcast-session', LOCK = 'ta-admin-lock';
export class ApiError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
export const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');

/* ───── الدخول: نفس الرقم السري ونفس صيغة القفل في لوحة الأدمن ───── */
const b64 = u => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
const parse = s => { try { return JSON.parse(s); } catch { return null; } };
export const session = () => { try { const c = parse(sessionStorage.getItem(SESSION)); return c?.token ? c : null; } catch { return null; } };
export const locked = () => { try { return parse(localStorage.getItem(LOCK)); } catch { return null; } };
export const lockNow = () => { sessionStorage.removeItem(SESSION); repo = null; };
const setSession = c => { sessionStorage.setItem(SESSION, JSON.stringify(c)); repo = null; };
async function pinKey(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function openPin(pin) {
  const L = locked(); let pt;
  try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(L.iv) }, await pinKey(pin, unb64(L.salt)), unb64(L.ct)); } catch { return false; }
  setSession({ owner: L.owner, repo: L.repo, branch: L.branch, token: new TextDecoder().decode(pt) }); return true;
}
export async function setup(token, pin) {
  setSession({ owner: OWNER, repo: `${OWNER}.github.io`, branch: 'main', token });
  let later = null;
  try { await connect(); } catch (e) { if (e.code !== 'norepo' && e.code !== 'public') { lockNow(); throw e; } later = e; } // الرمز سليم وباقي المستودع
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), c = session();
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await pinKey(pin, salt), new TextEncoder().encode(token));
  localStorage.setItem(LOCK, JSON.stringify({ owner: c.owner, repo: c.repo, branch: c.branch, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
  if (later) throw later;
}

/* ───── GitHub ───── */
async function gh(path, body) {
  const c = session(); if (!c) throw new ApiError(401, 'login');
  const r = await fetch(API + path, {
    method: body ? 'PUT' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(25000),
    headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (r.status === 401) { lockNow(); throw new ApiError(401, 'token'); }
  if (!r.ok) throw new ApiError(r.status, r.headers.get('x-ratelimit-remaining') === '0' ? 'limit' : 'github');
  return r.json();
}
let repo = null;
export async function connect() {
  if (repo) return repo;
  let r; try { r = await gh(''); } catch (e) { throw e.status === 404 || e.status === 403 && e.code !== 'limit' ? new ApiError(e.status, 'norepo') : e; }
  if (r.private !== true) throw new ApiError(403, 'public'); // ما نكتب سجل خاص في مستودع عام أبدًا
  return repo = r;
}
// sessions/<id>/<وقت>-<رقم الطلب>.json
const PATH = /^(sessions|scripts)\/([a-z0-9]{1,40})\/(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z-[a-z0-9]{4,40})\.json$/i;
const toStamp = ms => new Date(ms).toISOString().replace(/[:.]/g, '-');
const fromStamp = v => Date.parse(v.slice(0, 24).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/, 'T$1:$2:$3.$4Z'));
const verOf = p => PATH.exec(p)[3];
const known = new Map(), blobs = new Map(); // اللي كتبناه الآن يظهر حتى لو القائمة تأخرت في GitHub
const PHOTO = /^photos\/([a-z0-9]{8,40})\.jpg$/;
async function files(prefix, re = PATH) {
  const { default_branch } = await connect(); let t = { tree: [] };
  try { t = await gh(`/git/trees/${encodeURIComponent(default_branch)}?recursive=1&t=${Date.now()}`); }
  catch (e) { if (e.status !== 409 && e.status !== 404) throw e; } // مستودع جديد فاضي
  if (t.truncated) throw new ApiError(500, 'truncated');
  const m = new Map(t.tree.filter(x => x.type === 'blob' && re.test(x.path)).map(x => [x.path, x.sha]));
  for (const [p, sha] of known) if (re.test(p)) m.set(p, sha);
  return new Map([...m].filter(([p]) => p.startsWith(prefix)).sort(([a], [b]) => a < b ? -1 : 1));
}
async function read(sha) {
  if (!blobs.has(sha)) blobs.set(sha, JSON.parse(new TextDecoder().decode(unb64((await gh('/git/blobs/' + sha)).content))));
  return structuredClone(blobs.get(sha));
}
async function pool(items, fn, n = 8) { const out = []; for (let i = 0; i < items.length; i += n) out.push(...await Promise.all(items.slice(i, i + n).map(fn))); return out; }
async function create(path, value) { blobs.set(await createBytes(path, new TextEncoder().encode(JSON.stringify(value, null, 1))), value); }
async function createBytes(path, bytes) {
  const { default_branch } = await connect();
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`), all = new Uint8Array(head.length + bytes.length); all.set(head); all.set(bytes, head.length);
  const want = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', all)), b => b.toString(16).padStart(2, '0')).join('');
  for (let i = 0; ; i++) {
    try {
      // بدون sha: لو الملف موجود يرفض GitHub الطلب، فما ينكتب فوق شي
      const r = await gh('/contents/' + path, { message: 'حفظ ' + path.split('/').slice(0, 2).join('/'), content: b64(bytes), branch: default_branch });
      if (r.content?.sha !== want) throw new ApiError(500, 'verify'); // نتأكد إن اللي وصل GitHub مطابق حرفيًا
      known.set(path, want); return want;
    } catch (e) {
      if (e.status === 422 && (await files('', { test: p => p === path })).get(path) === want) { known.set(path, want); return want; } // وصل من قبل وضاع رده
      if (e.status !== 409 || i >= 4) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1) + Math.random() * 300)); }
  }
}

/* ───── الصور ───── */
export const putPhoto = (k, bytes) => createBytes(`photos/${k}.jpg`, bytes);
export const getPhoto = async sha => unb64((await gh('/git/blobs/' + sha)).content);

/* ───── السجلات ───── */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x), str = (x, max) => typeof x === 'string' && x.length <= max;
function clean(kind, d) {
  if (!isObj(d)) return null;
  if (kind === 'scripts') return str(d.title, 200) && str(d.text, 200000) && d.text.trim() ? { title: d.title, text: d.text } : null;
  if (!isObj(d.v) || !isObj(d.o) || !Number.isFinite(d.ts) || Number.isNaN(new Date(d.ts).getTime())) return null;
  const out = { v: {}, o: {}, ts: d.ts };
  for (const [k, max] of [['day', 5], ['loc', 300], ['ep', 300], ['st', 20], ['du', 4], ['note', 20000]]) { if (d[k] == null) continue; if (!str(d[k], max)) return null; out[k] = d[k]; }
  for (const [k, v] of Object.entries(d.v)) { if (!/^[a-z0-9]{1,8}$/.test(k) || !str(v, 1000)) return null; out.v[k] = v; }
  for (const [k, v] of Object.entries(d.o)) { if (!/^\d{1,2}$/.test(k) || typeof v !== 'boolean') return null; out.o[k] = v; }
  if (d.x?.length) { // إضاءات ثانية: الاسم، القوة، اللون، المكان
    if (!Array.isArray(d.x) || d.x.length > 50) return null; out.x = [];
    for (const x of d.x) { const y = {}; for (const k of ['n', 'p', 'c', 'l']) { if (x?.[k] == null || x[k] === '') continue; if (!str(x[k], 300)) return null; y[k] = x[k]; } if (Object.keys(y).length) out.x.push(y); }
    if (!out.x.length) delete out.x;
  }
  if (d.p?.length) {
    if (!Array.isArray(d.p) || d.p.length > 100) return null; out.p = [];
    for (const x of d.p) { if (!/^[a-z0-9]{8,40}$/.test(x?.k) || !/^[0-9a-f]{40}$/.test(x.s) || !(x.w > 0 && x.w < 9999) || !(x.h > 0 && x.h < 9999)) return null; out.p.push({ k: x.k, s: x.s, w: x.w, h: x.h }); }
  }
  return out;
}
export async function list(kind) {
  const by = new Map();
  for (const [p, sha] of await files(kind + '/')) { const id = p.split('/')[1]; (by.get(id) || by.set(id, []).get(id)).push([p, sha]); }
  return pool([...by], async ([id, fs]) => { const [p, sha] = fs.at(-1), r = await read(sha), data = clean(kind, r.data); if (!data) throw new ApiError(500, 'unreadable'); return { ...data, id, version: verOf(p), versions: fs.length, archived: !!r.archived }; });
}
export async function write({ kind = 'sessions', id, rid: req, base = null, action = 'save', data, force = false }) {
  const fs = [...await files(`${kind}/${id}/`)], last = fs.at(-1);
  if (fs.some(([p]) => p.endsWith(`-${req}.json`))) return; // نفس الطلب وصل من قبل وضاع رده
  if (last && !force && base !== verOf(last[0])) throw new ApiError(409, 'conflict');
  let d; if (action === 'save') d = clean(kind, data); else { if (!last) throw new ApiError(404, 'missing'); d = (await read(last[1])).data; }
  if (!d) throw new ApiError(400, 'bad-data');
  const path = `${kind}/${id}/${toStamp(Math.max(Date.now(), last ? fromStamp(verOf(last[0])) + 1 : 0))}-${req}.json`;
  if (!PATH.test(path)) throw new ApiError(400, 'bad-data');
  await create(path, { archived: action === 'archive', data: d });
}
export async function backup(progress) {
  const versions = await pool([...await files('')], async ([p, sha]) => ({ key: p, value: await read(sha) })), pics = [...await files('photos/', PHOTO)];
  // الصور تنضاف قطعة قطعة عشان الملف الكبير ما يعلّق الجوال
  const parts = [JSON.stringify({ format: 'podcast-backup-1', exportedAt: new Date().toISOString(), versions }).slice(0, -1), ',"photos":['];
  for (const [i, [key, sha]] of pics.entries()) { progress?.(i + 1, pics.length); parts.push(new Blob([(i ? ',' : '') + JSON.stringify({ key, data: b64(await getPhoto(sha)) })])); }
  parts.push(']}');
  return { blob: new Blob(parts, { type: 'application/json' }), sessions: new Set(versions.filter(v => v.key.startsWith('sessions/')).map(v => v.key.split('/')[1])).size, photos: pics.length };
}
export async function restore(j, progress) {
  if (j?.format !== 'podcast-backup-1' || !Array.isArray(j.versions) || j.photos && !Array.isArray(j.photos)) throw new ApiError(400, 'bad-file');
  const items = j.versions.map(x => {
    let key = String(x?.key); if (!key.endsWith('.json')) key = key.replace(/:/g, '-').replace(/\.(\d{3}Z)/, '-$1') + '.json'; // صيغة النسخة الأولى
    const m = PATH.exec(key), data = m && clean(m[1], x.value?.data);
    if (!data || !(fromStamp(m[3]) < Date.now() + 864e5)) throw new ApiError(400, 'bad-file');
    return [key, { archived: !!x.value.archived, data }];
  });
  const pics = (j.photos || []).map(x => { let d; try { d = unb64(x.data); } catch {} if (!PHOTO.test(x?.key) || !d || d[0] !== 255 || d[1] !== 216) throw new ApiError(400, 'bad-file'); return [x.key, d]; });
  const have = await files('', { test: p => PATH.test(p) || PHOTO.test(p) }); let added = 0;
  for (const [k, d] of pics) if (!have.has(k)) { await createBytes(k, d); progress?.(++added); }
  for (const [k, v] of items) if (!have.has(k)) { await create(k, v); have.set(k, 1); progress?.(++added); }
  return { added, existed: items.length + pics.length - added };
}
export const why = e => ({ login: 'السجل مقفول. حدّث الصفحة وادخل كلمة المرور.', token: 'رمز GitHub انتهى أو تغيّر. حدّث الصفحة وادخل من جديد.', norepo: 'ما قدرنا نوصل للمستودع الخاص podcast-data.', public: 'مستودع podcast-data عام. خله خاص (Private) عشان ما تنكشف سجلاتك.', limit: 'وصلت حد GitHub المؤقت. جرّب بعد ساعة.', verify: 'اللي وصل GitHub ما طابق اللي كتبته. احفظ مرة ثانية.' }[e.code] || (e.status === 403 ? 'الرمز ما عنده صلاحية حفظ. خل Contents على Read and write.' : e.status ? 'GitHub ما قدر يكمّل. جرّب بعد شوي.' : 'ما وصلنا لـGitHub. تأكد من الإنترنت.'));
