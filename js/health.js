// Health: resting pulse, blood pressure, medicines with their times, lab results, and a summary to show a doctor.
// It records and compares with the numbers the user or the lab gives. It never names an illness and never suggests a medicine or a dose.
// Everything stays on the phone and is not sent to the AI.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const vitalsOf = k => (S.vitals || []).filter(v => v.k === k).sort((a, b) => a.t - b.t);
const VIT = { hr: ['Nhịp tim nghỉ', 'pulse', 'nhịp/phút'], bp: ['Huyết áp', 'drop', 'mmHg'] };
const vitTxt = v => v.k === 'bp' ? `${v.v}/${v.d}` : String(v.v);
const pmRow = (pm, n, t) => `<a class="rk-s" href="https://pubmed.ncbi.nlm.nih.gov/${pm}/" target="_blank" rel="noopener"><span class="grow"><b>${n}</b>${t}</span>${ic('chev')}</a>`;
const dtLocal = t => `${dayKey(t)}T${hhmm(t)}`;
const meanOf = l => l.reduce((a, v) => a + v, 0) / l.length;
// Home readings count as an average over days, not one by one: at least 6 readings on 3 days of the last 30
function bpMean(days = 30) {
  const l = vitalsOf('bp').filter(v => v.t >= Date.now() - days * 864e5), d = new Set(l.map(v => dayKey(v.t))).size; if (!l.length) return null;
  return { n: l.length, days: d, s: Math.round(meanOf(l.map(v => v.v))), d: Math.round(meanOf(l.map(v => v.d))), ok: l.length >= 6 && d >= 3 };
}
function vitNote(k) { // [text, needs attention]
  const l = vitalsOf(k), x = l[l.length - 1]; if (!x) return null;
  if (k === 'bp') {
    if ((x.v >= 180 || x.d >= 120) && Date.now() - x.t < 864e5) return ['Rất cao. Ngồi nghỉ vài phút rồi đo lại. Nếu vẫn vậy thì liên hệ bác sĩ ngay. Kèm đau ngực, khó thở, yếu liệt, nói khó hoặc nhìn mờ thì gọi 115.', true];
    const m = bpMean(); if (!m) return null; if (!m.ok) return [`Đo thêm để có số trung bình đáng tin: ít nhất 6 lần trong 3 ngày. Đang có ${m.n} lần, ${m.days} ngày.`, false];
    return m.s >= 135 || m.d >= 85 ? ['Trung bình đang từ mốc 135/85 trở lên, là mốc tăng huyết áp khi đo tại nhà. Nên đi khám và mang theo số đo này.', true] : ['Trung bình dưới mốc 135/85 khi đo tại nhà.', false];
  }
  const old = l.slice(0, -1).filter(v => v.t >= x.t - 30 * 864e5).map(v => v.v).sort((a, b) => a - b); if (old.length < 5) return [`Đo thêm ${5 - old.length} lần nữa thì app biết mức thường của bạn.`, false];
  const m = old[Math.floor(old.length / 2)], d = x.v - m;
  return d >= 8 ? [`Cao hơn mức thường của bạn ${d} nhịp. Thiếu ngủ, mệt, căng thẳng hay sắp ốm đều có thể gây ra.`, true] : [`Mức thường của bạn là ${m}.`, false];
}
function openVital(k) {
  const l = vitalsOf(k), c = l.slice(-30), n = vitNote(k), m = k === 'bp' ? bpMean() : null, x = l[l.length - 1], ch = f => chart(c.map(f), c.map(v => dMon(v.t)), { unit: ' ' + VIT[k][2], t: c.map(v => v.t) });
  openSheet(`<div class="sheet-h"><h3>${VIT[k][0]}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${x ? `<div class="hw-n"><b>${m ? `${m.s}/${m.d}` : x.v}</b><span>${m ? `trung bình ${m.n} lần, 30 ngày` : VIT[k][2]}</span></div>` : ''}${n ? `<p class="hw-t${n[1] ? ' bad' : ''}">${n[0]}</p>` : ''}
    <button class="btn primary big mt" data-act="vitAdd" data-k="${k}">Ghi số đo</button>
    ${l.length > 1 ? k === 'bp' ? `<h4 class="sw-h">Số trên</h4>${ch(v => v.v)}<h4 class="sw-h">Số dưới</h4>${ch(v => v.d)}` : ch(v => v.v) : ''}
    ${l.length ? `<h4 class="sw-h">Các lần đo</h4>${l.slice(-20).reverse().map(v => `<div class="hl-v"><b>${vitTxt(v)}</b><span class="grow">${fmtDate(v.t)}, ${hhmm(v.t)}</span><button class="icon" data-act="vitDel" data-id="${esc(v.id)}" aria-label="Xóa lần đo ${vitTxt(v)}">${ic('x')}</button></div>`).join('')}` : ''}
    <p class="rk-tip">${k === 'bp' ? 'Ngồi yên 5 phút, tựa lưng, bao quấn ngang tim. Đừng đo ngay sau khi tập, uống cà phê hay hút thuốc.' : 'Đo buổi sáng lúc mới dậy, trước cà phê và trước khi tập.'}</p>${k === 'bp' ? pmRow(36196473, 'Phân hội Tăng huyết áp Việt Nam 2022', 'Mốc 135/85 cho trung bình đo tại nhà') : ''}`);
}
let beats = [];
function openVitAdd(k) {
  beats = []; const f = (id, l, ph) => `<div class="grow"><label for="${id}">${l}</label><input id="${id}" inputmode="numeric" maxlength="3" placeholder="${ph}" autocomplete="off"></div>`;
  openSheet(`<div class="sheet-h"><h3>${VIT[k][0]}</h3><button class="link" data-act="vitOpen" data-k="${k}">Quay lại</button></div>
    <div class="row gap">${k === 'bp' ? f('vtV', 'Số trên', '120') + f('vtD', 'Số dưới', '80') : f('vtV', 'Nhịp mỗi phút', '60')}</div>
    ${k === 'hr' ? '<button class="hl-tap" data-act="beat"><b id="btN">Chạm theo mạch</b><span id="btT">Đặt tay lên cổ, mỗi nhịp chạm một lần</span></button>' : ''}
    <label for="vtT">Lúc đo</label><input id="vtT" type="datetime-local" value="${dtLocal(Date.now())}" max="${dtLocal(Date.now())}">
    <button class="btn primary big mt" data-act="vitSave" data-k="${k}">Lưu</button>`);
}
function beatTap(t = Date.now()) { // pulse from the time between taps; a pause of 2.5 seconds starts over
  if (beats.length && t - beats[beats.length - 1] > 2500) beats = []; beats.push(t); if (beats.length > 40) beats.shift();
  const n = beats.length, v = n > 1 ? Math.round((n - 1) / (beats[n - 1] - beats[0]) * 6e4) : 0;
  if ($('#btN')) { $('#btN').textContent = n < 11 ? `${n}/11` : v; $('#btT').textContent = n < 11 ? 'Chạm tiếp theo từng nhịp' : 'nhịp/phút, chạm thêm cho chắc'; if (n >= 11) $('#vtV').value = v; }
  return n < 11 ? 0 : v;
}
function vitSave(k) {
  const v = num($('#vtV').value), d = k === 'bp' ? num($('#vtD').value) : 0, t = new Date($('#vtT').value).getTime();
  if (k === 'bp' ? !(v >= 60 && v <= 260 && d >= 30 && d <= 160 && v > d) : !(v >= 25 && v <= 230)) { toast(k === 'bp' ? 'Kiểm tra lại: số trên lớn hơn số dưới, ví dụ 120 và 80' : 'Nhịp tim phải từ 25 đến 230'); return; }
  if (!isFinite(t) || t > Date.now() + 6e4) { toast('Kiểm tra lại giờ đo'); return; }
  S.vitals = [...(S.vitals || []), { id: uid(), k, t, v: Math.round(v), ...(k === 'bp' ? { d: Math.round(d) } : {}) }]; save(); render(); openVital(k);
}

