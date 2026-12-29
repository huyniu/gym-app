// Pictures for the everyday pages: the week, the month's money and the day's line on "Đời sống", and the 3D body that
// carries the health numbers at the place they belong to. Only shows what other files keep; it stores nothing itself.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const shortMoney = v => v >= 1e9 ? fmtNum(Math.round(v / 1e8) / 10) + 'tỷ' : v >= 1e6 ? fmtNum(Math.round(v / 1e5) / 10) + 'tr' : v >= 1e3 ? fmtNum(Math.round(v / 1e3)) + 'k' : fmtNum(Math.round(v)) + 'đ';
const BD_COL = { todo: 'var(--accent)', money: 'var(--warn)', gym: '#fff' };
let boardDay = null; // the day chosen on the week strip; null = today

function dayItems(k, ag = agendaOf(k.slice(0, 7))) { // everything on one day: { h, n, v, c, ok, tick, open }
  const td = dayKey(), at = (a, x) => `data-act="${a}" ${x}`, id = x => `data-id="${esc(x.id)}"`, out = [], seen = new Set();
  const task = (t, rep) => { if (seen.has(t.id)) return; seen.add(t.id); out.push({ h: t.h || (t.done && dayKey(t.done) === k ? hhmm(t.done) : ''), n: t.n, v: t.d && t.d < k && !t.done && !rep ? 'Trễ' : '', c: BD_COL.todo, ok: !!t.done, tick: rep ? '' : at('todoTick', id(t)), open: at('todoEdit', id(t)), late: !t.done && t.d && t.d < k && !rep }); };
  if (k === td) todosFor(k).forEach(t => task(t)); for (const e of ag[k] || []) if (e.t) task(e.t, e.rep); else out.push({ h: '', n: e.b.n, v: shortMoney(e.b.v), c: BD_COL.money, tick: k <= td ? at('billPay', id(e.b)) : '', open: at('billOpen', id(e.b)) });
  for (const x of S.spend || []) if (x.k === k) out.push({ h: x.t && dayKey(x.t) === k ? hhmm(x.t) : '', n: x.n, v: shortMoney(x.v), c: BD_COL.money, ok: true, open: at('spendEdit', id(x)), paid: true });
  const ws = S.workouts.filter(w => dayKey(w.startedAt) === k); for (const w of ws) out.push({ h: hhmm(w.startedAt), n: plainName(w.name), v: w.endedAt ? Math.round((w.endedAt - w.startedAt) / 6e4) + ' phút' : '', c: BD_COL.gym, ok: true, open: at('openDay', `data-k="${k}"`) });
  if (!ws.length && k >= td && weekStart(dayStart(k)) === weekStart()) { const r = schedState()?.plan?.[dowOf(dayStart(k))]; if (r) out.push({ h: '', n: 'Tập ' + plainName(r.name), v: estMinutes(r.exercises) + ' phút', c: BD_COL.gym, open: 'data-act="tab" data-tab="workout"' }); }
  return out.sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
}
function boardWeek(k) {
  const td = dayKey(), w0 = weekStart(), days = Array.from({ length: 7 }, (_, i) => addDays(dayKey(w0), i)), ag = {}; for (const m of new Set(days.map(d => d.slice(0, 7)))) Object.assign(ag, agendaOf(m));
  return { ag, html: `<div class="bw">${days.map((d, i) => { const cs = [...new Set(dayItems(d, ag).map(x => x.c))]; return `<button class="${d === k ? 'on' : ''}${d === td ? ' td' : ''}" data-act="boardDay" data-k="${d}" aria-pressed="${d === k}" aria-label="${dayLabel(d)}${cs.length ? ', có việc' : ''}"><span>${i === 6 ? 'CN' : 'T' + (i + 2)}</span><b>${+d.slice(8)}</b><em>${cs.map(c => `<i style="background:${c}"></i>`).join('')}</em></button>`; }).join('')}</div>` };
}
function boardMoney() {
  const l = spendIn(dayKey().slice(0, 7)), sum = sumV(l), bud = S.settings.budget || 0, all = CATS.map(c => [c[0], sumV(l.filter(x => x.c === c[0]))]).filter(c => c[1]).sort((a, b) => b[1] - a[1]), top = all.length > 4 ? [...all.slice(0, 3), ['Còn lại', all.slice(3).reduce((a, c) => a + c[1], 0)]] : all;
  const col = ['var(--accent)', '#a9c4ff', '#fff', 'var(--warn)'], C = 2 * Math.PI * 70, full = Math.max(bud, sum) || 1, gap = top.length > 1 || sum < full ? 3 : 0; let at = 0;
  const arcs = top.map(([, v], i) => { const p = v / full, s = `<circle cx="82" cy="82" r="70" stroke="${col[i]}" stroke-dasharray="${Math.max(1, p * C - gap).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at * C).toFixed(1)}"/>`; at += p; return s; }).join('');
  return `<button class="bm" data-act="deskTab" data-v="spend" aria-label="Chi tiêu tháng này ${vnd(sum)}"><span class="bm-r"><svg viewBox="0 0 164 164" fill="none" stroke-width="14" aria-hidden="true"><circle cx="82" cy="82" r="70" stroke="#1c2028"/>${arcs}</svg><span><b>${sum ? shortMoney(sum) : '0đ'}</b><small${bud && sum > bud ? ' class="hl-bad"' : ''}>${bud ? sum > bud ? 'vượt ' + shortMoney(sum - bud) : 'còn ' + shortMoney(bud - sum) : 'tháng này'}</small></span></span>
    <span class="bm-l">${top.map(([n, v], i) => `<span><i style="background:${col[i]}"></i>${n}<b>${shortMoney(v)}</b></span>`).join('') || '<em>Ghi khoản đầu tiên, vòng này sẽ lên màu.</em>'}</span></button>`;
}
const boardRow = x => `<div class="${x.ok ? 'ok' : ''}" style="--c:${x.c}"><em>${x.h}</em>${x.tick ? `<button class="bt-d" ${x.tick} aria-pressed="${!!x.ok}" aria-label="Xong: ${esc(x.n)}"><i></i></button>` : '<span class="bt-d"><i></i></span>'}<button class="bt-n${x.ok && !x.paid ? ' x' : ''}" ${x.open}>${esc(x.n)}</button>${x.v ? `<b class="${x.late ? 'hl-bad' : ''}">${x.v}</b>` : ''}</div>`;
function boardHtml() {
  const k = boardDay || dayKey(), w = boardWeek(k), l = dayItems(k, w.ag), notes = [...(S.notes || [])].sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.t - a.t).slice(0, 2), none = !['todos', 'spend', 'notes', 'bills'].some(q => S[q]?.length);
  return `${w.html}${boardMoney()}
    ${none ? `<div class="be">${niu('hi')}<p>Chạm thử một câu, Niu tự xếp đúng chỗ.</p></div><div class="be-l">${[['Gọi mẹ mai 9h', 'Việc', BD_COL.todo], ['Ăn sáng 35k', 'Chi tiêu', BD_COL.money], ['Tiền nhà 3tr5 ngày 1 mỗi tháng', 'Cố định', '#a9c4ff']].map(([t, q, c]) => `<button data-act="boardTry" data-v="${t}"><i style="background:${c}"></i><span>${t}</span><small>${q}</small></button>`).join('')}</div>` : ''}
    ${none && !l.length ? '' : `<h2 class="lf-h">${capFirst(dayLabel(k))}</h2>${l.length ? `<div class="bt${l.some(x => x.h) ? '' : ' no-h'}">${l.map(boardRow).join('')}</div>` : '<p class="rk-tip">Không có gì.</p>'}${addRow(`todoNew" data-k="${k}`, 'Thêm việc ngày này')}`}
    ${notes.length ? `<div class="bn">${notes.map(n => { const [h, ...r] = n.x.trim().split('\n').filter(Boolean), t = noteTicks(n); return `<button data-act="noteOpen" data-id="${esc(n.id)}"><b>${esc((h || 'Ghi chú').replace(TICK, ''))}</b><small>${t ? `Xong ${t[0]}/${t[1]}` : esc(r[0] || dayLabel(dayKey(n.t)))}</small></button>`; }).join('')}</div>` : ''}`;
}

