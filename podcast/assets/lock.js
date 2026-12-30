// شاشة الدخول المشتركة. تنتهي لما يكون السجل مفتوح وجاهز.
import { connect, locked, lockNow, openPin, session, setup, why } from './store.js?v=008c09e6';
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
        if (e.code === 'norepo' || e.code === 'public') { await submit(`<h1>ما وصلنا لمكان الحفظ</h1><p class="soft">${e.code === 'public' ? why(e) : 'تأكد إن رمز GitHub مسموح له يوصل لمستودع podcast-data.'}</p><form class="g"><button class="b">جرّب مرة ثانية</button><p role="alert"></p></form>`, async () => { try { await connect(); } catch (x) { return x.code === 'norepo' ? 'ما وصلنا للمستودع إلى الآن.' : why(x); } }); continue; }
        if (e.status !== 401) { await submit(`<h1>ما فتح السجل</h1><p>${why(e)}</p><form class="g"><button class="b">جرّب مرة ثانية</button><p role="alert"></p></form>`, async () => { await connect(); }); continue; }
        alt = true; note = why(e).split('.')[0] + '.';
      }
    }
    if (locked() && !alt) {
      const r = await submit(`<h1>ادخل كلمة المرور</h1><form class="g"><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required aria-label="كلمة المرور"><button class="b">دخول</button><p role="alert"></p></form><button class="link" data-alt>نسيت الرقم</button>`, async f => {
        if (fails >= 3) await new Promise(r => setTimeout(r, Math.min(30, (fails - 2) * 5) * 1000));
        if (await openPin(f.pin.value.trim())) return; fails++; f.pin.value = ''; return 'كلمة المرور غير صحيحة.'; });
      if (r === 'alt') alt = true;
    } else {
      const r = await submit(`<h1>أول دخول من هذا الجهاز</h1><p class="soft">${note || 'الصق رمز GitHub مرة وحدة، وبعدها تدخل بكلمة المرور فقط.'}</p><form class="g"><label>رمز الوصول<input name="token" type="password" autocomplete="off" dir="ltr" placeholder="github_pat_…" required></label><label>اختر كلمة مرور (أرقام)<input name="pin" type="password" inputmode="numeric" minlength="4" autocomplete="new-password" required></label><button class="b">دخول</button><p role="alert"></p></form>${locked() ? '<button class="link" data-alt>رجوع لكلمة المرور</button>' : ''}`, f => setup(f.token.value.trim(), f.pin.value.trim()));
      alt = false; if (r === 'alt') note = '';
    }
  }
}
