// ترتيب CARD وOUT والمفاتيح ثابت: السجلات القديمة تعتمد عليه
const cam=(n,o)=>[['nm'+n,'اسم الكاميرا',o.nm],['ls'+n,'العدسة',o.ls],['zm'+n,'الزوم','',o.z],['rs'+n,'الدقة والإطارات','4K 30p'],['fm'+n,'صيغة الفيديو',o.fm],['sh'+n,'الغالق','1/60'],['ap'+n,'الفتحة',o.ap],['i'+n,'ISO',o.iso],['wm'+n,'نوع White Balance',['Choose color temperature','Preset manual']],['wb'+n,'قيمة White Balance','5600K'],['pc'+n,'Picture Control','Standard'],['af'+n,'التركيز','AF-F + كشف الأشخاص'],['mt'+n,'نوع الذاكرة',o.mt],['ms'+n,'فتحة الذاكرة',o.ms],['mb'+n,'اسم الذاكرة وسعتها','','مثل: '+o.c+'، 128GB'],['us'+n,'محفوظة على',['U1','U2','U3','ما انحفظت']]];
export const CARD=[
['الكاميرا الأساسية: Z5 II',cam(5,{nm:'Nikon Z5 II',ls:'24-70 f/4',z:'مثل 70mm',fm:'H.265 8-bit MOV',ap:'f/4',iso:'800',mt:['SD UHS-II','SD UHS-I'],ms:['فتحة 1','فتحة 2'],c:'A1'}),1],
['الكاميرا الثانية: Z6 II',cam(6,{nm:'Nikon Z6 II',ls:'70-200 f/2.8',z:'مثل 90mm',fm:'MOV',ap:'f/2.8',iso:'400',mt:['CFexpress Type B','XQD','SD UHS-II','SD UHS-I'],ms:['فتحة CFexpress / XQD','فتحة SD'],c:'B1'}),1],
['الإضاءة والصوت',[['ml','قوة ML60Bi','','المخطط 100%'],['mk','لون ML60Bi','','المخطط 5600K'],['tb','قوة التيوب','','المخطط 10–15%'],['tc','لون التيوب','','المخطط H30 S80'],['mic','حساسية المايك في Z5 II','','مثل 1'],['rx','مستوى مستقبل LARK','','مثل: ضوءين']]],
['قياسات المكان بالمتر',[['m1','الكرسي عن جدار الخلفية','','مثل 3.25'],['m2','الكرسي عن الجدار الجانبي','','واكتب أي جدار'],['m3','Z5 II عن الكرسي','','مثل 3'],['m4','ارتفاع Z5 II','','مثل 1.2'],['m5','Z6 II لقدّام ويسار','','مثل 1.5 و1.5'],['m6','ارتفاع Z6 II','','مثل 1.2'],['m7','ML60Bi لقدّام ويمين','','مثل 1 و1'],['m8','ارتفاع ML60Bi','','مثل 2.1'],['m9','التيوب لورا ويسار','','مثل 1 و1.25']]]];
export const OUT=['إعدادات الكاميرتين مكتوبة','إعدادات الإضاءة مكتوبة','صور مرجعية لمواقع المعدات','قياسات المسافات والارتفاعات','لقطة معتمدة من Z5 II، شفتها على الماك','لقطة معتمدة من Z6 II، شفتها على الماك','عينة صوت نظيفة، سمعتها بالسماعة','الكاميرتان والصوت متزامنة في DaVinci','نسختان من الملفات: الماك وقرص ثاني'];
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dt=(d,o)=>new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn',o).format(d),full=d=>dt(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'، '+dt(d,{hour:'numeric',minute:'2-digit'});
export const REQ=new Set([...[5,6].flatMap(n=>['ls','zm','rs','sh','ap','i','wb','mb'].map(k=>k+n)),'ml','mk','mic',...Array.from({length:9},(_,i)=>'m'+(i+1))]);
export const LIGHT=[['n','الاسم'],['p','القوة'],['c','اللون'],['l','المكان']];
export const lamp=(x,i)=>[x.n||'إضاءة '+(i+1),[x.p,x.c,x.l].filter(Boolean).join(' · ')];
// مدة التصوير من الدقايق إلى كلام: ساعتين و30 دقيقة
const cnt=(n,a,b,c)=>n===1?a:n===2?b:n+' '+(n%100>2&&n%100<11?c:a);
export const dur=m=>{m=+m||0;const h=Math.floor(m/60),r=m%60;return [h&&cnt(h,'ساعة','ساعتين','ساعات'),r&&cnt(r,'دقيقة','دقيقتين','دقايق')].filter(Boolean).join(' و')};
// عنوان الجلسة: اسم الحلقة لو انكتب، وإلا رقم اليوم
export const title=r=>r.ep?.trim()||`اليوم ${r.day||'-'}`;
export const text=r=>[`جلسة تصوير: اليوم ${r.day}`,`التاريخ: ${full(new Date(r.ts))}`,`المكان: ${r.loc||'ما انكتب'}`,`الحلقة: ${r.ep||'ما انكتب'}`,...(r.st?[`بداية الجلسة: ${r.st}`]:[]),...(r.du?[`مدة التصوير: ${dur(r.du)}`]:[]),'','المخرجات:',...OUT.map((t,i)=>(r.o?.[i]?'✓ ':'✗ ')+t),...CARD.flatMap(([t,f])=>{const a=f.filter(([k])=>r.v?.[k]);return['',t,...(a.length?a.map(([k,l])=>`- ${l}: ${r.v[k]}`):['- ما انكتب شيء'])]}),...(r.x?.length?['','إضاءات ثانية',...r.x.map((x,i)=>{const [n,t]=lamp(x,i);return `- ${n}${t?': '+t:''}`})]:[]),...(r.note?['','ملاحظات:',r.note]:[])].join('\n');
export { full, dt };

// ملخص الجلسة: المسجل فعلًا فقط
export function brief(r){
  const v=r.v||{},j=(...k)=>k.map(x=>typeof x==='string'?v[x]:x[0]+' '+v[x[1]]).filter((x,i)=>v[typeof k[i]==='string'?k[i]:k[i][1]]).join(' · ');
  return [['المكان',r.loc],['مدة التصوير',dur(r.du)],['Z5 II',j('ls5',['زوم','zm5'],'rs5','sh5','ap5',['ISO','i5'],'wb5')],['Z6 II',j('ls6',['زوم','zm6'],'rs6','sh6','ap6',['ISO','i6'],'wb6')],['الإضاءة',j(['ML60Bi','ml'],'mk',['التيوب','tb'],'tc')],...(r.x||[]).map((x,i)=>{const [n,t]=lamp(x,i);return [n,t||'مستخدمة']}),['الصوت',j(['حساسية المايك','mic'],['مستقبل LARK','rx'])],['ناقص',OUT.filter((_,i)=>!r.o?.[i]).length===OUT.length?'':OUT.filter((_,i)=>!r.o?.[i]).join('، ')],['ملاحظات',r.note]].filter(x=>x[1]);
}