/* ---------- small pictures on the tiles ---------- */
function miniLine(v) {
  if (v.length < 2) return ''; const a = Math.min(...v), b = Math.max(...v), p = v.map((x, i) => [3 + i / (v.length - 1) * 58, 31 - (b > a ? (x - a) / (b - a) : .5) * 26]);
  return `<svg class="mini" viewBox="0 0 66 36" width="66" height="36" fill="none" aria-hidden="true"><path d="M${p.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L')}" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1].toFixed(1)}" r="3.5" fill="#fff"/></svg>`;
}
// Spending and sleep of the last seven days side by side. With neither, the two plain rows; with one, the other half says what is missing.
function liveTiles() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(dayKey(), i - 6)), sp = days.map(k => sumV((S.spend || []).filter(x => x.k === k))), sl = days.map(k => S.sleep?.[k] || null), got = sl.filter(e => e && sleepMin(e) > 0), sum = sumV(sp.map(v => ({ v }))); if (!sum && !got.length) return deskTile() + healthTile();
  const n = todosFor(dayKey()).length, mx = Math.max(...sp), d = dosesOf(logDay()), last = sl[6], avg = got.length ? got.reduce((a, e) => a + sleepMin(e), 0) / got.length : 0, foot = t => `<em>${t}</em>`;
  const at = got.map(e => (hm2m(e.bed) - 1200 + 1440) % 1440), top = Math.min(...at), all = Math.max(...got.map((e, i) => at[i] + sleepMin(e))) - top || 1, px = v => (v / all * 58).toFixed(1);
  return tile(go('desk'), 'Chi tiêu', sum ? shortMoney(sum) : '', '', foot((sum ? '7 ngày' : '7 ngày chưa ghi') + (n ? `, ${n} việc hôm nay` : '')), sum ? `<span class="sp7" aria-hidden="true">${sp.map(v => `<i style="height:${Math.max(3, Math.round(v / mx * 58))}px"></i>`).join('')}</span>` : `<span class="sp7 no" aria-hidden="true">${'<i></i>'.repeat(7)}</span>`)
    + tile(go('health'), 'Giấc ngủ', last ? fmtHM(sleepMin(last)) : got.length ? fmtHM(avg) : '', '', foot(d.length ? `Thuốc ${d.filter(q => q.on).length}/${d.length}` : !got.length ? 'Ghi đêm qua' : !last ? 'Trung bình, đêm qua chưa ghi' : got.length > 1 ? 'Trung bình ' + fmtHM(avg) : 'Đêm qua'),
      got.length ? `<span class="sl7" aria-hidden="true">${sl.map((e, i) => { const j = got.indexOf(e); return `<span>${j < 0 ? '' : `<i class="${i === 6 ? 'on' : ''}" style="top:${px(at[j] - top)}px;height:${px(sleepMin(e))}px"></i>`}</span>`; }).join('')}</span>` : '');
}
function healthTile() {
  const h = vitalsOf('hr'), b = vitalsOf('bp').pop(), d = dosesOf(logDay()), x = h[h.length - 1];
  return `<button class="tl w lf-tl" ${go('health')}><span class="grow"><b>Sức khỏe</b><small>${[x ? 'nhịp tim ' + x.v : '', b ? 'huyết áp ' + vitTxt(b) : '', d.length ? `thuốc ${d.filter(q => q.on).length}/${d.length}` : ''].filter(Boolean).slice(0, 2).join(', ').replace(/^./, c => c.toUpperCase()) || 'Nhịp tim, giấc ngủ, thuốc'}</small></span>${miniLine(h.slice(-12).map(v => v.v))}${tileUp}</button>`;
}

