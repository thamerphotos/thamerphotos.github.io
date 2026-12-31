// خيارات كل خانة. آخرها دايم «أخرى»، واللي ينكتب فيها يطلع خيار في الجلسات الجاية
const w = (...a) => a, n = x => String(+x.toFixed(2)), range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => n(a + i * s));
const pc = range(10, 100, 10).map(x => x + '%').reverse(), kelvin = w('5600K', '3200K', '4000K', '4500K', '5000K', '5200K', '6000K', '6500K');
const far = range(.5, 5, .25), high = range(.8, 2.6, .1), two = [1, 1.5, 2].flatMap(a => [1, 1.5, 2].map(b => `${a} و${b}`));
const CAM = {
  nm: w('Nikon Z5 II', 'Nikon Z6 II'), ls: w('24-70 f/4', '70-200 f/2.8', '24-70 f/2.8', '35 f/1.8', '50 f/1.8', '85 f/1.8'),
  zm: w('24mm', '35mm', '50mm', '70mm', '85mm', '90mm', '105mm', '135mm', '200mm'), rs: w('4K 30p', '4K 25p', '4K 24p', '4K 50p', '4K 60p', 'Full HD 30p', 'Full HD 60p', 'Full HD 120p'),
  fm: w('H.265 8-bit MOV', 'H.265 10-bit MOV', 'H.264 8-bit MP4', 'MOV'), sh: w('1/50', '1/60', '1/100', '1/120', '1/125'), ap: w('f/1.8', 'f/2', 'f/2.8', 'f/3.5', 'f/4', 'f/5.6', 'f/8'),
  i: w('100', '200', '400', '640', '800', '1000', '1250', '1600', '2000', '3200', '6400'), wm: w('Choose color temperature', 'Preset manual', 'Auto'), wb: kelvin,
  pc: w('Standard', 'Neutral', 'Flat', 'Portrait', 'Vivid', 'Auto', 'N-Log'), af: w('AF-F + كشف الأشخاص', 'AF-C + كشف الأشخاص', 'AF-S', 'MF يدوي'), mb: w('64GB', '128GB', '256GB', '512GB'),
};
const ROOM = {
  ml: pc, mk: kelvin, tb: w('5%', '10%', '15%', '20%', '30%', '50%', '100%'), tc: w('H30 S80', 'أبيض', 'برتقالي', 'أحمر', 'أزرق', 'بنفسجي'), mic: range(1, 20, 1), rx: w('ضوء واحد', 'ضوءين', '3 أضواء'),
  m1: far, m2: ['يمين', 'يسار'].flatMap(s => range(.5, 3, .5).map(x => s + ' ' + x)), m3: far, m4: high, m5: two, m6: high, m7: two, m8: high, m9: two,
};
const LAMP = { n: w('Godox ML60Bi', 'تيوب RGB', 'سوفت بوكس', 'ضوء الشباك'), p: pc, c: kelvin, l: w('يمين الكرسي', 'يسار الكرسي', 'قدام الكرسي', 'ورا الكرسي', 'فوق الكرسي', 'على الخلفية') };
export const TIMES = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360];
// الكاميرتان تتشاركان الخيارات: عدسة كتبتها لوحدة تطلع للثانية
const base = k => /^m\d$/.test(k) ? null : k.match(/^([a-z]+)[56]$/)?.[1];
export function choices(kind, k, rows, card) {
  const b = kind === 'v' && base(k), own = kind === 'x' ? LAMP[k] : kind === 'f' ? [] : Array.isArray(card) ? card : (b ? CAM[b] : ROOM[k]) || [];
  const used = rows.flatMap(r => kind === 'x' ? (r.x || []).map(x => x[k]) : kind === 'f' ? [r[k]] : b ? [r.v?.[k], r.v?.[b + 5], r.v?.[b + 6]] : [r.v?.[k]]);
  if (Array.isArray(card)) used.splice(0, used.length, ...rows.map(r => r.v?.[k]));
  const out = [...own], seen = new Set(own.map(x => x.toLowerCase())); let more = 0;
  for (const u of used) { const t = String(u || '').trim(), l = t.toLowerCase(); if (t && !seen.has(l) && more < 15) { seen.add(l); out.push(t); more++; } }
  return out;
}
