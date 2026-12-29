// Everyday things: tasks and appointments, spending, notes, and one box that understands a typed line and files it in the right place.
// Everything stays on the phone and is not sent to the AI.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

let deskTab = 'all', deskM = null, noteQ = ''; // deskM: the month shown in spending, 'YYYY-MM'; null = this month
const vnd = v => fmtNum(Math.round(v)) + ' đ';
const plain = s => fold(String(s).normalize('NFC')); // as long as the text itself, so positions match

/* ---------- reading a line ---------- */
const REP = { day: 'Mỗi ngày', week: 'Mỗi tuần', month: 'Mỗi tháng', year: 'Mỗi năm' };
function parseTodo(text) { // "gọi mẹ thứ 6 9h", "đóng tiền nhà 5/1 mỗi tháng" → {n, d, h, rep}
  let s = String(text).normalize('NFC').trim(), d = null, h = null, rep = null, m; const td = dayKey();
  const cut = (re, f) => { m = plain(s).match(re); if (!m) return false; const r = f(m); if (r === false) return false; s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); return true; };
  cut(/\b(moi|hang) (ngay|tuan|thang|nam)\b/, x => { rep = { ngay: 'day', tuan: 'week', thang: 'month', nam: 'year' }[x[2]]; });
  if (!rep && /^sinh nhat .*\d\/\d/.test(plain(s))) rep = 'year';
  cut(/\b(?:(?:luc|vao) )?(\d{1,2})(?:h|:| gio)(\d{2})?(?: (sang|trua|chieu|toi))?(?![\w:])/, x => { let H = +x[1]; const M = +(x[2] || 0); if (H > 23 || M > 59) return false; if (/chieu|toi/.test(x[3] || '') && H < 12 || x[3] === 'trua' && H < 4) H += 12; h = String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0'); });
  const dow = n => { let x = addDays(td, 1); while (dowOf(dayStart(x)) !== n) x = addDays(x, 1); return x; };
  cut(/\b(?:vao )?(?:(moi|hang) )?(?:thu ([2-7])|chu nhat|cn)(?: (tuan sau))?(?!\w)(?! ?(?:tr|trieu|k|nghin|ngan|cu|dong)\b)/, x => { const n = x[2] ? +x[2] - 1 : 7; if (x[1]) rep = 'week'; d = x[3] ? addDays(dayKey(weekStart()), 6 + n) : x[1] && dowOf(Date.now()) === n ? td : dow(n); })
    || cut(/\b(?:vao )?(?:ngay )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d\/])/, x => { const y = +td.slice(0, 4), mk = Y => `${Y}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}`, ok = k => isFinite(dayStart(k)) && dayKey(dayStart(k)) === k; let k = mk(x[3] ? +x[3] : y); if (!x[3] && ok(k) && k < td) k = mk(y + 1); if (!ok(k)) return false; d = k; })
    || cut(/\b(?:vao )?ngay (\d{1,2})(?![\d\/])/, x => { const n = +x[1]; if (n < 1 || n > 31) return false; const [y, m] = td.split('-').map(Number); for (let i = 0; i < 12 && !d; i++) { const k = dayKey(new Date(y, m - 1 + i, n).getTime()); if (+k.slice(8) === n && k >= td) d = k; } })
    || cut(/\bngay kia\b/, () => { d = addDays(td, 2); }) || cut(/\bhom nay\b/, () => { d = td; }) || cut(/\b(ngay )?mai\b/, x => { if (!x[1] && s[x.index] !== 'm') return false; d = addDays(td, 1); }); // "gọi Mai" is a name
  if ((h || rep) && !d) d = h && !rep && h < hhmm(Date.now()) ? addDays(td, 1) : td;
  s = s.replace(/\s+(vào|lúc|ngày)$/i, '').trim(); return s ? { n: capFirst(s).slice(0, 120), ...(d ? { d } : {}), ...(h ? { h } : {}), ...(rep ? { rep, ...(rep === 'month' || rep === 'year' ? { dom: +d.slice(8) } : {}) } : {}) } : null;
}
const MONEY = /(^|\s)(\d[\d.,]*)\s*(k|nghin|ngan|tr|trieu|cu|dong|vnd|d)(\d{1,3})?(?=$|[\s,;.])/;
function readMoney(text, loose) { // "35k", "1tr2", "1,5 triệu", "35.000"; loose: a bare 35 means 35.000
  const p = plain(text); let m = p.match(MONEY), v = 0;
  const n = s => /^\d{1,3}([.,]\d{3})+$/.test(s) ? +s.replace(/[.,]/g, '') : num(s);
  if (m) { const u = /^(k|n)/.test(m[3]) ? 1e3 : /^(t|c)/.test(m[3]) ? 1e6 : 1; v = n(m[2]) * u + (m[4] && u > 1 ? +('0.' + m[4]) * u : 0); }
  else if (m = p.match(/(^|\s)(\d{1,3}(?:[.,]\d{3})+|\d+[05]00)(?=$|\s)/)) v = n(m[2]);
  else if (loose && (m = p.match(/(^|\s)(\d+(?:[.,]\d+)?)(?=$|\s)/))) { v = n(m[2]); if (v < 1000) v *= 1000; }
  if (!m || !(v >= 500 && v <= 1e10)) return null; const s = String(text).normalize('NFC');
  return { v: Math.round(v), n: capFirst((s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim()).slice(0, 80) };
}
const CATS = [['Ăn uống', /\b(an|com|pho|bun|banh|mi|chao|xoi|tra|ca phe|cafe|coffee|nuoc|sua|bia|ruou|lau|nuong|ga|thit|ca|trung|rau|trai cay|hoa qua|di cho|sieu thi|do an|whey)\b/], ['Đi lại', /\b(xang|grab|be|xe|taxi|ve tau|ve may bay|gui xe|rua xe|sua xe|bus)\b/], ['Nhà cửa', /\b(nha|dien|tien nuoc|mang|wifi|internet|gas|phong tro|dien thoai|4g)\b/], ['Sức khỏe', /\b(thuoc|kham|benh vien|nha khoa|gym|phong tap|creatine|vitamin|bao hiem)\b/], ['Mua sắm', /\b(ao|quan|giay|dep|shopee|lazada|tiki|tui|dong ho|my pham|qua)\b/], ['Vui chơi', /\b(phim|game|du lich|karaoke|nhau|cafe|choi|netflix|spotify|sach|khach san)\b/], ['Khác', /$^/]];
function catOf(n) { // the category last used for the same name, then by words
  const p = plain(n), was = (S.spend || []).filter(x => plain(x.n) === p).pop(); if (was) return was.c; const w = plain(String(n).normalize('NFC').replace(/trả|cả/giu, ' ')); // not trà, not cá
  for (const c of ['Nhà cửa', 'Đi lại', 'Sức khỏe', 'Ăn uống', 'Mua sắm', 'Vui chơi']) if (CATS.find(x => x[0] === c)[1].test(w)) return c; return 'Khác';
}
const todoWhen = t => [t.d ? t.d === addDays(dayKey(), 1) ? 'Ngày mai' : capFirst(dayLabel(t.d)) : '', t.h || '', t.rep ? REP[t.rep].toLowerCase() : ''].filter(Boolean).join(', ');
// "ăn phở bò", "2 quả trứng và 200g ức gà": only foods the app knows; one unknown part and the whole line is not a meal
const bare = n => plain(n).replace(/\s*\(.*?\)/g, '').trim();
function quickFood(text) {
  let s = String(text).normalize('NFC').trim(); const v = plain(s).match(/^(?:da )?(?:an|uong)(?: (?:sang|trua|chieu|toi|phu|vat)(?=\s|$))?:?\s+/); if (v) s = s.slice(v[0].length);
  const parts = plain(s).split(/\s*[,+]\s+|\s*\+\s*|\s+va\s+/).filter(Boolean), W = { nua: .5, mot: 1, hai: 2, ba: 3 }, out = []; if (!parts.length || parts.length > 8) return null;
  for (const p of parts) {
    const m = p.match(/^(?:(\d+(?:[.,]\d+)?|nua|mot|hai|ba)\s*(kg|gam|gram|g)?(?=\s)\s*)?(?:(qua|trai|chen|bat|o|to|hop|hu|phan|suat|ly|coc|cai|goi|mieng|dia)\s+)?(.+)$/), q0 = m[4].trim(), q = { sua: 'sua tuoi khong duong', com: 'com trang', 'nuoc cam': 'nuoc cam ep' }[q0] || q0, n = m[1] ? W[m[1]] || num(m[1]) : 1, g = m[2] ? n * (m[2] === 'kg' ? 1000 : 1) : 0, u = m[3] === 'trai' ? 'qua' : m[3];
    if (!(n > 0) || (g ? g > 3000 : n > 10)) return null;
    const all = [...(S.customFoods || []).map(c => ['c', c.name, c]), ...DISHES.map(d => ['d', d[0], d]), ...Object.keys(FOODS).map(f => ['f', f, FOODS[f]])], can = ([k, , x]) => k === 'c' ? !g || x.g > 0 : k === 'd' ? !g || x[2] > 0 : g || x[4];
    const near = v || m[1] || u ? all.filter(x => bare(x[1]).startsWith(q + ' ') && can(x)).sort((a, b) => (plain(b[2][4]?.[0] || '') === u) - (plain(a[2][4]?.[0] || '') === u) || a[1].length - b[1].length)[0] : null;
    const hit = all.find(x => bare(x[1]) === q && can(x)) || near; if (!hit) return null; const [k, name, x] = hit;
    if (k === 'f') { out.push({ ...foodItem(name, g || Math.round(n * x[4][1])), src: 'manual' }); continue; }
    const b = k === 'd' ? { g: x[2], kcal: x[3], p: x[4], c: x[5], f: x[6] } : { g: x.g || 0, kcal: x.kcal, p: x.p || 0, c: x.c || 0, f: x.f || 0 }, r = g ? g / b.g : n;
    out.push({ name: r === 1 ? name : g ? `${name} ${fmtNum(g)} g` : `${name} x ${fmtNum(n)}`, ...Object.fromEntries(Object.entries(b).map(([z, y]) => [z, Math.round(y * r * 10) / 10])), src: 'manual', ...(k === 'd' ? { dish: name } : {}) });
  }
  return out;
}
function foodRun(items) {
  const k = logDay(), l = items.map(i => foodClean({ id: uid(), t: logTime(k), ...i })), ids = new Set(l.map(x => x.id)); S.food[k] = [...(S.food[k] || []), ...l]; save(); render();
  return () => { S.food[k] = (S.food[k] || []).filter(x => !ids.has(x.id)); if (!S.food[k].length) delete S.food[k]; save(); render(); };
}
function quickLine(text) { // → {kind, say, run} or null
  const s = String(text).trim(), p = plain(s); if (!s) return null; let m;
  if (/^(so buoc|buoc|nhip tim|tim|can nang|can|huyet ap|ngu)\s*:?\s*\d[\d.,:\/\s-]*(kg|h)?(den)?[\d:\s]*$/.test(p)) { const x = ahText(s); if (x) x.vitals.forEach(v => { v.id = uid(); }); if (x) return { kind: 'Sức khỏe', say: s, run: () => ahSave(x) }; }
  if (/^ngu\b/.test(p) && sleepText(fold(s).trim())) return { kind: 'Sức khỏe', say: s, run: () => ahSave(ahText(s)) };
  const gl = p.match(/^(?:uong )?(\d{1,2}|mot|hai|ba)? ?(?:ly|coc) nuoc(?: loc)?$/) || p.match(/^uong nuoc(?: loc)?()$/); // a glass is 250 ml
  if (gl || (m = p.match(/^(?:uong )?nuoc (\d+(?:[.,]\d+)?)\s*(ml|l|lit)$/))) { const v = gl ? 250 * ({ mot: 1, hai: 2, ba: 3 }[gl[1]] || +gl[1] || 1) : Math.round(num(m[1]) * (m[2] === 'ml' ? 1 : 1000)); if (v >= 50 && v <= 5000) return { kind: 'Nước', say: fmtNum(v) + ' ml', run: () => { const k = logDay(); S.water = S.water || {}; S.water[k] = waterOf(k) + v; save(); render(); return () => { S.water[k] = Math.max(0, waterOf(k) - v); save(); render(); }; } }; }
  if ((m = p.match(/^(ghi chu|note)\s*:?\s+/))) { const x = s.normalize('NFC').slice(m[0].length); return { kind: 'Ghi chú', say: x, run: () => deskPush('notes', { id: uid(), t: Date.now(), x }) }; }
  const t = parseTodo(s), now = t && !t.h && !t.rep && !t.d;
  if (now) {
    const k = logDay(), w = p.replace(/^(da|xong) /, ''), hb = habits().find(h => plain(h.n) === w), md = (m = w.match(/^uong (.{3,})$/)) && dosesOf(k).filter(d => !d.on && (m[1] === 'thuoc' || (plain(d.m.n) + ' ').startsWith(m[1] + ' ')))[0];
    if (hb) { const on = habitDone(hb.id, k); return { kind: 'Thói quen', say: hb.n + (on ? ', đã đánh dấu rồi' : ''), run: () => { if (on) return; habitTick(hb.id, k); return () => { if (habitDone(hb.id, k)) habitTick(hb.id, k); }; } }; }
    if (md) return { kind: 'Thuốc', say: `${md.m.n}, liều ${md.t}`, run: () => { doseTick(md.id, k); return () => { if (S.medLog?.[k]?.includes(md.id)) doseTick(md.id, k); }; } };
  }
  const $m = /\b(chay|di bo|dap xe|boi)\b/.test(p) ? null : readMoney(s); // "chạy 5k" is a distance
  if ($m && t?.rep === 'month' && !INC.test($m.n)) { const n = parseTodo($m.n)?.n || 'Khoản cố định', dom = t.dom; return { kind: 'Chi cố định', say: `${n}, ${vnd($m.v)}, ngày ${dom} mỗi tháng`, run: () => deskPush('bills', { id: uid(), t: Date.now(), n, v: $m.v, c: catOf(n), dom }) }; }
  if ((m = p.match(/^(mua|can mua|di cho)\s*:\s*/))) { const l = s.normalize('NFC').slice(m[0].length).split(/\s*[,;]\s*/).filter(Boolean).map(capFirst); if (l.length) return { kind: 'Cần mua', say: l.join(', '), run: () => buyAdd(l) }; }
  const free = $m && !(t && (t.h || t.rep || t.d && t.d > dayKey())), sv = free && readSave($m), inc = free && readIncome($m);
  if (sv) return { kind: 'Tiết kiệm', say: `${sv.s?.n || sv.n}, ${vnd(sv.v)}`, run: () => savePut(sv.s?.id, sv.v, sv.n) };
  if (inc) return { kind: 'Khoản thu', say: `${inc.n}, ${vnd(inc.v)}${inc.k < dayKey() ? ', hôm qua' : ''}`, run: () => deskPush('income', { id: uid(), t: Date.now(), ...inc }) };
  const db = $m && !(t && (t.h || t.rep || t.d)) && readDebt($m); if (db) return { kind: 'Vay mượn', say: `${debtSay(db)}, ${vnd(db.v)}`, run: () => deskPush('debts', { id: uid(), k: dayKey(), t: Date.now(), ...db }) };
  if ($m && !(t && (t.h || t.rep || t.d && t.d > dayKey()))) { const back = /hôm qua/i.test($m.n), n = capFirst($m.n.replace(/\s*hôm (nay|qua)\s*/i, ' ').trim()) || 'Chi tiêu', c = catOf(n); return { kind: 'Chi tiêu', say: `${n}, ${vnd($m.v)}, ${c.toLowerCase()}${back ? ', hôm qua' : ''}`, run: () => deskPush('spend', { id: uid(), k: addDays(dayKey(), back ? -1 : 0), t: Date.now(), n, v: $m.v, c }) }; }
  const fd = now && quickFood(s); if (fd) return { kind: 'Bữa ăn', say: `${fd.map(x => x.name).join(', ')}, ${fmtNum(Math.round(sumOf(fd, 'kcal')))} kcal, ${fmtNum(Math.round(sumOf(fd, 'p')))} g đạm`, run: () => foodRun(fd) };
  return t && { kind: t.h ? 'Lịch hẹn' : 'Việc', say: [t.n, todoWhen(t)].filter(Boolean).join('. '), run: () => deskPush('todos', { id: uid(), t: Date.now(), ...t }) };
}
function deskPush(q, x) { S[q] = [...(S[q] || []), x]; save(); render(); return () => { S[q] = S[q].filter(y => y.id !== x.id); save(); render(); }; }
function quickGo(id = 'qkIn') { const el = $('#' + id), r = quickLine(el.value); if (!r) { toast('Gõ một dòng trước'); return; } el.blur(); if (id === 'qkS') closeSheet(); const undo = r.run(); toast(`${r.kind}: ${r.say}`, 6000, undo); }
const quickBox = (ph = 'Ăn phở bò, đổ xăng 80k', id = 'qkIn') => `<div class="qk"><input id="${id}" data-qk maxlength="200" enterkeyhint="done" placeholder="${ph}" aria-label="Ghi nhanh" autocomplete="off"><button class="icon" data-act="qkGo" data-i="${id}" aria-label="Ghi">${ic('plus')}</button></div><p class="qk-s" id="${id}Say" aria-live="polite"></p>`;
function oftenSpend() { // the same thing at the same price, at least twice in 60 days
  const from = addDays(dayKey(), -60), m = new Map(); for (const x of S.spend || []) if (x.k >= from && !x.bill) { const q = plain(x.n) + '|' + x.v, o = m.get(q) || { n: x.n, v: x.v, c: x.c, i: 0 }; o.i++; o.c = x.c; m.set(q, o); }
  return [...m.values()].filter(o => o.i > 1).sort((a, b) => b.i - a.i || a.n.localeCompare(b.n)).slice(0, 5);
}
const oftenHtml = () => { const l = oftenSpend(); return l.length ? `<div class="lf-ideas qk-o">${l.map((x, i) => `<button class="chip" data-act="often" data-i="${i}">${esc(x.n)} ${x.v % 1000 ? fmtNum(x.v) : fmtNum(x.v / 1000) + 'k'}</button>`).join('')}</div>` : ''; };

/* ---------- tasks and appointments ---------- */
const todoSort = (a, b) => (a.d || '9').localeCompare(b.d || '9') || (a.h || '99').localeCompare(b.h || '99') || a.t - b.t;
const todoOpen = () => (S.todos || []).filter(t => !t.done).sort(todoSort);
const todosFor = k => k === dayKey() ? todoOpen().filter(t => t.d && t.d <= k) : [...todoOpen().filter(t => t.d === k), ...(S.todos || []).filter(t => t.done && dayKey(t.done) === k)];
function nextDue(t, after = dayKey()) { // the first date after today and after the one just done
  let k = t.d; do { if (t.rep === 'month' || t.rep === 'year') { const [y, m] = k.split('-').map(Number), at = m - 1 + (t.rep === 'year' ? 12 : 1), last = new Date(y, at + 1, 0).getDate(); k = dayKey(new Date(y, at, Math.min(t.dom || +t.d.slice(8), last)).getTime()); } else k = addDays(k, t.rep === 'week' ? 7 : 1); } while (k <= after); return k;
}
function todoTick(id) {
  const t = (S.todos || []).find(x => x.id === id); if (!t) return;
  if (t.done) { const src = t.of && S.todos.find(x => x.id === t.of); if (src) { S.todos = S.todos.filter(x => x !== t); if (t.d < src.d) src.d = t.d; } else delete t.done; }
  else if (t.rep) { const { rep, dom, ...one } = t; S.todos.push({ ...one, id: uid(), of: t.id, done: Date.now() }); t.d = nextDue(t); }
  else t.done = Date.now();
  save(); render();
}
function todoRow(t, day) {
  const late = !t.done && t.d && (t.d < dayKey() || t.d === dayKey() && t.h && t.h < hhmm(Date.now())), far = !day && !t.done && t.d ? Math.round((dayStart(t.d) - dayStart(dayKey())) / 864e5) : 0, sub = day && t.d === day ? (t.rep ? REP[t.rep] : '') : todoWhen({ ...t, h: '' }) + (far > 7 ? `, còn ${fmtNum(far)} ngày` : '');
  return `<div class="lf-r"><button class="lf-t${t.done ? ' on' : ''}" data-act="todoTick" data-id="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="${esc(t.n)}">${ic('check')}</button><button class="grow${t.done ? ' dk-x' : ''}" data-act="todoEdit" data-id="${esc(t.id)}">${esc(t.n)}<small class="${late && t.d < dayKey() ? 'hl-bad' : ''}">${sub}</small></button>${t.h ? `<em class="hl-t${late ? ' late' : ''}">${t.h}</em>` : ''}</div>`;
}
function openTodo(id, day) { // no id: a new one on that day
  const t = (S.todos || []).find(x => x.id === id) || (day && { n: '', d: day }); if (!t) return;
  openSheet(`<div class="sheet-h"><h3>Việc</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="tdN">Tên</label><input id="tdN" maxlength="120" value="${esc(t.n)}" autocomplete="off">
    <div class="row gap"><div class="grow"><label for="tdD">Ngày</label><input id="tdD" type="date" value="${t.d || ''}"></div><div class="grow"><label for="tdH">Giờ</label><input id="tdH" type="time" value="${t.h || ''}"></div></div>
    <label for="tdR">Lặp lại</label><select id="tdR"><option value="">Không lặp</option>${Object.entries(REP).map(([k, l]) => `<option value="${k}"${t.rep === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <button class="btn primary big mt" data-act="todoSave" data-id="${esc(id)}">Lưu</button>${t.id && t.d && t.h && !t.done ? `<button class="btn big mt" data-act="todoIcs" data-id="${esc(id)}">Đặt chuông trong app Lịch</button>` : ''}
    ${t.id ? `<button class="text-btn" data-act="deskDel" data-q="todos" data-id="${esc(id)}" style="color:var(--danger)">Xóa việc này</button>` : ''}`);
}
function todoSave(id) {
  const t = id ? S.todos.find(x => x.id === id) : { id: uid(), t: Date.now() }, n = $('#tdN').value.trim(), h = $('#tdH').value, rep = $('#tdR').value; let d = $('#tdD').value; if (!t) return; if (!n) { toast('Nhập tên việc trước'); return; }
  if (!d && (h || rep)) d = dayKey(); const dm = rep === 'month' || rep === 'year'; if (dm && (t.d !== d || t.rep !== rep)) t.dom = +d.slice(8); if (!dm) delete t.dom;
  t.n = n; for (const [k, v] of [['d', d], ['h', h], ['rep', rep]]) if (v) t[k] = v; else delete t[k]; if (!id) S.todos = [...(S.todos || []), t]; save(); closeSheet(); render();
}
const todoIcs = t => icsOf([{ uid: t.id, k: t.d, h: t.h, min: 30, sum: t.n, rule: t.rep ? { day: 'FREQ=DAILY', week: 'FREQ=WEEKLY', month: 'FREQ=MONTHLY', year: 'FREQ=YEARLY' }[t.rep] : '' }]);
function todoHtml() {
  const sw = `<button class="btn ag-b" data-act="agToggle">${agOn ? '' : ic('calendar')}${agOn ? 'Xem danh sách' : 'Xem lịch tháng'}</button>`; if (agOn) return sw + agHtml();
  const l = todoOpen(), td = dayKey(), wk = addDays(td, 7), done = (S.todos || []).filter(t => t.done).sort((a, b) => b.done - a.done).slice(0, 20), G = [];
  const put = (h, x, k) => { if (x.length) G.push(`<h2 class="lf-h">${h}</h2>${x.map(t => todoRow(t, k)).join('')}`); };
  put('Quá hạn', l.filter(t => t.d && t.d < td)); for (let k = td; k <= wk; k = addDays(k, 1)) put(k === td ? 'Hôm nay' : k === addDays(td, 1) ? 'Ngày mai' : capFirst(dayLabel(k)), l.filter(t => t.d === k), k);
  put('Sau đó', l.filter(t => t.d > wk)); put('Không hẹn ngày', l.filter(t => !t.d));
  return sw + (G.join('') || '<p class="rk-tip">Chưa có việc nào. Gõ ở ô trên, ví dụ “gọi mẹ mai 9h”, “đóng tiền nhà 5/1 mỗi tháng”.</p>') + (done.length ? foldCard('dkDone', 'Đã xong', String((S.todos || []).filter(t => t.done).length), done.map(t => todoRow(t)).join('')) : '');
}

/* ---------- money lent and borrowed: kept apart from spending ---------- */
function readDebt($m) { // "cho Nam vay 200k", "Nam nợ mình 50k", "vay Nam 200k", "nợ chị Lan 1tr"
  let m = $m.n.match(/^cho (.+?) (?:vay|mượn|nợ)(?: (.+))?$/iu) || $m.n.match(/^(.+?) (?:nợ|vay|mượn)(?: của)? (?:mình|tôi|tớ)(?: (.+))?$/iu), out = true;
  if (!m) { m = $m.n.match(/^(?:mình |tôi )?(?:vay|nợ|mượn) (?:của )?(.+)$/iu); out = false; } return m && { n: capFirst(m[1].trim()), out, v: $m.v, ...(m[2] ? { x: m[2].trim() } : {}) };
}
const debtSay = d => d.out ? `${d.n} nợ bạn` : `Bạn nợ ${d.n}`, debtsOpen = () => (S.debts || []).filter(d => !d.done).sort((a, b) => a.k.localeCompare(b.k) || a.t - b.t);
function debtHtml() {
  const l = debtsOpen(), a = sumV(l.filter(d => d.out)), b = sumV(l.filter(d => !d.out)); if (!l.length) return '';
  return `<h2 class="lf-h">Vay mượn<span>${a && b ? '' : vnd(a || b)}</span></h2>${a && b ? `<p class="rk-tip">Được trả ${vnd(a)}, phải trả ${vnd(b)}.</p>` : ''}${l.map(d => `<div class="lf-r"><button class="lf-t" data-act="debtDone" data-id="${esc(d.id)}" aria-label="Đã trả xong: ${esc(debtSay(d))}">${ic('check')}</button><button class="grow" data-act="debtOpen" data-id="${esc(d.id)}">${esc(debtSay(d))}<small>${[capFirst(dayLabel(d.k)), d.x && esc(d.x)].filter(Boolean).join(', ')}</small></button><em class="hl-t">${vnd(d.v)}</em></div>`).join('')}<button class="text-btn" data-act="debtOpen">Thêm khoản vay mượn</button>`;
}
function openDebt(id) {
  const d = (S.debts || []).find(x => x.id === id) || { n: '', v: 0, out: true };
  openSheet(`<div class="sheet-h"><h3>Vay mượn</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="dbO">Ai nợ ai</label><select id="dbO"><option value="1"${d.out ? ' selected' : ''}>Người ta nợ mình</option><option value=""${d.out ? '' : ' selected'}>Mình nợ người ta</option></select>
    <label for="dbN">Tên</label><input id="dbN" maxlength="60" placeholder="Nam" value="${esc(d.n)}" autocomplete="off"><label for="dbV">Còn nợ</label><input id="dbV" maxlength="16" placeholder="200k" value="${d.v ? fmtNum(d.v) : ''}" autocomplete="off"><label for="dbX">Ghi chú</label><input id="dbX" maxlength="80" placeholder="Không bắt buộc" value="${esc(d.x || '')}" autocomplete="off">
    <button class="btn primary big mt" data-act="debtSave" data-id="${esc(id || '')}">Lưu</button>${d.id ? `<button class="text-btn" data-act="deskDel" data-q="debts" data-id="${esc(id)}" style="color:var(--danger)">Xóa khoản này</button><p class="rk-tip">Trả bớt thì sửa số còn nợ.</p>` : '<p class="rk-tip">Không tính vào chi tiêu.</p>'}`);
}
function debtSave(id) {
  const n = $('#dbN').value.trim(), v = readMoney($('#dbV').value, true), x = $('#dbX').value.trim(); if (!n || !v) { toast('Kiểm tra lại tên và số tiền'); return; } const d = (S.debts || []).find(y => y.id === id), o = { n, v: v.v, out: !!$('#dbO').value, x };
  if (d) Object.assign(d, o); else S.debts = [...(S.debts || []), { id: uid(), k: dayKey(), t: Date.now(), ...o }]; save(); closeSheet(); render();
}
function debtDone(id) { const d = (S.debts || []).find(x => x.id === id); if (!d) return; d.done = Date.now(); save(); render(); toast(`Xong: ${debtSay(d)}, ${vnd(d.v)}`, 6000, () => { delete d.done; save(); render(); }); }

/* ---------- spending ---------- */
function spendDays(m, l, len, bud) { // every day of the month as a bar, the dashed line is an even share of the budget
  const td = dayKey(), v = Array.from({ length: len }, (_, i) => sumV(l.filter(x => +x.k.slice(8) === i + 1))), n = v.filter(Boolean).length; if (n < 2) return '';
  const big = v.indexOf(Math.max(...v)), day = bud / len, mx = Math.max(...v, day), k = i => m + '-' + String(i + 1).padStart(2, '0');
  return `<div class="sp-d" role="img" aria-label="Chi từng ngày, nhiều nhất ngày ${big + 1}: ${vnd(v[big])}"><p>Từng ngày<span>Nhiều nhất ngày ${big + 1}, ${vnd(v[big])}</span></p><div${bud ? ` class="b" style="--b:${(day / mx * 100).toFixed(1)}"` : ''}>${v.map((x, i) => `<i class="${k(i) === td ? 'on' : k(i) > td ? 'nx' : bud && x > day * 2 ? 'hi' : ''}" style="height:${x ? Math.max(6, x / mx * 100).toFixed(1) : 0}%"></i>`).join('')}</div><p class="x"><span>1</span><span>${Math.ceil(len / 2)}</span><span>${len}</span></p></div>`;
}
function spendBars(m) { // six months up to the one shown
  const l = Array.from({ length: 6 }, (_, i) => monthStep(m, i - 5)), v = l.map(x => sumV(spendIn(x))); if (v.filter(Boolean).length < 2) return ''; const mx = Math.max(...v);
  const sh = x => x >= 1e6 ? fmtNum(Math.round(x / 1e5) / 10) + 'tr' : x ? fmtNum(Math.round(x / 1e3)) + 'k' : '0';
  return `<div class="mr-w sp-w" role="img" aria-label="Chi 6 tháng: ${l.map((x, i) => `tháng ${+x.slice(5)} ${vnd(v[i])}`).join(', ')}">${l.map((x, i) => `<div><i style="height:${Math.max(4, Math.round(v[i] / mx * 64))}px" class="${x === m ? 'on' : ''}"></i><b>${sh(v[i])}</b><span>Th ${+x.slice(5)}</span></div>`).join('')}</div>`;
}
// Fixed monthly payments: shown until they are ticked off, never written down by themselves
const billPaid = (b, m) => (S.spend || []).some(x => x.bill === b.id && x.k.startsWith(m)), billsDue = (m = dayKey().slice(0, 7)) => (S.bills || []).filter(b => !billPaid(b, m) && !(b.t && billDay(b, m) < dayKey(b.t))); // one added on the 28th for the 1st starts next month
const billDay = (b, m) => { const [y, a] = m.split('-').map(Number); return `${m}-${String(Math.min(b.dom || 1, new Date(y, a, 0).getDate())).padStart(2, '0')}`; };
function billPay(id) { const b = (S.bills || []).find(x => x.id === id); if (!b) return; const undo = deskPush('spend', { id: uid(), k: dayKey(), t: Date.now(), n: b.n, v: b.v, c: b.c, bill: b.id }); toast(`Đã ghi ${b.n}, ${vnd(b.v)}`, 6000, undo); }
function openBill(id) {
  const b = (S.bills || []).find(x => x.id === id) || { n: '', v: 0, c: 'Nhà cửa', dom: +dayKey().slice(8) };
  openSheet(`<div class="sheet-h"><h3>Khoản cố định</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="blN">Tên</label><input id="blN" maxlength="80" placeholder="Tiền nhà" value="${esc(b.n)}" autocomplete="off">
    <div class="row gap"><div class="grow"><label for="blV">Số tiền</label><input id="blV" maxlength="16" placeholder="3tr5" value="${b.v ? fmtNum(b.v) : ''}" autocomplete="off"></div><div class="grow"><label for="blD">Ngày trong tháng</label><input id="blD" inputmode="numeric" maxlength="2" value="${b.dom}" autocomplete="off"></div></div>
    <label for="blC">Nhóm</label><select id="blC">${CATS.map(c => `<option${c[0] === b.c ? ' selected' : ''}>${c[0]}</option>`).join('')}</select>
    <button class="btn primary big mt" data-act="billSave" data-id="${esc(id || '')}">Lưu</button>${b.id ? `<button class="text-btn" data-act="deskDel" data-q="bills" data-id="${esc(id)}" style="color:var(--danger)">Xóa khoản này</button>` : ''}`);
}
function billSave(id) {
  const n = $('#blN').value.trim(), v = readMoney($('#blV').value, true), dom = Math.round(num($('#blD').value)); if (!n || !v) { toast('Kiểm tra lại tên và số tiền'); return; } if (!(dom >= 1 && dom <= 31)) { toast('Ngày phải từ 1 đến 31'); return; }
  const b = (S.bills || []).find(x => x.id === id), o = { n, v: v.v, dom, c: $('#blC').value }; if (b) Object.assign(b, o); else S.bills = [...(S.bills || []), { id: uid(), t: Date.now(), ...o }]; save(); closeSheet(); render();
}
const monthOf = () => deskM || dayKey().slice(0, 7);
const spendIn = m => (S.spend || []).filter(x => x.k.startsWith(m));
const sumV = l => l.reduce((a, x) => a + x.v, 0);
const monthStep = (m, n) => { const [y, a] = m.split('-').map(Number), d = new Date(y, a - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
function spendHtml() {
  const m = monthOf(), now = m === dayKey().slice(0, 7), l = spendIn(m).sort((a, b) => b.k.localeCompare(a.k) || b.t - a.t), sum = sumV(l), bud = S.settings.budget || 0, day = +dayKey().slice(8), [Y, M] = m.split('-').map(Number), len = new Date(Y, M, 0).getDate();
  const prev = spendIn(monthStep(m, -1)).filter(x => !now || +x.k.slice(8) <= day), ps = sumV(prev), cats = CATS.map(c => [c[0], sumV(l.filter(x => x.c === c[0]))]).filter(c => c[1]).sort((a, b) => b[1] - a[1]), left = bud - sum, bills = [...(S.bills || [])].sort((a, b) => a.dom - b.dom), due = now ? billsDue(m) : [], wait = sumV(due), free = left - wait;
  const say = [bud ? left >= 0 ? `Còn ${vnd(left)}${wait ? `, trong đó ${vnd(wait)} chờ trả khoản cố định` : ''}${now && len > day ? free > 0 ? `. Mỗi ngày tiêu được ${vnd(Math.floor(free / (len - day + 1) / 1000) * 1000)}` : '. Đã hết phần tiêu thêm' : ''}` : `Vượt ngân sách ${vnd(-left)}` : '', ps && sum && Math.abs(ps - sum) >= 1000 ? `${sum >= ps ? 'Nhiều' : 'Ít'} hơn ${now ? 'cùng kỳ ' : ''}tháng trước ${vnd(Math.abs(sum - ps))}` : ''].filter(Boolean);
  const days = [...new Set(l.map(x => x.k))];
  return `<div class="lf-d"><button class="icon" data-act="spendGo" data-d="-1" aria-label="Tháng trước">${ic('back')}</button><b>Tháng ${M}${Y !== +dayKey().slice(0, 4) ? '/' + Y : ''}</b><button class="icon nx" data-act="spendGo" data-d="1" aria-label="Tháng sau"${now ? ' disabled' : ''}>${ic('chev')}</button></div>
    <div class="hw-n"><b>${fmtNum(sum)}</b><span>đồng</span></div>${bud ? `<div class="lf-bar${left < 0 ? ' over' : ''}" aria-hidden="true"><i style="width:${Math.min(100, sum / bud * 100).toFixed(1)}%"></i></div>` : ''}${say.map(t => `<p class="rk-tip">${t}</p>`).join('')}${spendDays(m, l, len, bud)}
    ${cats.length ? `<h2 class="lf-h">Theo nhóm</h2>${grp(cats.map(([c, v]) => `<div class="dk-c"><span>${c}<small>${Math.round(v / sum * 100)}%</small></span><b>${vnd(v)}</b><i aria-hidden="true"><u style="width:${(v / cats[0][1] * 100).toFixed(1)}%"></u></i></div>`).join(''))}` : ''}${spendBars(m)}
    <h2 class="lf-h">Kế hoạch tiền</h2>${grp(`<button class="rk-b" data-act="budgetOpen"><span class="grow">Ngân sách tháng</span><b>${bud ? vnd(bud) : 'Chưa đặt'}</b>${ic('chev')}</button>${incRow(m, sum)}${bills.length ? '' : addRow('billOpen', 'Khoản cố định', 'Tiền nhà, tiền mạng mỗi tháng')}${now && !debtsOpen().length ? addRow('debtOpen', 'Vay mượn', 'Ai nợ mình, mình nợ ai') : ''}${now && !(S.saves || []).length ? addRow('svEdit', 'Mục tiêu tiết kiệm', 'Để dành cho một món cụ thể') : ''}`)}
    ${bills.length ? `<h2 class="lf-h">Cố định mỗi tháng<span>${vnd(sumV(bills))}</span></h2>${bills.map(b => { const ok = billPaid(b, m); return `<div class="lf-r">${now ? `<button class="lf-t${ok ? ' on' : ''}" data-act="billPay" data-id="${esc(b.id)}"${ok ? ' disabled' : ''} aria-label="${ok ? 'Đã trả' : 'Ghi đã trả'} ${esc(b.n)}">${ic('check')}</button>` : ''}<button class="grow" data-act="billOpen" data-id="${esc(b.id)}">${esc(b.n)}<small class="${due.includes(b) && billDay(b, m) < dayKey() ? 'hl-bad' : ''}">Ngày ${b.dom}</small></button><em class="hl-t">${vnd(b.v)}</em></div>`; }).join('')}<button class="text-btn" data-act="billOpen">Thêm khoản cố định</button>` : ''}${now ? debtHtml() + savesHtml() : ''}
    ${days.map(k => `<h2 class="lf-h">${capFirst(dayLabel(k))}<span>${vnd(sumV(l.filter(x => x.k === k)))}</span></h2>${l.filter(x => x.k === k).map(x => `<button class="rk-b" data-act="spendEdit" data-id="${esc(x.id)}"><span class="grow">${esc(x.n)}<small>${esc(x.c)}</small></span><b>${vnd(x.v)}</b></button>`).join('')}`).join('') || '<p class="rk-tip">Tháng này chưa ghi khoản nào. Gõ ở ô trên, ví dụ “ăn sáng 35k”.</p>'}
    ${(S.spend || []).length ? '<button class="text-btn" data-act="spendCsv">Xuất CSV</button>' : ''}`;
}
function openSpend(id) {
  const x = (S.spend || []).find(y => y.id === id); if (!x) return;
  openSheet(`<div class="sheet-h"><h3>Khoản chi</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="spN">Tên</label><input id="spN" maxlength="80" value="${esc(x.n)}" autocomplete="off">
    <div class="row gap"><div class="grow"><label for="spV">Số tiền</label><input id="spV" maxlength="16" value="${fmtNum(x.v)}" autocomplete="off"></div><div class="grow"><label for="spK">Ngày</label><input id="spK" type="date" value="${x.k}" max="${dayKey()}"></div></div>
    <label for="spC">Nhóm</label><select id="spC">${CATS.map(c => `<option${c[0] === x.c ? ' selected' : ''}>${c[0]}</option>`).join('')}</select>
    <button class="btn primary big mt" data-act="spendSave" data-id="${esc(id)}">Lưu</button><button class="text-btn" data-act="deskDel" data-q="spend" data-id="${esc(id)}" style="color:var(--danger)">Xóa khoản này</button>`);
}
function spendCsv() {
  const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\uFEFF' + [['ngay', 'ten', 'nhom', 'so_tien'], ...[...(S.spend || []), ...(S.income || []).map(x => ({ ...x, c: 'Khoản thu' }))].sort((a, b) => a.k.localeCompare(b.k)).map(x => [x.k, x.n, x.c, x.v])].map(r => r.map(q).join(',')).join('\r\n');
}

/* ---------- notes ---------- */
const noteList = () => (S.notes || []).filter(n => !noteQ || plain(n.x).includes(plain(noteQ))).sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.t - a.t);
let noteMax = 60;
const noteRows = () => noteList().slice(0, noteMax).map(n => { const [h, ...r] = n.x.trim().split('\n').filter(Boolean), tk = noteTicks(n); return `<button class="rk-b dk-n" data-act="noteOpen" data-id="${esc(n.id)}"><span class="grow">${esc((h || 'Ghi chú trống').replace(TICK, ''))}<small>${esc([n.pin && 'Đã ghim', dayLabel(dayKey(n.t)), tk ? `xong ${tk[0]}/${tk[1]}` : r[0]].filter(Boolean).join('. '))}</small></span>${ic('chev')}</button>`; }).join('') + (noteList().length > noteMax ? '<button class="text-btn" data-act="noteMore">Xem thêm</button>' : '') || `<p class="rk-tip">${noteQ ? 'Không thấy ghi chú nào' : 'Chưa có ghi chú nào'}</p>`;
const notesHtml = () => `<button class="btn big" data-act="noteOpen">Ghi chú mới</button>${(S.notes || []).length > 4 || noteQ ? `<input id="ntQ" class="mt" type="search" placeholder="Tìm trong ghi chú" aria-label="Tìm trong ghi chú" value="${esc(noteQ)}">` : ''}<div id="ntL">${noteRows()}</div>`;
// A line that starts with "- " can be ticked; a ticked one starts with "✓ "
const TICK = /^\s*(?:-|✓)\s+/, isDone = l => /^\s*✓\s/.test(l);
const noteTicks = n => { const l = n.x.split('\n').filter(x => TICK.test(x)); return l.length ? [l.filter(isDone).length, l.length] : null; };
function buyAdd(items) { // onto the shopping list, which is an ordinary note
  const was = S.notes ? JSON.stringify(S.notes) : null, n = (S.notes || []).find(x => plain(x.x.split('\n')[0]).trim() === 'can mua'), l = items.map(i => '- ' + i).join('\n');
  if (n) { n.x = n.x.replace(/\s+$/, '') + '\n' + l; n.t = Date.now(); } else S.notes = [...(S.notes || []), { id: uid(), t: Date.now(), x: 'Cần mua\n' + l }]; save(); render();
  return () => { S.notes = was ? JSON.parse(was) : []; save(); render(); };
}
function openTicks(id) {
  const n = S.notes.find(x => x.id === id); if (!n) return; const L = n.x.split('\n'), t = noteTicks(n), first = L.findIndex(x => x.trim());
  openSheet(`<div class="sheet-h"><h3>${esc(TICK.test(L[first]) ? 'Ghi chú' : L[first].trim())}</h3><button class="link" data-act="closeSheet">Xong</button></div>
    ${L.map((x, i) => !x.trim() || i === first && !TICK.test(x) ? '' : TICK.test(x) ? `<button class="nt-l${isDone(x) ? ' on' : ''}" data-act="noteTick" data-id="${esc(id)}" data-i="${i}" aria-pressed="${isDone(x)}"><i>${ic('check')}</i><span>${esc(x.replace(TICK, ''))}</span></button>` : `<p class="nt-p">${esc(x)}</p>`).join('')}
    <div class="row gap mt"><button class="btn grow" data-act="noteEdit" data-id="${esc(id)}">Sửa</button>${t[0] ? `<button class="btn grow" data-act="noteClean" data-id="${esc(id)}">Bỏ dòng đã tích</button>` : ''}</div>`, () => render());
}
function noteTick(id, i) { const n = S.notes.find(x => x.id === id), L = n?.x.split('\n'); if (!L?.[i]) return; L[i] = L[i].replace(TICK, isDone(L[i]) ? '- ' : '✓ '); n.x = L.join('\n'); save(); openTicks(id); }
let noteId = null;
function openNote(id, edit) { // saved while typing; an empty one is not kept
  const n = (S.notes || []).find(x => x.id === id); if (n && !edit && noteTicks(n)) { openTicks(id); return; } noteId = n ? id : uid();
  openSheet(`<div class="sheet-h"><h3>Ghi chú</h3><button class="link" data-act="closeSheet">Xong</button></div><textarea id="ntX" rows="12" maxlength="20000" aria-label="Nội dung ghi chú">${esc(n?.x || '')}</textarea>${n ? `<button class="btn big mt" data-act="notePin" data-id="${esc(id)}">${n.pin ? 'Bỏ ghim' : 'Ghim lên đầu'}</button><button class="text-btn" data-act="deskDel" data-q="notes" data-id="${esc(id)}" style="color:var(--danger)">Xóa ghi chú</button>` : ''}<p class="rk-tip">Dòng bắt đầu bằng “- ” thành mục tích được.</p>`, () => { if (S.notes?.some(x => !x.x.trim())) { S.notes = S.notes.filter(x => x.x.trim()); save(); } render(); });
}

/* ---------- finding one's own records ---------- */
function ownFind(f) { // [icon, title, line under it, attributes]
  const ws = plain(f).split(/\s+/).filter(Boolean), ok = s => { const x = plain(s); return ws.every(w => x.includes(w)); }, at = (a, id) => `data-act="${a}" data-id="${esc(id)}"`, out = [];
  for (const n of [...(S.notes || [])].sort((a, b) => b.t - a.t)) if (ok(n.x)) out.push(['edit', n.x.trim().split('\n')[0], 'Ghi chú', at('noteOpen', n.id)]);
  for (const t of [...todoOpen(), ...(S.todos || []).filter(x => x.done).sort((a, b) => b.done - a.done)]) if (ok(t.n)) out.push(['check', t.n, t.done ? 'Việc đã xong' : ['Việc', todoWhen(t)].filter(Boolean).join(', '), at('todoEdit', t.id)]);
  for (const m of S.meds || []) if (!m.to && ok(m.n)) out.push(['clock', m.n, 'Thuốc', at('medOpen', m.id)]);
  for (const n of labNames()) if (ok(n)) out.push(['chart', n, 'Xét nghiệm', `data-act="labOpen" data-n="${esc(n)}"`]);
  for (const [k, m] of Object.entries(S.mood || {}).sort((a, b) => b[0].localeCompare(a[0]))) if (m.n && ok(m.n)) out.push(['calendar', m.n.trim().split('\n')[0].slice(0, 80), capFirst(dayLabel(k)), `data-act="openDay" data-k="${k}"`]);
  for (const x of [...(S.income || [])].sort((a, b) => b.k.localeCompare(a.k)).slice(0, 200)) if (ok(x.n)) out.push(['chart', x.n, `Thu ${vnd(x.v)}, ${dayLabel(x.k)}`, at('incEdit', x.id)]);
  for (const x of S.saves || []) if (ok(x.n)) out.push(['chart', x.n, `Tiết kiệm, ${vnd(saveSum(x))}`, at('svOpen', x.id)]);
  const sp = (S.spend || []).filter(x => ok(x.n)).sort((a, b) => b.k.localeCompare(a.k)); return [...out.slice(0, sp.length ? 6 : 8), ...sp.slice(0, 4).map(x => ['chart', x.n, `${vnd(x.v)}, ${dayLabel(x.k)}`, at('spendEdit', x.id)])];
}

/* ---------- the page and its ways in ---------- */
const viewDesk = () => `<div class="lf dk"><div class="seg">${[['all', 'Tổng'], ['todo', 'Việc'], ['spend', 'Chi tiêu'], ['notes', 'Ghi chú']].map(([k, l]) => `<button class="${deskTab === k ? 'on' : ''}" aria-pressed="${deskTab === k}" data-act="deskTab" data-v="${k}">${l}</button>`).join('')}</div>${deskTab === 'notes' ? '' : quickBox(deskTab === 'all' ? 'Việc, tiền hay ghi chú' : deskTab === 'todo' ? 'Gọi mẹ mai 9h' : 'Ăn sáng 35k')}${deskTab === 'spend' ? oftenHtml() : ''}${deskTab === 'all' ? boardHtml() : deskTab === 'todo' ? todoHtml() : deskTab === 'spend' ? spendHtml() : notesHtml()}</div>`;
function deskToday(k) { // on the day page: [the tasks, the way in]
  const l = todosFor(k), s = sumV((S.spend || []).filter(x => x.k === k)), now = k === dayKey();
  return [l.length ? `<h2 class="lf-h">Việc</h2>${grp(l.slice(0, 6).map(t => todoRow(t, k)).join(''))}` : '', `<button class="rk-b" data-act="deskOpen" data-v="${s && !l.length ? 'spend' : 'todo'}">${li('list')}<span class="grow">Việc, chi tiêu, ghi chú<small>${capFirst([l.length > 6 ? `còn ${l.length - 6} việc nữa` : '', s ? `đã chi ${vnd(s)}` : now ? 'hôm nay chưa ghi khoản chi' : ''].filter(Boolean).join(', '))}</small></span>${ic('chev')}</button>`];
}
function deskTile() {
  const n = todosFor(dayKey()).length, s = sumV(spendIn(dayKey().slice(0, 7)));
  return `<button class="tl w lf-tl" ${go('desk')}><span class="grow"><b>Đời sống</b><small>${[n ? `${n} việc hôm nay` : 'Việc, chi tiêu, ghi chú', s ? `tháng này ${shortMoney(s)}` : ''].filter(Boolean).join(', ')}</small></span>${tileUp}</button>`;
}
const deskBits = k => { const inc = sumV((S.income || []).filter(x => x.k === k)), d = (S.todos || []).filter(t => t.done && dayKey(t.done) === k), s = sumV((S.spend || []).filter(x => x.k === k)); return [...(focusMin(k) ? [`Tập trung <b>${fmtNum(focusMin(k))} phút</b>`] : []), ...(calmMin(k) ? [`Thở chậm <b>${calmMin(k)} phút</b>`] : []), ...(d.length ? [`Xong <b>${d.length} việc</b>: ${d.slice(0, 5).map(t => esc(t.n)).join(', ')}`] : []), ...(inc ? [`Thu <b>${vnd(inc)}</b>`] : []), ...(s ? [`Đã chi <b>${vnd(s)}</b>`] : [])]; };

const deskActs = {
  qkGo: d => quickGo(d?.i), deskTab: d => { deskTab = d.v; noteQ = ''; deskM = boardDay = null; render(); window.scrollTo(0, 0); }, deskOpen: d => { deskTab = d.v || 'todo'; deskM = null; A.tab({ tab: 'desk' }); },
  todoTick: d => todoTick(d.id), todoEdit: d => openTodo(d.id), todoSave: d => todoSave(d.id), todoIcs: d => shareFile(new File([todoIcs(S.todos.find(t => t.id === d.id))], 'hen.ics', { type: 'text/calendar' })),
  spendGo: d => { const m = monthStep(monthOf(), +d.d), now = dayKey().slice(0, 7); if (m > now) return; deskM = m === now ? null : m; render(); }, spendEdit: d => openSpend(d.id),
  spendSave: d => { const x = S.spend.find(y => y.id === d.id), v = readMoney($('#spV').value, true), n = $('#spN').value.trim(), k = $('#spK').value; if (!x) return; if (!v || !n) { toast('Kiểm tra lại tên và số tiền'); return; } Object.assign(x, { n, v: v.v, c: $('#spC').value }); if (k && k <= dayKey()) x.k = k; save(); closeSheet(); render(); },
  debtOpen: d => openDebt(d.id), debtSave: d => debtSave(d.id), debtDone: d => debtDone(d.id),
  billPay: d => billPay(d.id), billOpen: d => openBill(d.id), billSave: d => billSave(d.id),
  spendCsv: () => shareFile(new File([spendCsv()], `chi-tieu-${dayKey()}.csv`, { type: 'text/csv' })),
  budgetOpen: () => openSheet(`<div class="sheet-h"><h3>Ngân sách tháng</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="bgV">Số tiền, ví dụ 5tr</label><input id="bgV" maxlength="16" value="${S.settings.budget ? fmtNum(S.settings.budget) : ''}" autocomplete="off"><button class="btn primary big mt" data-act="budgetSave">Lưu</button><p class="rk-tip">Để trống nếu không muốn đặt.</p>`),
  budgetSave: () => { const s = $('#bgV').value.trim(), v = s ? readMoney(s, true) : null; if (s && !v) { toast('Chưa hiểu số tiền. Viết như 5tr hoặc 5.000.000'); return; } S.settings.budget = v ? v.v : 0; save(); closeSheet(); render(); },
  noteOpen: d => openNote(d.id), noteEdit: d => openNote(d.id, true), noteTick: d => noteTick(d.id, +d.i),
  noteClean: d => { const n = S.notes.find(x => x.id === d.id), was = n.x; n.x = was.split('\n').filter(l => !isDone(l)).join('\n'); save(); const back = () => { n.x = was; save(); render(); if (!$('#sheet').hidden) openTicks(n.id); }; if (noteTicks(n)) openTicks(n.id); else closeSheet(); toast('Đã bỏ các dòng đã tích', 6000, back); },
  noteMore: () => { noteMax += 100; $('#ntL').innerHTML = noteRows(); },
  deskDel: d => { sheetOnClose = null; closeSheet(); dropUndo(() => S[d.q], S[d.q].findIndex(x => x.id === d.id), 'Đã xóa'); },
};
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.qk != null) { const r = quickLine(t.value); $('#' + t.id + 'Say').textContent = r ? `${r.kind}: ${r.say}` : ''; }
  else if (t.id === 'ntQ') { noteQ = t.value; $('#ntL').innerHTML = noteRows(); }
  else if (t.id === 'ntX') { S.notes = S.notes || []; const n = S.notes.find(x => x.id === noteId); if (n) { n.x = t.value; n.t = Date.now(); } else if (t.value.trim()) S.notes.push({ id: noteId, t: Date.now(), x: t.value }); save(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.dataset?.qk != null) { e.preventDefault(); quickGo(e.target.id); } });