/* ---------- medicines ---------- */
const medsOn = k => (S.meds || []).filter(m => m.from <= k && !(m.to && k >= m.to));
const dosesOf = k => medsOn(k).filter(m => !m.dw?.length || m.dw.includes(dowOf(dayStart(k)))).flatMap(m => m.times.map(t => ({ m, t, id: m.id + '|' + t, on: !!S.medLog?.[k]?.includes(m.id + '|' + t) }))).sort((a, b) => a.t.localeCompare(b.t));
function doseTick(id, k) { S.medLog = S.medLog || {}; const l = (S.medLog[k] || []).slice(), i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id); if (l.length) S.medLog[k] = l; else delete S.medLog[k]; save(); render(); }
function doseRows(k) {
  const late = d => !d.on && k === dayKey() && d.t < hhmm(Date.now());
  return dosesOf(k).map(d => `<div class="lf-r"><button class="lf-t${d.on ? ' on' : ''}" data-act="doseTick" data-id="${esc(d.id)}" data-k="${k}" aria-pressed="${d.on}" aria-label="${esc(d.m.n)}, ${d.t}">${ic('check')}</button><button class="grow" data-act="medOpen" data-id="${esc(d.m.id)}">${esc(d.m.n)}<small>${esc(d.m.dose || '')}</small></button><em class="hl-t${late(d) ? ' late' : ''}">${d.t}</em></div>`).join('');
}
function medKept(m, days = 30) { // doses ticked of the doses due, today left out
  let due = 0, on = 0; for (let i = 1; i <= days; i++) for (const d of dosesOf(addDays(dayKey(), -i))) if (d.m.id === m.id) { due++; if (d.on) on++; } return due ? { due, on } : null;
}
let medDraft = null;
function openMed(id) {
  const m = (S.meds || []).find(x => x.id === id); medDraft = m ? JSON.parse(JSON.stringify(m)) : { n: '', dose: '', times: ['08:00'], dw: [], from: dayKey() }; medSheet();
}
function medSheet() {
  const m = medDraft, k = m.id && medKept(m);
  openSheet(`<div class="sheet-h"><h3>${m.id ? 'Sửa thuốc' : 'Thêm thuốc'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <label for="mdN">Tên thuốc</label><input id="mdN" maxlength="60" value="${esc(m.n)}" autocomplete="off"><label for="mdD">Liều theo đơn</label><input id="mdD" maxlength="60" placeholder="1 viên sau ăn" value="${esc(m.dose || '')}" autocomplete="off">
    <label>Giờ uống</label>${m.times.map((t, i) => `<div class="row gap hl-tm"><input type="time" class="grow" data-mdt="${i}" value="${esc(t)}" aria-label="Giờ uống ${i + 1}">${m.times.length > 1 ? `<button class="icon" data-act="medTimeDel" data-i="${i}" aria-label="Bỏ giờ này">${ic('x')}</button>` : ''}</div>`).join('')}
    ${m.times.length < 6 ? '<button class="text-btn" data-act="medTimeAdd">Thêm giờ</button>' : ''}
    <label>Ngày uống</label><div class="seg lf-s">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((l, i) => { const on = !m.dw?.length || m.dw.includes(i + 1); return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-act="medDay" data-d="${i + 1}">${l}</button>`; }).join('')}</div>
    ${k ? `<p class="rk-tip">30 ngày qua uống ${k.on}/${k.due} lần.</p>` : ''}
    <button class="btn primary big mt" data-act="medSave">Lưu</button>${m.id ? '<button class="text-btn" data-act="medStop" style="color:var(--danger)">Ngừng theo dõi thuốc này</button>' : ''}
    <p class="rk-tip">App chỉ nhắc và ghi lại. Đổi liều hoặc ngừng thuốc thì hỏi bác sĩ.</p>`);
}
const medRead = () => { medDraft.n = $('#mdN').value; medDraft.dose = $('#mdD').value; document.querySelectorAll('[data-mdt]').forEach(e => { medDraft.times[+e.dataset.mdt] = e.value; }); };
function medSave() {
  medRead(); const m = medDraft; m.n = m.n.trim(); m.dose = m.dose.trim(); m.times = [...new Set(m.times.filter(t => /^\d\d:\d\d$/.test(t)))].sort(); if (m.dw.length === 7) m.dw = [];
  if (!m.n) { toast('Nhập tên thuốc trước'); return; } if (!m.times.length) { toast('Chọn ít nhất một giờ uống'); m.times = ['08:00']; medSheet(); return; }
  const old = S.meds?.find(x => x.id === m.id), k = dayKey();
  if (old && old.from < k && (old.times.join() !== m.times.join() || (old.dw || []).join() !== m.dw.join())) { // a new timetable starts today; past days keep the old one
    const id = uid(), l = S.medLog?.[k]; if (l) S.medLog[k] = l.map(x => x.startsWith(m.id + '|') ? id + x.slice(m.id.length) : x);
    S.meds = [...S.meds.map(x => x.id === m.id ? { ...x, to: k } : x), { ...m, id, from: k }];
  } else if (old) S.meds = S.meds.map(x => x.id === m.id ? m : x); else S.meds = [...(S.meds || []), { ...m, id: uid() }]; medDraft = null; save(); closeSheet(); render();
}
// Reminders: a web app without a server cannot ring by itself, the phone's calendar can
function icsOf(list) { // [{uid, k: first day, h: 'HH:MM', min, sum, rule}] → the text of an .ics file with an alarm at the time
  const e = t => String(t).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, ' '), now = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), enc = new TextEncoder();
  const fold75 = l => { let o = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { o += '\r\n '; n = 1; } o += c; n += b; } return o; };
  const ev = list.flatMap(x => ['BEGIN:VEVENT', `UID:${x.uid}@gymlog`, `DTSTAMP:${now}`, `DTSTART:${x.k.replace(/-/g, '')}T${x.h.replace(':', '')}00`, `DURATION:PT${x.min}M`, ...(x.rule ? ['RRULE:' + x.rule] : []), 'SUMMARY:' + e(x.sum), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + e(x.sum), 'END:VALARM', 'END:VEVENT']);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gym Log//VI', ...ev, 'END:VCALENDAR'].map(fold75).join('\r\n') + '\r\n';
}
function medIcs() {
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  return icsOf(medsOn(dayKey()).flatMap(m => m.times.map(h => { let k = dayKey(); while (m.dw?.length && !m.dw.includes(dowOf(dayStart(k)))) k = addDays(k, 1);
    return { uid: m.id + '-' + h.replace(':', ''), k, h, min: 5, sum: 'Uống ' + m.n + (m.dose ? ', ' + m.dose : ''), rule: m.dw?.length ? 'FREQ=WEEKLY;BYDAY=' + m.dw.map(d => D[d - 1]).join(',') : 'FREQ=DAILY' }; })));
}

/* ---------- lab results: compared only with the range printed on the user's own sheet ---------- */
const LAB_PRE = [['Đường huyết lúc đói', 'mmol/L'], ['HbA1c', '%'], ['Cholesterol toàn phần', 'mmol/L'], ['LDL', 'mmol/L'], ['HDL', 'mmol/L'], ['Triglyceride', 'mmol/L'], ['AST (GOT)', 'U/L'], ['ALT (GPT)', 'U/L'], ['Creatinine', 'µmol/L'], ['Acid uric', 'µmol/L'], ['Hemoglobin', 'g/L'], ['Ferritin', 'ng/mL'], ['Vitamin D', 'ng/mL'], ['TSH', 'mIU/L']];
const labNames = () => [...new Set([...(S.labs || [])].sort((a, b) => b.d.localeCompare(a.d)).map(x => x.n))];
const labOf = n => (S.labs || []).filter(x => x.n === n).sort((a, b) => a.d.localeCompare(b.d));
const labFlag = x => x.lo != null && x.v < x.lo ? 'Thấp hơn khoảng trên phiếu' : x.hi != null && x.v > x.hi ? 'Cao hơn khoảng trên phiếu' : x.lo != null || x.hi != null ? 'Trong khoảng trên phiếu' : 'Chưa có khoảng tham chiếu';
const labBad = x => x.lo != null && x.v < x.lo || x.hi != null && x.v > x.hi;
const labRange = x => x.lo != null && x.hi != null ? `${fmtNum(x.lo)}–${fmtNum(x.hi)}` : x.hi != null ? `tới ${fmtNum(x.hi)}` : x.lo != null ? `từ ${fmtNum(x.lo)}` : '';
const labMuscle = x => /\b(AST|ALT|GOT|GPT|CK|LDH)\b/i.test(x.n) && x.hi != null && x.v > x.hi && S.workouts.some(w => { const d = (dayStart(x.d) - dayStart(dayKey(w.startedAt))) / 864e5; return d >= 0 && d <= 7; });
function openLab(n) {
  const l = labOf(n), x = l[l.length - 1]; if (!x) return;
  openSheet(`<div class="sheet-h"><h3>${esc(n)}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="hw-n"><b>${fmtNum(x.v)}</b><span>${esc(x.u || '')}</span></div><p class="hw-t${labBad(x) ? ' bad' : ''}">${labFlag(x)}${labRange(x) ? ` (${labRange(x)})` : ''}</p>
    ${labMuscle(x) ? `<p class="rk-tip">Bạn có tập trong 7 ngày trước khi lấy máu. Tập tạ nặng có thể làm chỉ số này tăng ít nhất 7 ngày dù gan khỏe. Nhớ nói với bác sĩ.</p>${pmRow(17764474, 'Pettersson 2008', '15 người khỏe mạnh, một giờ tập tạ')}` : ''}
    ${l.length > 1 ? chart(l.map(v => v.v), l.map(v => dMon(dayStart(v.d))), { unit: ' ' + (x.u || ''), t: l.map(v => dayStart(v.d)) }) : ''}
    <button class="btn big mt" data-act="labAdd" data-n="${esc(n)}">Thêm lần mới</button>
    ${l.slice().reverse().map(v => `<div class="hl-v"><b>${fmtNum(v.v)}</b><span class="grow">${fmtDate(dayStart(v.d))}</span><button class="icon" data-act="labDel" data-id="${esc(v.id)}" aria-label="Xóa kết quả ${fmtNum(v.v)}">${ic('x')}</button></div>`).join('')}`);
}
function openLabAdd(n = '') {
  const last = labOf(n).pop(), pre = LAB_PRE.find(p => p[0] === n), u = last?.u ?? pre?.[1] ?? '', f = (id, l, v, ph = '') => `<div class="grow"><label for="${id}">${l}</label><input id="${id}" inputmode="decimal" maxlength="10" value="${v}" placeholder="${ph}" autocomplete="off"></div>`;
  openSheet(`<div class="sheet-h"><h3>Kết quả xét nghiệm</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${n ? '' : `<div class="lf-ideas">${LAB_PRE.map(([l]) => `<button class="chip" data-act="labAdd" data-n="${esc(l)}">${esc(l)}</button>`).join('')}</div>`}
    <label for="lbN">Tên chỉ số</label><input id="lbN" maxlength="50" value="${esc(n)}" autocomplete="off">
    <div class="row gap">${f('lbV', 'Kết quả', '')}<div class="grow"><label for="lbU">Đơn vị</label><input id="lbU" maxlength="14" value="${esc(u)}" autocomplete="off"></div></div>
    <div class="row gap">${f('lbLo', 'Thấp nhất', last?.lo != null ? fmtIn(last.lo) : '', 'trên phiếu')}${f('lbHi', 'Cao nhất', last?.hi != null ? fmtIn(last.hi) : '', 'trên phiếu')}</div>
    <label for="lbD">Ngày lấy mẫu</label><input id="lbD" type="date" value="${dayKey()}" max="${dayKey()}">
    <button class="btn primary big mt" data-act="labSave">Lưu</button><p class="rk-tip">Chép đơn vị và khoảng tham chiếu đúng như trên phiếu, vì mỗi nơi xét nghiệm mỗi khác.</p>`);
}
function labSave() {
  const g = id => $(id).value.trim(), n = g('#lbN'), d = g('#lbD'), lo = g('#lbLo') === '' ? null : num(g('#lbLo')), hi = g('#lbHi') === '' ? null : num(g('#lbHi'));
  if (!n || g('#lbV') === '' || !/\d/.test(g('#lbV'))) { toast('Nhập tên và kết quả trước'); return; } if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > dayKey()) { toast('Kiểm tra lại ngày lấy mẫu'); return; } if (lo != null && hi != null && lo >= hi) { toast('Mức thấp nhất phải nhỏ hơn mức cao nhất'); return; }
  const same = labNames().find(x => fold(x) === fold(n)) || n; S.labs = [...(S.labs || []), { id: uid(), d, n: same, v: num(g('#lbV')), u: g('#lbU'), ...(lo != null ? { lo } : {}), ...(hi != null ? { hi } : {}) }]; save(); render(); openLab(same);
}

/* ---------- summary for a doctor ---------- */
function healthText() {
  const p = S.profile, L = ['Tóm tắt sức khỏe, ' + new Date().toLocaleDateString('vi-VN')], m = bpMean(), hr = vitalsOf('hr').filter(v => v.t >= Date.now() - 30 * 864e5), w = bodyLog().filter(b => b.w), now = w[w.length - 1], old = now && w.find(b => b.t >= now.t - 90 * 864e5);
  if (p) L.push([p.age ? p.age + ' tuổi' : '', p.sex === 'f' ? 'nữ' : p.sex === 'm' ? 'nam' : '', p.height ? `cao ${fmtNum(p.height)} cm` : ''].filter(Boolean).join(', '));
  if (now) L.push(`Cân nặng: ${fmtNum(now.w)} kg${old && old !== now ? `, ${fmtSigned(round1(now.w - old.w))} kg trong ${Math.max(1, Math.round((now.t - old.t) / 864e5))} ngày` : ''}`);
  if (m) L.push(`Huyết áp tại nhà: trung bình ${m.s}/${m.d} mmHg (${m.n} lần đo, ${m.days} ngày, 30 ngày qua)`);
  if (hr.length) L.push(`Nhịp tim nghỉ: trung bình ${Math.round(meanOf(hr.map(v => v.v)))} nhịp/phút (${hr.length} lần đo)`);
  const sl = Array.from({ length: 30 }, (_, i) => sleepMin(S.sleep?.[addDays(dayKey(), -i)])).filter(Boolean); if (sl.length) L.push(`Ngủ: trung bình ${fmtHM(meanOf(sl))} mỗi đêm (${sl.length} đêm)`);
  const sp = Array.from({ length: 30 }, (_, i) => stepsOf(addDays(dayKey(), -i))).filter(Boolean); if (sp.length) L.push(`Bước chân: trung bình ${fmtNum(Math.round(meanOf(sp)))} mỗi ngày (${sp.length} ngày)`);
  L.push(`Tập luyện: ${S.workouts.filter(x => x.startedAt >= Date.now() - 28 * 864e5).length} buổi trong 4 tuần`); if (painNow().length) L.push('Đang đau: ' + painNow().join(', '));
  const md = medsOn(dayKey()); if (md.length) L.push('', 'Thuốc đang dùng:', ...md.map(x => { const k = medKept(x); return `- ${x.n}${x.dose ? ', ' + x.dose : ''}, lúc ${x.times.join(', ')}${k ? `. Đã uống ${k.on}/${k.due} lần trong 30 ngày` : ''}`; }));
  const lb = labNames(); if (lb.length) L.push('', 'Xét nghiệm gần nhất:', ...lb.map(n => { const x = labOf(n).pop(); return `- ${n}: ${fmtNum(x.v)} ${x.u || ''}${labRange(x) ? ` (phiếu ghi ${labRange(x)})` : ''}, ${new Date(dayStart(x.d)).toLocaleDateString('vi-VN')}`; }));
  return L.filter((x, i) => x !== '' || L[i + 1]).join('\n');
}
function openHealthText() { openSheet(`<div class="sheet-h"><h3>Tóm tắt để đi khám</h3><button class="link" data-act="closeSheet">Đóng</button></div><pre class="hl-p">${esc(healthText())}</pre><button class="btn primary big mt" data-act="healthShare">Gửi hoặc chép</button>`); }

/* ---------- the page ---------- */
function viewHealth() {
  const k = dayKey(), cell = q => { const l = vitalsOf(q), x = l[l.length - 1], n = vitNote(q); return `<button class="lf-c" data-act="vitOpen" data-k="${q}"><span>${ic(VIT[q][1])}${VIT[q][0]}</span><b>${x ? vitTxt(x) : '—'}</b><small>${x ? (d => d < 1 ? 'Hôm nay' : d + ' ngày trước')(Math.round((dayStart(k) - dayStart(dayKey(x.t))) / 864e5)) : 'Chưa đo'}</small>${n?.[1] ? '<em class="hl-w">Nên xem</em>' : ''}</button>`; };
  const doses = dosesOf(k), on = medsOn(k), labs = labNames();
  return `<div class="lf"><div class="lf-g">${cell('hr')}${cell('bp')}</div>
    <h2 class="lf-h">Thuốc hôm nay${doses.length ? `<span>${doses.filter(d => d.on).length}/${doses.length}</span>` : ''}</h2>${doseRows(k)}${on.length && !doses.length ? '<p class="rk-tip">Hôm nay không có thuốc nào.</p>' : ''}
    ${on.filter(m => !doses.some(d => d.m === m)).map(m => `<button class="rk-b" data-act="medOpen" data-id="${esc(m.id)}"><span class="grow">${esc(m.n)}<small>${m.dw.map(d => d === 7 ? 'CN' : 'T' + (d + 1)).join(', ')}</small></span>${ic('chev')}</button>`).join('')}
    <button class="text-btn" data-act="medOpen">Thêm thuốc</button>${on.length ? `<button class="rk-b" data-act="medIcs"><span class="grow">Chuông nhắc uống thuốc<small>Đưa giờ uống vào app Lịch</small></span>${ic('chev')}</button>` : ''}
    <h2 class="lf-h">Xét nghiệm</h2>${labs.map(n => { const x = labOf(n).pop(); return `<button class="rk-b" data-act="labOpen" data-n="${esc(n)}"><span class="grow">${esc(n)}<small${labBad(x) ? ' class="hl-bad"' : ''}>${labBad(x) ? labFlag(x) : fmtDate(dayStart(x.d))}</small></span><b>${fmtNum(x.v)}</b>${ic('chev')}</button>`; }).join('')}
    <button class="text-btn" data-act="labAdd">Thêm kết quả</button>
    <button class="rk-b" data-act="appleOpen"><span class="grow">Lấy từ app Sức khỏe<small>Bước chân, giấc ngủ, cân nặng, nhịp tim, huyết áp</small></span>${ic('chev')}</button>
    <button class="rk-b" data-act="healthText"><span class="grow">Tóm tắt để đi khám<small>Số đo, thuốc, xét nghiệm trong một trang</small></span>${ic('chev')}</button>
    <p class="rk-tip">App không thay bác sĩ. Dữ liệu này chỉ nằm trên máy và không gửi cho AI.</p></div>`;
}
const healthRow = () => { const d = dosesOf(dayKey()), h = vitalsOf('hr').pop(), b = vitalsOf('bp').pop(); return `<button class="rk-b" ${go('health')}><span class="grow">Sức khỏe<small>${[h ? 'nhịp tim ' + h.v : '', b ? 'huyết áp ' + vitTxt(b) : '', d.length ? `thuốc ${d.filter(x => x.on).length}/${d.length}` : ''].filter(Boolean).join(', ') || 'Nhịp tim, huyết áp, thuốc, xét nghiệm'}</small></span>${ic('chev')}</button>`; };
const healthBits = k => { const v = (S.vitals || []).filter(x => dayKey(x.t) === k), d = dosesOf(k); return [...v.map(x => `${VIT[x.k][0]} <b>${vitTxt(x)}</b>`), ...(d.length ? [`Thuốc <b>${d.filter(x => x.on).length}/${d.length} lần</b>`] : []), ...(S.labs || []).filter(x => x.d === k).map(x => `${esc(x.n)} <b>${fmtNum(x.v)} ${esc(x.u || '')}</b>`)]; };

const healthActs = {
  vitOpen: d => openVital(d.k), vitAdd: d => openVitAdd(d.k), vitSave: d => vitSave(d.k), beat: () => beatTap(),
  vitDel: d => { const k = S.vitals.find(v => v.id === d.id)?.k; dropUndo(() => S.vitals, S.vitals.findIndex(v => v.id === d.id), 'Đã xóa lần đo', () => { if (!$('#sheet').hidden) openVital(k); }); },
  doseTick: d => doseTick(d.id, d.k), medOpen: d => openMed(d.id), medSave: () => medSave(),
  medTimeAdd: () => { medRead(); medDraft.times.push('20:00'); medSheet(); }, medTimeDel: d => { medRead(); medDraft.times.splice(+d.i, 1); medSheet(); },
  medDay: d => { medRead(); const a = [1, 2, 3, 4, 5, 6, 7], now = medDraft.dw.length ? medDraft.dw : a, v = +d.d, l = now.includes(v) ? now.filter(x => x !== v) : [...now, v].sort(); if (l.length) { medDraft.dw = l.length === 7 ? [] : l; medSheet(); } else toast('Chọn ít nhất một ngày'); },
  medStop: () => { const m = S.meds.find(x => x.id === medDraft.id), i = S.meds.indexOf(m); if (!m) return; const was = m.to; if (m.from === dayKey()) S.meds.splice(i, 1); else m.to = dayKey(); save(); closeSheet(); render();
    toast('Đã ngừng theo dõi ' + m.n, 6000, () => { if (!S.meds.includes(m)) S.meds.splice(i, 0, m); if (was) m.to = was; else delete m.to; save(); render(); }); },
  medIcs: () => openSheet(`<div class="sheet-h"><h3>Chuông nhắc uống thuốc</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-why">App tạo một file lịch. Mở file đó bằng app Lịch và chọn thêm tất cả, iPhone sẽ báo đúng giờ.</p><p class="rk-tip">Sau này đổi giờ hoặc ngừng thuốc thì xóa nhắc cũ trong app Lịch, app này không tự xóa được.</p><button class="btn primary big mt" data-act="medIcsGo">Tạo file lịch</button>`),
  medIcsGo: () => shareFile(new File([medIcs()], 'nhac-uong-thuoc.ics', { type: 'text/calendar' })),
  labOpen: d => openLab(d.n), labAdd: d => openLabAdd(d.n), labSave: () => labSave(),
  labDel: d => { const n = S.labs.find(x => x.id === d.id)?.n; dropUndo(() => S.labs, S.labs.findIndex(x => x.id === d.id), 'Đã xóa kết quả', () => { if ($('#sheet').hidden) return; if (labOf(n).length) openLab(n); else closeSheet(); }); },
  healthText: () => openHealthText(),
  healthShare: async () => { const text = healthText(); if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text); toast('Đã chép tóm tắt'); } catch (e) { toast('Máy này không cho chép'); } },
};
