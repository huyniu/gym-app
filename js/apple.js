// Steps, and what the iPhone's Health app can hand over: the file from "export all health data" (read here, on the phone, nothing is sent),
// or a few lines of text that a Shortcut copied. A web app cannot read the Health app by itself.
// Hand-made records always win: an import only fills days that are still empty.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const stepsOf = k => S.steps?.[k] || 0;
const stepGoal = () => S.settings.stepGoal || 8000;
const AH_DAYS = 365, AH_T = { StepCount: 'st', RestingHeartRate: 'hr', BloodPressureSystolic: 'bs', BloodPressureDiastolic: 'bd', BodyMass: 'w', SleepAnalysis: 'sl' };
const ahTime = s => new Date(s.replace(/^(\S+) (\S+) ([+-]\d\d)(\d\d)$/, '$1T$2$3:$4')).getTime();
const ahHm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

/* ---------- the zip: only what is needed to stream one file out of it ---------- */
async function ahOpen(file) { // → [stream of the XML's bytes, how far the reading is 0..1]
  let seen = 0, blob = file, packed = false; const at = async (a, n) => new DataView(await file.slice(a, a + n).arrayBuffer());
  if ((await at(0, 4)).getUint32(0) === 0x504b0304) {
    const a = Math.max(0, file.size - 65557), t = await at(a, 65557); let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('zip'); const c = await at(t.getUint32(e + 16, true), t.getUint32(e + 12, true)), F = 0xffffffff; let p = 0, best = null;
    while (p + 46 <= c.byteLength && c.getUint32(p, true) === 0x02014b50) {
      const n = c.getUint16(p + 28, true), x = c.getUint16(p + 30, true), name = new TextDecoder().decode(new Uint8Array(c.buffer, p + 46, n)), v = { m: c.getUint16(p + 10, true), size: c.getUint32(p + 24, true), len: c.getUint32(p + 20, true), off: c.getUint32(p + 42, true) };
      for (let q = p + 46 + n, end = q + x; q + 4 <= end; q += 4 + c.getUint16(q + 2, true)) if (c.getUint16(q, true) === 1) { let z = q + 4; for (const f of ['size', 'len', 'off']) if (v[f] === F) { v[f] = Number(c.getBigUint64(z, true)); z += 8; } } // files over 4 GB
      if (/\.xml$/i.test(name) && !/cda/i.test(name) && v.size > (best?.size || 0)) best = v; p += 46 + n + x + c.getUint16(p + 32, true);
    }
    if (!best) throw Error('zip'); const h = await at(best.off, 30), s = best.off + 30 + h.getUint16(26, true) + h.getUint16(28, true); blob = file.slice(s, s + best.len); packed = best.m === 8;
  }
  const count = new TransformStream({ transform(c, o) { seen += c.byteLength; o.enqueue(c); } }), s = blob.stream().pipeThrough(count);
  return [packed ? s.pipeThrough(new DecompressionStream('deflate-raw')) : s, () => blob.size ? seen / blob.size : 1];
}
const AH_RE = /<Record type="HK(?:Quantity|Category)TypeIdentifier(StepCount|RestingHeartRate|BloodPressureSystolic|BloodPressureDiastolic|BodyMass|SleepAnalysis)"((?:[^">]|"[^"]*")*)>/g;
function ahTake(d, text, from) { // adds the records in a piece of XML to d
  for (const m of text.matchAll(AH_RE)) {
    d.any = true; const g = n => (m[2].match(new RegExp(` ${n}="([^"]*)"`)) || [])[1] || '', a = g('startDate'), k = a.slice(0, 10), q = AH_T[m[1]]; if (k < from) continue; const v = +g('value');
    if (q === 'st') { if (v > 0) { const s = d.st[k] = d.st[k] || {}, n = g('sourceName'); s[n] = (s[n] || 0) + v; } }
    else if (q === 'sl') { const w = g('value'), b = ahTime(g('endDate')), t = ahTime(a); if (b > t && !/Awake/.test(w)) (d.sl[/Asleep/.test(w) ? 'a' : 'b'][g('sourceName')] ??= []).push([t, b]); }
    else if (q === 'w') d.w[ahTime(a)] = /lb/.test(g('unit')) ? v * .45359237 : v; else d[q][ahTime(a)] = v;
  }
}
const ahNew = () => ({ st: {}, hr: {}, bs: {}, bd: {}, w: {}, sl: { a: {}, b: {} } });
async function ahRead(file, tell = () => {}, stop = () => false) {
  const d = ahNew(), from = addDays(dayKey(), -AH_DAYS), [s, far] = await ahOpen(file), r = s.getReader(), td = new TextDecoder(); let rest = '', i = 0;
  for (;;) {
    const { done, value } = await r.read(); if (stop()) { r.cancel().catch(() => {}); return null; }
    rest += done ? td.decode() : td.decode(value, { stream: true }); if (done) { ahTake(d, rest, from); break; }
    const cut = rest.lastIndexOf('<'); if (cut > 0) { ahTake(d, rest.slice(0, cut), from); rest = rest.slice(cut); } if (++i % 60 === 0) { tell(far()); await new Promise(f => setTimeout(f)); }
  }
  if (!d.any) throw Error('empty'); return ahSum(d);
}
// {day woken up: {bed, wake, more}} from one kind of record. Awake for under 30 minutes is not worth a break;
// up to 90 minutes is the same night, and so is going back to bed before 11 in the morning within 3 hours
function ahNights(src) {
  const out = {};
  for (const l of Object.values(src)) {
    const n = [], len = q => q.reduce((t, [a, b]) => t + b - a, 0) / 6e4;
    for (const [a, b] of l.sort((x, y) => x[0] - y[0])) {
      const q = n[n.length - 1], p = q?.[q.length - 1], gap = p ? (a - p[1]) / 6e4 : 1e9, h = new Date(a).getHours();
      if (gap < 30) p[1] = Math.max(p[1], b); else if (gap < 90 || gap <= 180 && h >= 4 && h < 11 && len(q) >= 180) q.push([a, b]); else n.push([[a, b]]);
    }
    for (const q of n) {
      while (q.length > 5) { let x = 1; for (let y = 2; y < q.length; y++) if (q[y][0] - q[y - 1][1] < q[x][0] - q[x - 1][1]) x = y; q[x - 1][1] = q[x][1]; q.splice(x, 1); } // the app keeps five stretches: close the shortest breaks
      const m = len(q), end = q[q.length - 1][1], k = dayKey(end), e = { m, bed: ahHm(q[0][0]), wake: ahHm(q[0][1]), ...(q.length > 1 ? { more: q.slice(1).map(([a, b]) => ({ s: ahHm(a), e: ahHm(b) })) } : {}) };
      if (m >= 180 && end - q[0][0] < 864e5 && !sleepBad(e) && m > (out[k]?.m || 0)) out[k] = e;
    }
  }
  return out;
}
function ahSum(d) { // the phone and the watch count the same steps, so a day is the larger of the two, not the sum
  const steps = {}, body = {}, V = []; for (const [k, s] of Object.entries(d.st)) steps[k] = Math.round(Math.max(...Object.values(s)));
  for (const [t, v] of Object.entries(d.w)) { const k = dayKey(+t); if (v >= 30 && v <= 250 && !(body[k]?.t > +t)) body[k] = { t: +t, w: Math.round(v * 100) / 100 }; }
  for (const [t, v] of Object.entries(d.hr)) if (v >= 25 && v <= 230) V.push({ id: 'ah-hr-' + t, k: 'hr', t: +t, v: Math.round(v) });
  for (const [t, v] of Object.entries(d.bs)) if (d.bd[t] > 0 && v > d.bd[t]) V.push({ id: 'ah-bp-' + t, k: 'bp', t: +t, v: Math.round(v), d: Math.round(d.bd[t]) });
  return { steps, body, vitals: V, sleep: { ...ahNights(d.sl.b), ...ahNights(d.sl.a) } };
}
function ahFresh(x) { // what is not in the app yet
  const pick = (o, f) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k <= dayKey() && f(k, v))), ids = new Set((S.vitals || []).map(v => v.id)), wd = new Set((S.body || []).filter(b => b.w).map(b => dayKey(b.t)));
  return { steps: pick(x.steps, (k, v) => v > stepsOf(k)), sleep: pick(x.sleep, k => !S.sleep?.[k]), body: pick(x.body, k => !wd.has(k)), vitals: x.vitals.filter(v => !ids.has(v.id) && v.t <= Date.now()) };
}
function ahSave(x) {
  const keys = ['steps', 'sleep', 'body', 'vitals'], was = JSON.stringify(Object.fromEntries(keys.map(k => [k, S[k]]))), pw = S.profile?.weight;
  if (Object.keys(x.steps).length) S.steps = { ...S.steps, ...x.steps }; for (const [k, e] of Object.entries(x.sleep)) (S.sleep = S.sleep || {})[k] = { bed: e.bed, wake: e.wake, ...(e.more ? { more: e.more } : {}) };
  if (x.vitals.length) S.vitals = [...(S.vitals || []), ...x.vitals].sort((a, b) => a.t - b.t);
  for (const [k, e] of Object.entries(x.body)) { S.body = S.body || []; const b = S.body.find(y => dayKey(y.t) === k); if (b) b.w = e.w; else S.body.push({ id: uid(), t: e.t, w: e.w }); }
  const last = bodyLog().filter(b => b.w).pop(); if (S.profile && last && Object.keys(x.body).includes(dayKey(last.t))) S.profile.weight = last.w;
  save(); render(); return () => { const o = JSON.parse(was); for (const k of keys) if (k in o) S[k] = o[k]; else delete S[k]; if (S.profile) S.profile.weight = pw; save(); render(); };
}

