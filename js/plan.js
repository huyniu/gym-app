// The month calendar of tasks, money coming in, and saving towards something.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* ---------- month calendar ---------- */
let agOn = false, agM = null, agDay = null; // agM: month shown, 'YYYY-MM'; agDay: the day whose list is under the grid
function agendaOf(m) { // day → [{t} a task, {t, rep} a later turn of a repeating task, {b} a fixed payment]
  const [y, a] = m.split('-').map(Number), n = new Date(y, a, 0).getDate(), from = m + '-01', to = `${m}-${String(n).padStart(2, '0')}`, out = {}, put = (k, x) => (out[k] = out[k] || []).push(x);
  for (const t of S.todos || []) {
    if (t.done) { const k = dayKey(t.done); if (k >= from && k <= to) put(k, { t }); continue; } if (!t.d) continue; if (t.d >= from && t.d <= to) put(t.d, { t });
    if (t.rep) for (let k = nextDue(t, t.d >= from ? t.d : addDays(from, -1)), i = 0; k <= to && i < 31; k = nextDue({ ...t, dom: t.dom || +t.d.slice(8), d: k }, k), i++) put(k, { t, rep: true });
  }
  const now = dayKey().slice(0, 7); if (m >= now) for (const b of billsDue(m)) put(billDay(b, m), { b });
  for (const l of Object.values(out)) l.sort((x, y) => !!x.t?.done - !!y.t?.done || !!x.b - !!y.b || (x.t && y.t ? todoSort(x.t, y.t) : 0)); return out;
}
function agHtml() {
  const td = dayKey(), m = agM || td.slice(0, 7), [y, a] = m.split('-').map(Number), n = new Date(y, a, 0).getDate(), pad = dowOf(new Date(y, a - 1, 1, 12).getTime()) - 1, ag = agendaOf(m), day = agDay?.startsWith(m) ? agDay : m === td.slice(0, 7) ? td : m + '-01', l = ag[day] || [];
  const cell = i => { const k = `${m}-${String(i).padStart(2, '0')}`, x = ag[k] || [], op = x.filter(e => !e.t?.done).length; return `<button class="${k === day ? 'on' : ''}${k === td ? ' td' : ''}" data-act="agPick" data-k="${k}" aria-pressed="${k === day}" aria-label="${i} tháng ${a}${op ? `, ${op} việc` : ''}">${i}<i class="${op ? 'op' : x.length ? 'dn' : ''}"></i></button>`; };
  const row = e => e.b ? `<button class="rk-b" data-act="deskTab" data-v="spend"><span class="grow">${esc(e.b.n)}<small>Khoản cố định</small></span><b class="ag-v">${vnd(e.b.v)}</b></button>` : e.rep ? `<button class="rk-b" data-act="todoEdit" data-id="${esc(e.t.id)}"><span class="grow">${esc(e.t.n)}<small>${REP[e.t.rep]}</small></span>${e.t.h ? `<em class="hl-t">${e.t.h}</em>` : ''}</button>` : todoRow(e.t, day);
  return `<div class="ag"><div class="lf-d"><button class="icon" data-act="agGo" data-d="-1" aria-label="Tháng trước">${ic('back')}</button><b>Tháng ${a}${y !== +td.slice(0, 4) ? '/' + y : ''}</b><button class="icon" data-act="agGo" data-d="1" aria-label="Tháng sau">${ic('chev')}</button></div>
    <div class="ag-g">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => `<span>${d}</span>`).join('')}${'<u></u>'.repeat(pad)}${Array.from({ length: n }, (_, i) => cell(i + 1)).join('')}</div></div>
    <div><h2 class="lf-h">${capFirst(dayLabel(day))}</h2>${l.map(row).join('') || '<p class="rk-tip">Không có việc nào.</p>'}<button class="text-btn" data-act="todoNew" data-k="${day}">Thêm việc ngày này</button></div>`;
}

