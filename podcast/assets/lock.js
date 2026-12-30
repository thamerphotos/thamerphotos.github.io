// شاشة الدخول المشتركة. تنتهي لما يكون السجل مفتوح وجاهز.
import { connect, locked, lockNow, openPin, session, setup, why } from './store.js?v=ceaa0b19';
const STEPS = `<ol>
<li>وأنت داخل بحساب <b>thamerphotos</b>، افتح <a href="https://github.com/new?name=podcast-data&visibility=private" target="_blank" rel="noopener">صفحة مستودع جديد</a>. تأكد إن الاسم <bdi>podcast-data</bdi> واختر <b>Private</b>، ثم <b>Create repository</b>.</li>
<li>افتح <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">رموز الوصول</a>، اضغط رمز <b>thamer</b> ثم <b>Edit</b>.</li>
<li>في <b>Repository access</b> أضف <bdi>podcast-data</bdi> جنب مستودع الموقع، ثم <b>Update</b>. الرمز نفسه ما يتغيّر.</li>
</ol>`;
// الرقم السري مع كل دخول: أي فتح جاي من برا صفحات البودكاست يقفل، وكذلك الرجوع بعد ١٠ دقايق
const inside = () => { const t = performance.getEntriesByType('navigation')[0]?.type; try { return t === 'reload' || t === 'back_forward' || document.referrer.startsWith(location.origin + '/podcast'); } catch { return false; } };
let away = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 6e5) { lockNow(); location.reload(); } });
export async function unlock() {
  if (!inside()) lockNow();
  const main = document.querySelector('main'), box = document.createElement('section'); box.className = 'lock';
  const show = html => { main.hidden = true; if (!box.isConnected) main.before(box); box.innerHTML = `<div class="lock-logo"><img src="/podcast/assets/logo.png" width="545" height="364" alt="ثامر الحربي"></div>${html}`; box.querySelector('input')?.focus(); };
  const submit = (html, fn) => new Promise(done => { show(html); const f = box.querySelector('form'), m = box.querySelector('[role=alert]'), b = f.querySelector('button'); f.onsubmit = async e => { e.preventDefault(); b.disabled = true; m.textContent = 'لحظة…'; try { const t = await fn(f); if (t) m.textContent = t; else return done(); } catch (x) { if (x.code === 'norepo' || x.code === 'public') return done(x); m.textContent = why(x); } b.disabled = false; }; box.querySelector('[data-alt]')?.addEventListener('click', () => done('alt')); });
  let alt = false, fails = 0, note = '';
  for (;;) {
    if (session()) {
      try { await connect(); box.remove(); main.hidden = false; return; }
      catch (e) {
        if (e.code === 'norepo' || e.code === 'public') { await submit(`<h1>باقي مكان الحفظ</h1><p class="soft">${e.code === 'public' ? why(e) : 'سجلاتك تنحفظ في مستودع خاص ما يشوفه غيرك. تسويه مرة وحدة.'}</p>${STEPS}<form class="g"><button class="b">سويتها، افتح السجل</button><p role="alert"></p></form>`, async () => { try { await connect(); } catch (x) { return x.code === 'norepo' ? 'ما وصلنا للمستودع إلى الآن. تأكد من الخطوة ٣.' : why(x); } }); continue; }
        if (e.status !== 401) { await submit(`<h1>ما فتح السجل</h1><p>${why(e)}</p><form class="g"><button class="b">جرّب مرة ثانية</button><p role="alert"></p></form>`, async () => { await connect(); }); continue; }
        alt = true; note = why(e).split('.')[0] + '.';
      }
    }
    if (locked() && !alt) {
      const r = await submit(`<h1>اكتب رقمك السري</h1><p class="soft">نفس رقم لوحة الأدمن.</p><form class="g"><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required aria-label="الرقم السري"><button class="b">ادخل</button><p role="alert"></p></form><button class="link" data-alt>نسيت الرقم، أو عندي رمز جديد</button>`, async f => {
        if (fails >= 3) await new Promise(r => setTimeout(r, Math.min(30, (fails - 2) * 5) * 1000));
        if (await openPin(f.pin.value.trim())) return; fails++; f.pin.value = ''; return 'الرقم السري غير صحيح.'; });
      if (r === 'alt') alt = true;
    } else {
      const r = await submit(`<h1>أول دخول من هذا الجهاز</h1><p class="soft">${note || 'الصق رمز GitHub مرة وحدة، وبعدها تدخل برقمك السري فقط.'}</p><form class="g"><label>رمز الوصول<input name="token" type="password" autocomplete="off" dir="ltr" placeholder="github_pat_…" required></label><label>اختر رقم سري<input name="pin" type="password" inputmode="numeric" minlength="4" autocomplete="new-password" required></label><button class="b">ادخل</button><p role="alert"></p></form>${locked() ? '<button class="link" data-alt>رجوع للرقم السري</button>' : ''}<details><summary>أول مرة تستخدم السجل؟</summary>${STEPS}</details>`, f => setup(f.token.value.trim(), f.pin.value.trim()));
      alt = false; if (r === 'alt') note = '';
    }
  }
}