/* ---------- a few lines of text ---------- */
function sleepText(s) { // "ngu 23:10 06:40", "ngu 23h den 6h30", "ngu 11h toi 6h"; a bedtime of 11 that would mean 19 hours of sleep is 23
  const m = s.replace(/(\d{1,2}) ?(?:h|gio)([0-5]\d)?(?!\d)/g, (_, a, b) => a + ':' + (b || '00')).match(/^ngu\s*:?\s*(?:tu |luc )?(\d{1,2}):([0-5]\d)\D+(\d{1,2}):([0-5]\d)((?:\D+\d{1,2}:[0-5]\d\D+\d{1,2}:[0-5]\d){0,4})$/); if (!m || +m[1] > 23 || +m[3] > 23) return null;
  let b = +m[1]; const w = +m[3]; if (b >= 7 && b < 12 && ((w * 60 + +m[4]) - (b * 60 + +m[2]) + 1440) % 1440 > 840) b += 12;
  const t = m[5].match(/\d+:\d\d/g) || [], hm = x => m2hm(hm2m(x)), more = []; if (t.some(x => +x.split(':')[0] > 23)) return null; for (let i = 0; i < t.length; i += 2) more.push({ s: hm(t[i]), e: hm(t[i + 1]) }); // back to sleep: "ngu 0:00 7:00, 8:00 9:30"
  const e = { bed: String(b).padStart(2, '0') + ':' + m[2], wake: String(w).padStart(2, '0') + ':' + m[4], ...(more.length ? { more } : {}) }; return more.length && sleepBad(e) ? null : e;
}
function ahText(text) { // "bước 8123", "tim 58", "cân 71,5", "ngủ 23:10 06:40", "huyết áp 120/80"; "ngày 2026-12-28" applies to the lines after it
  let k = dayKey(), n = 0; const x = { steps: {}, sleep: {}, body: {}, vitals: [] }, big = s => /^\d{1,3}([.,]\d{3})+$/.test(s) ? +s.replace(/[.,]/g, '') : num(s);
  for (const line of String(text).split(/[\n;]+/)) {
    const s = fold(line).trim(), v = (s.match(/\d[\d.,]*/) || [''])[0].replace(/[.,]$/, ''), t = k === dayKey() ? Date.now() : dayStart(k) + 8 * 36e5; let m;
    if (m = s.match(/^ngay\D*(\d{4}-\d\d-\d\d)/)) { if (isFinite(dayStart(m[1])) && m[1] <= dayKey()) k = m[1]; continue; }
    if (/^(so )?buoc/.test(s) && big(v) >= 1 && big(v) < 2e5) x.steps[k] = Math.round(big(v));
    else if (/^(nhip )?tim/.test(s) && num(v) >= 25 && num(v) <= 230) x.vitals.push({ id: 'ah-hr-' + k, k: 'hr', t, v: Math.round(num(v)) });
    else if (/^can/.test(s) && num(v) >= 30 && num(v) <= 250) x.body[k] = { t, w: Math.round(num(v) * 100) / 100 };
    else if (/^huyet ap/.test(s) && (m = s.match(/(\d{2,3})\D+(\d{2,3})/)) && +m[1] > +m[2]) x.vitals.push({ id: 'ah-bp-' + t, k: 'bp', t, v: +m[1], d: +m[2] });
    else if (/^ngu/.test(s) && (m = sleepText(s))) x.sleep[k] = m;
    else continue; n++;
  }
  return n ? x : null;
}