/* ---------- money coming in ---------- */
const INC = /^(?:lương|thưởng|nhận|bán|thu)(?= |$)/iu, incIn = m => (S.income || []).filter(x => x.k.startsWith(m));
function readIncome($m) { const back = /hôm qua/i.test($m.n), n = $m.n.replace(/\s*hôm (nay|qua)\s*/i, ' ').trim(); return INC.test(n) && { n: capFirst(n), v: $m.v, k: back ? addDays(dayKey(), -1) : dayKey() }; }
function incRow(m, spent) { const l = incIn(m), v = sumV(l), left = v - spent - savedIn(m); return `<button class="rk-b" data-act="incOpen" data-m="${m}"><span class="grow">Khoản thu${v ? `<small class="${left < 0 ? 'hl-bad' : ''}">${left < 0 ? `Chi quá thu ${vnd(-left)}` : `Còn lại ${vnd(left)}`}</small>` : ''}</span><b>${v ? vnd(v) : 'Chưa ghi'}</b>${ic('chev')}</button>`; }
function openIncome(m) {
  const l = incIn(m).sort((a, b) => b.k.localeCompare(a.k) || b.t - a.t);
  openSheet(`<div class="sheet-h"><h3>Thu tháng ${+m.slice(5)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>${l.map(x => `<button class="rk-b" data-act="incEdit" data-id="${esc(x.id)}"><span class="grow">${esc(x.n)}<small>${capFirst(dayLabel(x.k))}</small></span><b>${vnd(x.v)}</b></button>`).join('') || '<p class="rk-tip">Chưa ghi khoản thu nào. Có thể gõ nhanh “lương 15tr”, “bán xe đạp 800k”.</p>'}<button class="btn big mt" data-act="incEdit">Thêm khoản thu</button>`);
}
function openInc(id) {
  const x = (S.income || []).find(y => y.id === id) || { n: '', v: 0, k: dayKey() };
  openSheet(`<div class="sheet-h"><h3>Khoản thu</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="inN">Tên</label><input id="inN" maxlength="80" placeholder="Lương" value="${esc(x.n)}" autocomplete="off">
    <div class="row gap"><div class="grow"><label for="inV">Số tiền</label><input id="inV" maxlength="16" placeholder="15tr" value="${x.v ? fmtNum(x.v) : ''}" autocomplete="off"></div><div class="grow"><label for="inK">Ngày</label><input id="inK" type="date" value="${x.k}" max="${dayKey()}"></div></div>
    <button class="btn primary big mt" data-act="incSave" data-id="${esc(id || '')}">Lưu</button>${x.id ? `<button class="text-btn" data-act="deskDel" data-q="income" data-id="${esc(id)}" style="color:var(--danger)">Xóa khoản này</button>` : ''}`);
}
function incSave(id) {
  const n = $('#inN').value.trim(), v = readMoney($('#inV').value, true), k = $('#inK').value || dayKey(); if (!n || !v) { toast('Kiểm tra lại tên và số tiền'); return; }
  const x = (S.income || []).find(y => y.id === id), o = { n, v: v.v, k }; if (x) Object.assign(x, o); else S.income = [...(S.income || []), { id: uid(), t: Date.now(), ...o }]; save(); closeSheet(); render();
}

/* ---------- saving ---------- */
const saveSum = s => s.h.reduce((a, x) => a + x.v, 0), savedIn = m => (S.saves || []).reduce((a, s) => a + s.h.filter(x => x.k.startsWith(m)).reduce((b, x) => b + x.v, 0), 0);
function readSave($m) { // "để dành 500k", "tiết kiệm mua laptop 1tr"
  const m = $m.n.match(/^(?:để dành|tiết kiệm)(?: (?:cho |mua )?(.+))?$/iu); if (!m) return null; const w = m[1] && plain(m[1]), l = S.saves || []; return { s: w ? l.find(s => plain(s.n).includes(w)) : l[0], n: capFirst(m[1] || 'Tiết kiệm'), v: $m.v };
}
function savePut(id, v, n) { // → undo
  let s = (S.saves || []).find(x => x.id === id), made = false; if (!s) { s = { id: uid(), n, v: 0, h: [] }; S.saves = [...(S.saves || []), s]; made = true; } const e = { id: uid(), k: dayKey(), v }; s.h.push(e); save(); render();
  const q = s.id; return () => { if (made) S.saves = S.saves.filter(x => x.id !== q); else { const x = S.saves.find(x => x.id === q); if (x) x.h = x.h.filter(y => y.id !== e.id); } save(); render(); };
}
function savePace(s) { // what is left, spread over the months to the date
  const left = s.v - saveSum(s); if (!s.v || left <= 0) return s.v ? 'Đã đủ' : ''; if (!s.d) return `Còn ${vnd(left)}`; const [y, m] = s.d.split('-').map(Number), [Y, M] = dayKey().split('-').map(Number); if (s.d < dayKey()) return `Còn ${vnd(left)}, đã quá hẹn`;
  const n = Math.max(1, (y - Y) * 12 + m - M); return n === 1 ? `Còn ${vnd(left)} trong tháng tới` : `Mỗi tháng ${vnd(Math.ceil(left / n / 1000) * 1000)} trong ${n} tháng`;
}
const savesHtml = () => { const l = S.saves || []; return `${l.length ? `<h2 class="lf-h">Tiết kiệm<span>${vnd(l.reduce((a, s) => a + saveSum(s), 0))}</span></h2>${l.map(s => `<button class="sv-r" data-act="svOpen" data-id="${esc(s.id)}"><span>${esc(s.n)}<small>${savePace(s)}</small></span><b>${vnd(saveSum(s))}</b>${s.v ? `<i aria-hidden="true"><u style="width:${Math.max(0, Math.min(100, saveSum(s) / s.v * 100)).toFixed(1)}%"></u></i>` : ''}</button>`).join('')}` : ''}<button class="text-btn" data-act="svEdit">${l.length ? 'Thêm mục tiết kiệm' : 'Đặt mục tiêu tiết kiệm'}</button>`; };
function openSave(id) {
  const s = (S.saves || []).find(x => x.id === id); if (!s) return; const sum = saveSum(s);
  openSheet(`<div class="sheet-h"><h3>${esc(s.n)}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="hw-n"><b>${fmtNum(sum)}</b><span>${s.v ? `trên ${vnd(s.v)}` : 'đồng'}</span></div>${s.v ? `<div class="lf-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, sum / s.v * 100)).toFixed(1)}%"></i></div><p class="rk-tip">${savePace(s)}.</p>` : ''}
    <label for="svA">Số tiền</label><input id="svA" maxlength="16" placeholder="500k" autocomplete="off"><div class="row gap mt cm-m"><button class="btn grow" data-act="svAdd" data-id="${esc(id)}" data-s="-1">Rút ra</button><button class="btn grow primary" data-act="svAdd" data-id="${esc(id)}" data-s="1">Bỏ vào</button></div>
    ${[...s.h].reverse().slice(0, 12).map(x => `<div class="mr-r"><span class="grow">${capFirst(dayLabel(x.k))}</span><b>${x.v < 0 ? '−' : '+'}${vnd(Math.abs(x.v))}</b></div>`).join('')}<button class="text-btn" data-act="svEdit" data-id="${esc(id)}">Sửa mục tiêu</button>`);
}
function openSaveEdit(id) {
  const s = (S.saves || []).find(x => x.id === id) || { n: '', v: 0 };
  openSheet(`<div class="sheet-h"><h3>Mục tiêu tiết kiệm</h3><button class="link" data-act="closeSheet">Đóng</button></div><label for="svN">Để làm gì</label><input id="svN" maxlength="60" placeholder="Laptop mới" value="${esc(s.n)}" autocomplete="off">
    <div class="row gap"><div class="grow"><label for="svV">Cần bao nhiêu</label><input id="svV" maxlength="16" placeholder="20tr" value="${s.v ? fmtNum(s.v) : ''}" autocomplete="off"></div><div class="grow"><label for="svD">Hẹn đến</label><input id="svD" type="date" value="${s.d || ''}"></div></div>
    <button class="btn primary big mt" data-act="svSave" data-id="${esc(id || '')}">Lưu</button>${s.id ? `<button class="text-btn" data-act="deskDel" data-q="saves" data-id="${esc(id)}" style="color:var(--danger)">Xóa mục này</button>` : '<p class="rk-tip">Tiền để dành không tính vào chi tiêu.</p>'}`);
}
function svSave(id) {
  const n = $('#svN').value.trim(), raw = $('#svV').value.trim(), v = raw ? readMoney(raw, true) : { v: 0 }, d = $('#svD').value; if (!n || !v) { toast('Kiểm tra lại tên và số tiền'); return; }
  let s = (S.saves || []).find(x => x.id === id); if (!s) { s = { id: uid(), h: [] }; S.saves = [...(S.saves || []), s]; } s.n = n; s.v = v.v; if (d) s.d = d; else delete s.d; save(); closeSheet(); render();
}