/* ---------- the body with the health numbers ---------- */
const HB_KEY = 'hb1'; let hbUrl = null, hbJob = null;
function hbFill() { // drawn once, then kept as a picture like the ones in js/hero.js
  const put = () => { const el = document.querySelector('.hb-p'); if (el && hbUrl && !el.querySelector('img')) el.innerHTML = `<img src="${hbUrl}" alt="">`; }; if (hbUrl) return put();
  hbJob = hbJob || (async () => {
    let b = null; try { b = await kvGet(HB_KEY); } catch (e) { /* private mode */ }
    if (!b) { const [T, g] = await Promise.all([import(THREE_URL), loadBody3D()]), st = heroStage(T, g, 780, 1200, false, .2, -.07, 1.9); st.paint(Array.from({ length: 40 }, (_, i) => new T.Color(g.subs[i] ? '#5b6475' : '#39404c'))); st.ren.render(st.scene, st.cam); b = await new Promise(ok => st.cv.toBlob(ok, 'image/webp', .9)); st.off(); if (b) kvPut(HB_KEY, b); }
    if (b) hbUrl = URL.createObjectURL(b);
  })().catch(() => {}).finally(() => { hbJob = null; }); hbJob.then(put);
}
function hbData() { // [side, how far from the middle, height in %, name, number, small unit, days old, needs a look, attributes]
  const td = dayKey(), age = k => Math.round((dayStart(td) - dayStart(k)) / 864e5), last = o => Object.keys(o || {}).filter(k => k <= td && o[k]).sort().pop();
  const sk = last(S.sleep), sm = sk ? sleepMin(S.sleep[sk]) : 0, hr = vitalsOf('hr').pop(), bp = vitalsOf('bp').pop(), wa = bodyLog().filter(b => b.waist).pop(), st = last(S.steps);
  return [['l', -4, 8, 'Giấc ngủ', sm ? `${Math.floor(sm / 60)}h${String(Math.round(sm % 60)).padStart(2, '0')}` : '', '', sk ? age(sk) : 0, sm > 0 && sm < 360, `data-act="sleepLog" data-k="${td}"`],
    ['r', 8, 23.5, 'Nhịp tim nghỉ', hr ? String(hr.v) : '', '', hr ? age(dayKey(hr.t)) : 0, !!vitNote('hr')?.[1], 'data-act="vitOpen" data-k="hr"'],
    ['l', -55, 33, 'Huyết áp', bp ? String(bp.v) : '', bp ? '/' + bp.d : '', bp ? age(dayKey(bp.t)) : 0, !!vitNote('bp')?.[1], 'data-act="vitOpen" data-k="bp"'],
    ['r', 4, 37.5, 'Vòng bụng', wa ? fmtNum(wa.waist) : '', ' cm', wa ? age(dayKey(wa.t)) : 0, false, 'data-act="weighOpen" data-k="waist"'],
    ['l', -24, 76, 'Bước chân', st ? fmtNum(S.steps[st]) : '', '', st ? age(st) : 0, false, `data-act="stepsOpen" data-k="${td}"`]];
}
function bodyBoard() {
  queueMicrotask(hbFill); const l = hbData(), flags = ['bp', 'hr'].map(k => [k, vitNote(k)]).filter(x => x[1]?.[1]);
  return `<div class="hb"><div class="hb-p" aria-hidden="true">${hbUrl ? `<img src="${hbUrl}" alt="">` : heroFlat({ main: [], help: [], cam: 'all', back: false })}</div>${l.map(([s, dx, y, n, v, u, d, bad, a]) => `<button class="hb-i ${s}${v ? '' : ' no'}${bad ? ' bad' : ''}" style="--dx:${dx};top:${y}%" ${a} aria-label="${v ? `${n} ${v}${u}` : 'Ghi ' + n.toLowerCase()}"><span><small>${n}</small>${v ? `<b>${v}${u ? `<small>${u}</small>` : ''}</b>${d > 1 ? `<small>${d} ngày trước</small>` : ''}` : `<b class="hb-a">${ic('plus')}</b>`}</span><i></i></button>`).join('')}</div>
    ${flags.map(([k, n]) => `<button class="hb-w" data-act="vitOpen" data-k="${k}"><b>${VIT[k][0]}</b>${n[0]}</button>`).join('')}
    ${l.every(x => !x[4]) ? `<div class="be">${niu('hi')}<p>Lấy một lần từ app Sức khỏe là đủ gần hết.</p></div><button class="btn primary big" data-act="appleOpen">Lấy từ app Sức khỏe</button>` : ''}`;
}
const pillCards = k => { const l = dosesOf(k), now = hhmm(Date.now()); return l.length ? `<div class="pc">${l.map(d => `<div class="${d.on ? 'on' : ''}"><button class="pc-t" data-act="doseTick" data-id="${esc(d.id)}" data-k="${k}" aria-pressed="${d.on}" aria-label="${esc(d.m.n)}, ${d.t}"><u></u><small class="${!d.on && d.t < now ? 'hl-bad' : ''}">${d.on ? 'Đã uống' : d.t}</small></button><button class="pc-n" data-act="medOpen" data-id="${esc(d.m.id)}">${esc(d.m.n)}${d.m.dose ? `<small>${esc(d.m.dose)}</small>` : ''}</button></div>`).join('')}</div>` : ''; };
function labBar(x) { // where the result sits against the range printed on the paper; none without a range
  if (x.lo == null && x.hi == null) return ''; const lo = x.lo ?? 0, hi = x.hi ?? Math.max(lo * 2, x.v), w = hi - lo || Math.abs(hi) || 1, a = Math.min(lo - w * .35, x.v - w * .1), b = Math.max(hi + w * .35, x.v + w * .1), p = v => Math.max(0, Math.min(100, (v - a) / (b - a) * 100)).toFixed(1);
  return `<i class="lab-b${labBad(x) ? ' bad' : ''}" style="--a:${x.lo == null ? 0 : p(lo)}%;--b:${x.hi == null ? 100 : p(hi)}%" aria-hidden="true"><u style="left:${p(x.v)}%"></u></i>`;
}
const labRow = n => { const x = labOf(n).pop(); return `<button class="lab-r" data-act="labOpen" data-n="${esc(n)}"><span class="grow">${esc(n)}<small${labBad(x) ? ' class="hl-bad"' : ''}>${labBad(x) ? labFlag(x) : fmtDate(dayStart(x.d))}</small></span><b>${fmtNum(x.v)}</b>${labBar(x)}</button>`; };

const boardActs = {
  boardDay: d => { boardDay = d.k === dayKey() ? null : d.k; render(); },
  boardTry: d => { const e = $('#qkIn'); if (!e) return; e.value = d.v; e.focus(); e.dispatchEvent(new Event('input', { bubbles: true })); },
};