/* ---------- screens ---------- */
let ahJob = 0, ahGot = null;
const ahCount = x => [['Bước chân', Object.keys(x.steps).length, 'ngày'], ['Giấc ngủ', Object.keys(x.sleep).length, 'đêm'], ['Cân nặng', Object.keys(x.body).length, 'ngày'], ['Nhịp tim nghỉ', x.vitals.filter(v => v.k === 'hr').length, 'lần'], ['Huyết áp', x.vitals.filter(v => v.k === 'bp').length, 'lần']];
function openApple() {
  ahJob++; ahGot = null;
  openSheet(`<div class="sheet-h"><h3>Lấy từ app Sức khỏe</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <ol class="steps small"><li>Mở app <b>Sức khỏe</b> trên iPhone, chạm <b>ảnh đại diện</b> ở góc trên.</li><li>Kéo xuống cuối, chọn <b>xuất tất cả dữ liệu sức khỏe</b>. iPhone cần vài phút.</li><li>Chọn <b>Lưu vào Tệp</b>, rồi quay lại đây chọn file zip đó.</li></ol>
    <input type="file" id="ahFile" accept=".zip,.xml,application/zip,text/xml" hidden><button class="btn primary big mt" data-act="ahPick">Chọn file</button>
    <p class="rk-tip">Lấy bước chân, giấc ngủ, cân nặng, nhịp tim nghỉ và huyết áp của một năm gần đây. File được đọc ngay trên máy, không gửi đi đâu. Ngày bạn đã tự ghi thì giữ nguyên.</p>
    <button class="rk-b" data-act="ahLines"><span class="grow">Dán vài dòng<small>Cho phím tắt hoặc gõ nhanh</small></span>${ic('chev')}</button>`);
}
function ahConfirm(x) {
  const f = ahFresh(x), c = ahCount(f).filter(r => r[1]); ahGot = f;
  openSheet(`<div class="sheet-h"><h3>${c.length ? 'Tìm thấy' : 'Không có gì mới'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${c.map(([l, n, u]) => `<div class="wr-l"><span class="grow">${l}</span><b>${fmtNum(n)} ${u}</b></div>`).join('')}${c.length ? '<button class="btn primary big mt" data-act="ahGo">Nhập vào app</button>' : '<p class="rk-why">Mọi số liệu trong đó app đã có rồi.</p>'}`);
}
async function ahFile(file) {
  const job = ++ahJob; openSheet(`<div class="sheet-h"><h3>Đang đọc</h3><button class="link" data-act="closeSheet">Dừng</button></div><div class="lf-bar"><i id="ahBar" style="width:2%"></i></div><p class="rk-tip">File lớn có thể mất vài phút. Giữ app mở.</p>`, () => { if (job === ahJob) ahJob++; });
  try {
    const x = await ahRead(file, p => { const b = $('#ahBar'); if (b) b.style.width = Math.max(2, p * 100).toFixed(0) + '%'; }, () => job !== ahJob); if (!x || job !== ahJob) return; sheetOnClose = null; ahConfirm(x);
  } catch (e) { if (job !== ahJob) return; sheetOnClose = null; openApple(); toast(typeof DecompressionStream === 'undefined' ? 'Cần iOS 16.4 trở lên để đọc file này' : e.message === 'empty' ? 'File này không có số liệu app dùng được' : 'Không đọc được. Chọn đúng file zip mà app Sức khỏe xuất ra', 5000); }
}
function openLines() {
  openSheet(`<div class="sheet-h"><h3>Dán vài dòng</h3><button class="link" data-act="appleOpen">Quay lại</button></div>
    <textarea id="ahTxt" rows="5" aria-label="Các dòng số liệu" placeholder="bước 8123&#10;tim 58&#10;cân 71,5&#10;ngủ 23:10 06:40&#10;huyết áp 120/80"></textarea>
    <div class="row gap mt"><button class="btn grow" data-act="ahPaste">Dán</button><button class="btn primary grow" data-act="ahLinesGo">Xem trước</button></div>
    <p class="rk-tip">Mỗi dòng một số liệu, tính cho hôm nay. Ngày khác thì thêm dòng “ngày 2026-12-28” ở trên.</p>
    <p class="rk-tip">Muốn nhanh hơn, tạo một phím tắt trong app Phím tắt: tìm mẫu sức khỏe Bước chân của hôm nay, tính tổng, ghép thành chữ “bước …”, rồi sao chép vào bảng nhớ tạm. Mỗi tối chạy phím tắt và bấm Dán ở đây.</p>`);
}
function openSteps(k = dayKey()) {
  const ks = Array.from({ length: 30 }, (_, i) => addDays(dayKey(), i - 29)), v = ks.map(stepsOf), l = v.filter(Boolean), g = stepGoal(), first = v.findIndex(Boolean);
  openSheet(`<div class="sheet-h"><h3>Bước chân</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${l.length ? `<div class="hw-n"><b>${fmtNum(Math.round(meanOf(l)))}</b><span>trung bình ${l.length} ngày có số</span></div>` : ''}${l.length > 1 ? chart(v.slice(first), ks.slice(first).map(x => dMon(dayStart(x))), { bars: true, band: [g, 1e6, `Từ ${fmtNum(g)} bước`], unit: ' bước', diff: false }) : ''}
    <label for="stN">${capFirst(dayLabel(k))}</label><input id="stN" inputmode="numeric" maxlength="7" value="${stepsOf(k) || ''}" placeholder="Số bước" autocomplete="off"><button class="btn primary big mt" data-act="stepSave" data-k="${k}">Lưu</button>
    <label>Mục tiêu mỗi ngày</label><div class="seg">${[6000, 8000, 10000].map(n => `<button class="${g === n ? 'on' : ''}" data-act="stepGoal" data-v="${n}" data-k="${k}">${fmtNum(n)}</button>`).join('')}</div>
    <button class="rk-b" data-act="appleOpen"><span class="grow">Lấy từ app Sức khỏe</span>${ic('chev')}</button>
    <p class="rk-tip">Dưới 60 tuổi, người đi nhiều bước hơn có nguy cơ tử vong thấp hơn, cho tới khoảng 8.000–10.000 bước mỗi ngày. Từ 60 tuổi là khoảng 6.000–8.000. Đây là mối liên hệ, chưa chứng minh nguyên nhân.</p>${pmRow(35247352, 'Paluch 2022', 'Gộp 15 nghiên cứu, 47.471 người')}`);
}
const stepRow = k => { const n = stepsOf(k), g = stepGoal(); return `<button class="rk-b lf-st" data-act="stepsOpen" data-k="${k}">${li('steps')}<span class="grow">Bước chân<small>${n ? 'trong ' + fmtNum(g) : 'Chưa có số'}</small></span>${n ? `<b>${fmtNum(n)}</b>` : ''}${ic('chev')}</button>${n ? `<div class="lf-bar" aria-hidden="true"><i style="width:${Math.min(100, n / g * 100).toFixed(1)}%"></i></div>` : ''}`; };