/* ---------- five weeks of a habit ---------- */
function habitWeeks(id) {
  const td = dayKey(), from = addDays(td, -27 - dowOf(Date.now())), l = Array.from({ length: 35 }, (_, i) => addDays(from, i)), n = l.filter(k => k <= td && habitDone(id, k)).length; let run = 0; for (let k = habitDone(id, td) ? td : addDays(td, -1); habitDone(id, k); k = addDays(k, -1)) run++;
  return `<div class="hb-g" role="img" aria-label="${n} ngày trong 5 tuần">${l.map(k => `<i class="${k > td ? 'no' : habitDone(id, k) ? 'on' : ''}"></i>`).join('')}</div><p class="rk-tip">${n} ngày trong 5 tuần${run > 1 && !habits().find(h => h.id === id)?.w ? `, đang ${run} ngày liền` : ''}.</p>`;
}

const planActs = {
  agShow: () => { agOn = true; agM = agDay = null; A.deskOpen({ v: 'todo' }); }, agToggle: () => { agOn = !agOn; agM = agDay = null; render(); }, agPick: d => { agDay = d.k; render(); }, agGo: d => { agM = monthStep(agM || dayKey().slice(0, 7), +d.d); agDay = null; render(); }, todoNew: d => openTodo('', d.k),
  incOpen: d => openIncome(d.m), incEdit: d => openInc(d.id), incSave: d => incSave(d.id),
  svOpen: d => openSave(d.id), svEdit: d => openSaveEdit(d.id), svSave: d => svSave(d.id),
  svAdd: d => { const v = readMoney($('#svA').value, true), s = S.saves.find(x => x.id === d.id); if (!v || !s) { toast('Nhập số tiền trước'); return; } if (+d.s < 0 && v.v > saveSum(s)) { toast(`Chỉ còn ${vnd(saveSum(s))}`); return; } const undo = savePut(d.id, v.v * +d.s); openSave(d.id); toast(`${+d.s < 0 ? 'Rút' : 'Bỏ vào'} ${vnd(v.v)}`, 6000, () => { undo(); if (!$('#sheet').hidden) openSave(d.id); }); },
  notePin: d => { const n = S.notes.find(x => x.id === d.id); if (!n) return; if (n.pin) delete n.pin; else n.pin = 1; save(); closeSheet(); render(); toast(n.pin ? 'Đã ghim lên đầu' : 'Đã bỏ ghim'); },
};