const appleActs = {
  appleOpen: () => openApple(), ahPick: () => $('#ahFile').click(), ahLines: () => openLines(),
  ahGo: () => { if (!ahGot) return; const undo = ahSave(ahGot); ahGot = null; closeSheet(); toast('Đã nhập', 8000, undo); },
  ahPaste: async () => { try { const t = await navigator.clipboard.readText(); if ($('#ahTxt')) $('#ahTxt').value = t; } catch (e) { toast('Chạm giữ vào ô rồi chọn Dán'); } },
  ahLinesGo: () => { const x = ahText($('#ahTxt').value); if (x) ahConfirm(x); else toast('Chưa đọc được dòng nào. Viết như “bước 8123”'); },
  stepsOpen: d => openSteps(d.k), stepGoal: d => { S.settings.stepGoal = +d.v; save(); render(); openSteps(d.k); },
  stepSave: d => { const n = Math.round(num($('#stN').value.replace(/[.,](?=\d{3}\b)/g, ''))); if (n < 0 || n >= 2e5) { toast('Kiểm tra lại số bước'); return; } S.steps = S.steps || {}; if (n) S.steps[d.k] = n; else delete S.steps[d.k]; save(); closeSheet(); render(); },
};
document.addEventListener('change', e => { if (e.target.id === 'ahFile' && e.target.files[0]) ahFile(e.target.files[0]); });
