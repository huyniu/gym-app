// The measuring instruments: one style for every chart, the 24-hour strip of a day, the dial of the rest timer.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* ---------- charts ---------- */
// A round step so that about three lines cover the range
function niceStep(r) { const p = 10 ** Math.floor(Math.log10(r / 3)), m = r / 3 / p; return p * (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10); }
const labNum = v => fmtNum(Math.round(v * 100) / 100), dMon = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
// opts: unit; t: times of the points (true distances between them); avg: a second, quieter line; band: [from, to, name] target zone;
// next: { t, v, pm } prediction, dashed; open: the last value is not final yet; bars + sub: columns, sub = the part on top;
// lo / hi: fixed ends of the scale; fmt: own text for a value; diff: false hides the change; at: 'next' shows the prediction first
// How far back the charts of the body and of a lift go. Offered only when there is something older than three months to see
let chartSpan = 'q'; const SPANS = [['q', '3 tháng', 92], ['y', '1 năm', 366], ['a', 'Tất cả', Infinity]];
function spanCut(l) { // l: rows with t, oldest first → { rows, seg: the buttons, far: more than three months on screen }
  const cut = d => l.filter(x => x.t >= Date.now() - d * 864e5), old = l.length > 2 && cut(92).length < l.length; if (!old) return { rows: l, seg: '', far: false };
  const have = SPANS.filter(([k, , d], i) => !i || cut(SPANS[i - 1][2]).length < l.length), on = have.some(q => q[0] === chartSpan) ? chartSpan : have[have.length - 1][0], r = cut(SPANS.find(q => q[0] === on)[2]);
  return { rows: r.length > 1 ? r : l.slice(-2), far: on !== 'q', seg: `<div class="spn">${have.map(([k, n]) => `<button class="${on === k ? 'on' : ''}" aria-pressed="${on === k}" data-act="chartSpan" data-v="${k}">${n}</button>`).join('')}</div>` };
}
// Many points as at most 60, each for an equal stretch of time: its mean or its best. The newest value stays as it is
function spanThin(l, key, best) {
  if (l.length <= 60) return l.map(x => ({ t: x.t, v: x[key] })); const z = l[l.length - 1], t0 = l[0].t, w = (z.t - t0) / 59 || 1, g = [];
  for (const x of l.slice(0, -1)) (g[Math.min(58, Math.floor((x.t - t0) / w))] ||= []).push(x);
  return [...g.filter(Boolean).map(q => ({ t: q[q.length - 1].t, v: best ? Math.max(...q.map(x => x[key])) : q.reduce((a, x) => a + x[key], 0) / q.length })), { t: z.t, v: z[key] }];
}
const spanDay = (t, l) => l.length > 1 && l[l.length - 1].t - l[0].t > 330 * 864e5 ? new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric', year: '2-digit' }) : dMon(t);
function chart(vals, labels, opts = {}) {
  if (!vals.length) return '';
  const { t, avg, band, next, open, bars, sub, unit = '', fmt } = opts, n = vals.length, W = 320, H = 168, T = 10, B = H - 24;
  const all = [...vals, ...(avg || []).filter(v => v != null), ...(next ? [next.v - next.pm, next.v + next.pm] : []), ...(bars ? [0] : [])];
  let mn = opts.lo ?? Math.min(...all), mx = opts.hi ?? Math.max(...all, ...(bars && band ? [band[0] * 1.1] : [])); if (mx - mn < 1e-9) { const e = Math.max(1, Math.abs(mx) * .05); mn -= e; mx += e; }
  const st = niceStep(mx - mn); mn = opts.lo ?? Math.floor(mn / st + 1e-9) * st; mx = opts.hi ?? Math.ceil(mx / st - 1e-9) * st;
  const ticks = []; for (let v = mn; v <= mx + st * .01 && ticks.length < 40; v += st) ticks.push(Math.round(v * 1000) / 1000);
  const R = W - Math.max(...ticks.map(v => labNum(v).length)) * 6.2 - 8, L = 7, t0 = t?.[0], t1 = next ? next.t : t?.[n - 1], bw = (R - L) / n;
  const x = i => bars ? L + (i + .5) * bw : n === 1 && !next ? (L + R) / 2 : t && t1 > t0 ? L + (t[i] - t0) / (t1 - t0) * (R - L) : L + i * (R - L) / Math.max(1, n - 1);
  const y = v => B - (Math.max(mn, Math.min(mx, v)) - mn) / (mx - mn) * (B - T), f = v => v.toFixed(1), id = 'cg' + (++chartN);
  const pts = vals.map((v, i) => [x(i), y(v)]), solid = open && n > 2 ? pts.slice(0, -1) : pts, line = bars ? '' : smoothPath(solid), end = pts[n - 1];
  const diff = v => opts.diff === false || n < 2 ? '' : fmtSigned(v - vals[0]) + unit;
  const data = vals.map((v, i) => [+f(x(i)), +f(y(v)), (labels[i] || '') + (open && i === n - 1 ? ', chưa hết' : ''), fmt ? fmt(v, i) : labNum(v), fmt ? '' : unit, i ? diff(v) : '']);
  if (next) data.push([R, +f(y(next.v)), 'Dự đoán ' + dMon(next.t), labNum(next.v), `± ${labNum(next.pm)}${unit}`, diff(next.v)]);
  const home = next && opts.at !== 'next' ? n - 1 : data.length - 1, h = data[home], ax = (v, a, tx) => `<text x="${f(v)}" y="${H - 4}" text-anchor="${a}">${esc(tx)}</text>`;
  const leg = [avg ? '<i class="av"></i>Trung bình 7 lần' : '', band ? `<i class="bd"></i>${esc(band[2])}` : '', next ? '<i class="nx"></i>Dự đoán' : '', sub?.some(Boolean) ? '<i class="nap"></i>Ngủ trưa' : ''].filter(Boolean);
  return `<div class="chart-wrap lab"><div class="lab-h">${labHead(h)}</div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ, ${esc(h[2])}: ${esc(h[3] + h[4])}" data-home="${home}" data-pts='${esc(JSON.stringify(data))}'>
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d82ff" stop-opacity=".2"/><stop offset="1" stop-color="#3d82ff" stop-opacity="0"/></linearGradient></defs>
    ${band ? `<rect class="lab-b" x="${L}" width="${f(R - L)}" y="${f(y(band[1]))}" height="${f(Math.max(0, y(band[0]) - y(band[1])))}"/><path class="lab-bl" d="M${L} ${f(y(band[0]))}H${f(R)}"/>` : ''}
    <path class="lab-g" d="${ticks.map(v => `M${L} ${f(y(v))}H${f(R + 3)}`).join('')}"/>${ticks.map(v => `<text x="${W}" y="${f(y(v) + 3.6)}" text-anchor="end">${labNum(v)}</text>`).join('')}
    ${bars ? vals.map((v, i) => { const s = sub?.[i] || 0, w = Math.max(3, Math.min(12, bw - 5)); return (v - s > 0 ? `<rect class="ch-bar" x="${f(x(i) - w / 2)}" width="${f(w)}" y="${f(y(v - s))}" height="${f(B - y(v - s))}" rx="1.5"/>` : '') + (s ? `<rect class="ch-bar nap" x="${f(x(i) - w / 2)}" width="${f(w)}" y="${f(y(v))}" height="${f(y(v - s) - y(v))}" rx="1.5"/>` : ''); }).join('')
      : `<path class="lab-x" d="${pts.map(p => `M${f(p[0])} ${B}v4`).join('')}"/>
    ${solid.length > 1 ? `<path class="ch-area" d="${line}L${f(solid[solid.length - 1][0])},${B}L${f(solid[0][0])},${B}Z" fill="url(#${id})"/>` : ''}
    ${next ? `<path class="lab-fan" d="M${f(end[0])} ${f(end[1])}L${f(R)} ${f(y(next.v + next.pm))}V${f(y(next.v - next.pm))}Z"/><path class="lab-nx" d="M${f(end[0])} ${f(end[1])}L${f(R)} ${f(y(next.v))}"/><circle class="lab-o" cx="${f(R)}" cy="${f(y(next.v))}" r="3.5"/>` : ''}
    ${solid !== pts ? `<path class="lab-nx" d="M${f(pts[n - 2][0])} ${f(pts[n - 2][1])}L${f(end[0])} ${f(end[1])}"/>` : ''}
    ${avg ? `<path class="lab-av" d="${smoothPath(avg.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean))}"/>` : ''}
    <path class="ch-line" d="${line}" pathLength="1"/>${n > 20 ? '' : `<path class="lab-d" d="${pts.map(p => `M${f(p[0])} ${f(p[1])}h.01`).join('')}"/>`}<circle class="${solid !== pts ? 'lab-o' : 'lab-e'}" cx="${f(end[0])}" cy="${f(end[1])}" r="4"/>`}
    <g class="ch-scrub" display="none"><line y1="${T - 4}" y2="${B + 4}"/><circle r="5"/></g>
    ${ax(bars ? x(0) - bw / 2 + 2 : L, 'start', labels[0] || '')}${next ? ax(R, 'end', dMon(next.t)) : n > 1 ? ax(R, 'end', labels[n - 1] || '') : ''}
  </svg>${leg.length ? `<div class="lab-l">${leg.map(l => `<span>${l}</span>`).join('')}</div>` : ''}</div>`;
}
const labHead = ([, , l, v, u, d]) => `<b>${esc(v)}<small>${esc(u)}</small></b><span>${esc(l)}${d ? `<em>${esc(d)}</em>` : ''}</span>`;
// Where a lift is going: a straight line through the last ten weeks, at most 2% a week, two weeks ahead
function liftNext(ps, key) {
  const W = 7 * 864e5, last = ps[ps.length - 1], l = ps.filter(p => p[key] > 0 && p.t > last.t - 70 * 864e5).map(p => [(p.t - last.t) / W, p[key]]);
  if (l.length < 4 || l[0][0] > -1.4 || Date.now() - last.t > 21 * 864e5) return null;
  const f = fitLine(l), cur = last[key], k = Math.max(-.02 * cur, Math.min(.02 * cur, f.k));
  return { t: last.t + 2 * W, v: round1(cur + k * 2), pm: round1(Math.max(cur * .02, Math.min(cur * .1, f.band(2)))) };
}

/* ---------- the 24 hours of a day ---------- */
// Everything with a time on day k, in minutes from midnight: sleep, nap, workouts, meals (dishes close together are one meal)
function dayLine(k) {
  const t0 = dayStart(k), m = t => (t - t0) / 6e4, out = { sleep: [], nap: [], work: [], meals: [] }, sl = S.sleep?.[k], nx = S.sleep?.[addDays(k, 1)];
  if (sl) { const b = hm2m(sl.bed), w = hm2m(sl.wake), l = sl.more || []; if (!(b < w && l.some(x => hm2m(x.s) < b))) out.sleep.push([b < w ? b : 0, w]); for (const x of l) { const a = hm2m(x.s), z = hm2m(x.e); if (z > 0) out.sleep.push([a < z ? a : 0, z]); } }
  if (nx && hm2m(nx.bed) > hm2m(nx.wake)) out.sleep.push([hm2m(nx.bed), 1440]);
  for (const n of napsOf(k)) out.nap.push([hm2m(n.s), Math.max(hm2m(n.s) + 5, hm2m(n.e))]);
  for (const w of trainedOn(k)) out.work.push([m(w.startedAt), Math.min(1440, m(w.endedAt))]);
  if (S.active && k === dayKey(S.active.startedAt)) out.work.push([m(S.active.startedAt), Math.min(1440, m(Date.now()))]);
  for (const f of [...(S.food[k] || [])].sort((a, b) => a.t - b.t)) { const a = Math.max(0, Math.min(1439, m(f.t))), l = out.meals[out.meals.length - 1]; if (l && a - l.to <= 30) { l.to = a; l.kcal += f.kcal; } else out.meals.push({ at: a, to: a, kcal: f.kcal }); }
  out.work.sort((a, b) => a[0] - b[0]);
  // the distances that matter: last meal before the workout, first one after it, last meal before bed
  const g = [], w0 = out.work[0], w1 = out.work[out.work.length - 1], bed = nx ? hm2m(nx.bed) + (hm2m(nx.bed) < 720 ? 1440 : 0) : null, last = out.meals[out.meals.length - 1];
  if (w0) { const b = out.meals.filter(x => x.at <= w0[0]).pop(), a = out.meals.find(x => x.at >= w1[1]); if (b) g.push(['Ăn trước tập', w0[0] - b.to]); if (a) g.push(['Ăn sau tập', a.at - w1[1]]); }
  if (last && bed != null && bed > last.to) g.push(['Bữa cuối tới ngủ', bed - last.to]);
  return { ...out, gaps: g };
}
function dayStrip(k, act = '') {
  const d = dayLine(k); if (!d.meals.length && !d.work.length && !d.sleep.length) return '';
  const p = v => (v / 14.4).toFixed(2), blk = (c, l) => l.map(([a, b]) => `<i class="${c}" style="left:${p(a)}%;width:${p(Math.max(6, b - a))}%"></i>`).join(''), T = v => m2hm(Math.round(v)), now = k === dayKey() ? (Date.now() - dayStart(k)) / 6e4 : null;
  const say = [...d.sleep.map(([a, b]) => `ngủ ${T(a)} đến ${b >= 1440 ? '24:00' : T(b)}`), ...d.nap.map(([a]) => `ngủ trưa ${T(a)}`), ...d.meals.map(x => `ăn ${T(x.at)}`), ...d.work.map(([a, b]) => `tập ${T(a)} đến ${T(b)}`)].join(', ');
  const tag = act ? 'button' : 'div';
  return `<${tag} class="d24" ${act || 'role="img"'} aria-label="24 giờ: ${esc(say)}"><span class="d24-t">${blk('sl', d.sleep)}${blk('sl np', d.nap)}${blk('wk', d.work)}${d.meals.map(x => `<i class="ml" style="left:${p((x.at + x.to) / 2)}%;--z:${Math.round(8 + Math.min(1, x.kcal / 900) * 10)}px"></i>`).join('')}${now != null ? `<i class="nw" style="left:${p(now)}%"></i>` : ''}</span>
    <span class="d24-x">${[0, 6, 12, 18, 24].map(h => `<i style="left:${h / .24}%">${h}</i>`).join('')}</span>
    <span class="d24-l">${[['sl', 'Ngủ', d.sleep], ['ml', 'Ăn', d.meals], ['wk', 'Tập', d.work]].filter(q => q[2].length).map(([c, l]) => `<span><i class="${c}"></i>${l}</span>`).join('')}</span>
    ${d.gaps.length ? `<span class="d24-g">${d.gaps.map(([l, v]) => `<span><b>${v < 60 ? Math.round(v) + ' phút' : fmtHM(v)}</b>${l}</span>`).join('')}</span>` : ''}</${tag}>`;
}

/* ---------- the dial of the rest timer ---------- */
// One tick for a second (two or five when the rest is long). Lit ticks = what is left; the outer mark = the planned rest, when time was added
let dialKey = '';
function dialTicks(from, to, step, total) {
  let d = ''; for (let s = Math.ceil(from / step - 1e-6) * step; s < to - .01; s += step) { const a = s / total * 2 * Math.PI, big = s % (step * 5) === 0, r = big ? 84 : 89, c = Math.sin(a), e = -Math.cos(a); d += `M${(100 + r * c).toFixed(2)} ${(100 + r * e).toFixed(2)}L${(100 + 96 * c).toFixed(2)} ${(100 + 96 * e).toFixed(2)}`; }
  return d;
}
const restDialHtml = () => `<svg class="dial" id="abDial" viewBox="0 0 200 200" aria-hidden="true"><path class="d0"/><path class="d1"/><path class="d2"/><path class="dm" d="M100 -1l-4 -7h8z"/><path class="dh2" d="M100 1V20"/></svg>`;
function restDial() {
  const el = $('#abDial'); if (!el) { dialKey = ''; return; }
  const total = Math.max(1, restTotal), left = Math.max(0, (restEnd - Date.now()) / 1000), gone = Math.max(0, Math.min(total, total - left)), step = total <= 120 ? 1 : total <= 240 ? 2 : 5, plan = S.active?.restPlan || total, q = c => el.querySelector(c);
  if (!q('.d0').getAttribute('d') || el._t !== total) { el._t = total; el._s = null; q('.d0').setAttribute('d', dialTicks(0, total, step, total)); q('.dm').style.transform = `rotate(${plan < total ? plan / total * 360 : 0}deg)`; }
  const s = Math.ceil(gone); if (el._s !== s) { el._s = s; const hot = Math.max(0, total - 10); q('.d1').setAttribute('d', s < hot ? dialTicks(s, hot, step, total) : ''); q('.d2').setAttribute('d', dialTicks(Math.max(s, hot), total, step, total)); }
  q('.dh2').style.transform = `rotate(${(gone / total * 360).toFixed(2)}deg)`;
}

/* ---------- the scan of the recovery page ---------- */
// Once a day, the first time the body is on screen: a line of light runs from head to foot and the colours come up behind it
function recScan(fig, cv, grey) {
  if (S.scanShown === dayKey() || niuStill() || document.hidden) return 0;
  S.scanShown = dayKey(); save(); const c = document.createElement('canvas'), bar = document.createElement('i'), D = 1150, o = { duration: D, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' };
  c.width = cv.width; c.height = cv.height; c.className = 'rc-cv rc-gr'; c.getContext('2d').putImageData(grey(), 0, 0); c.style.left = cv.offsetLeft + 'px'; c.style.top = cv.offsetTop + 'px'; bar.className = 'rc-ln'; bar.style.left = cv.offsetLeft - 14 + 'px'; bar.style.width = cv.offsetWidth + 28 + 'px'; bar.style.top = cv.offsetTop + 'px';
  fig.append(c, bar); c.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], o).onfinish = () => { c.remove(); bar.remove(); };
  bar.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .06 }, { opacity: 1, offset: .92 }, { transform: `translateY(${cv.offsetHeight}px)`, opacity: 0 }], o);
  return D / 1000;
}

/* ---------- 12 weeks under the body of the recovery page ---------- */
// One bar per week: how many muscles got enough sets, or the sets of the muscle that was tapped. A finger that slides
// over the bars colours the body for the week under it; between two weeks the colours blend
const TW_N = 12;
const twWeeks = () => Array.from({ length: TW_N }, (_, i) => weekStart() - (TW_N - 1 - i) * 7 * 864e5);
const twDay = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; };
function weekStrip(ws) {
  const l = twWeeks(), first = S.workouts.length ? weekStart(Math.min(...S.workouts.map(w => w.startedAt))) : Infinity; if (first >= l[TW_N - 1]) return ''; // nothing to compare yet
  const sel = recSel, all = l.map(weekSubs), v = all.map(x => sel ? x[sel].n : SUB_KEYS.filter(k => x[k].n >= SUBS[k][3]).length), min = sel ? SUBS[sel][3] : 32, mx = Math.max(min, ...v), on = Math.max(0, l.indexOf(ws)), px = n => Math.round(n / mx * 56);
  return `<div class="tw"><p><b>${sel ? SUBS[sel][1] : 'Số cơ tập đủ'}</b><em>${sel ? `${subNum(v[on])} hiệp, cần ${min}` : `${v[on]}/32 cơ`}</em></p>
    <div class="tw-b" style="--p:${on}" role="slider" tabindex="0" aria-label="Tuần" aria-valuemin="1" aria-valuemax="${TW_N}" aria-valuenow="${on + 1}" aria-valuetext="Tuần ${twDay(l[on])}, ${sel ? subNum(v[on]) + ' hiệp' : v[on] + ' trên 32 cơ'}">${v.map((n, i) => `<i class="${i === on ? 'on' : ''}${!all[i] || SUB_KEYS.some(k => all[i][k].n) || l[i] < first || i === TW_N - 1 ? '' : ' z'}" style="height:${l[i] < first ? 0 : Math.max(3, px(n))}px"></i>`).join('')}${sel ? `<u style="bottom:${px(min)}px"></u>` : ''}<span class="tw-k"></span></div>
    <div class="tw-l" aria-hidden="true">${l.map((t, i) => `<span class="${i === on ? 'on' : ''}">${i === on || (i % 2 && Math.abs(i - on) > 1) ? twDay(t) : ''}</span>`).join('')}</div></div>`;
}
// the same bars for the next 88 hours: how many muscles are ready, or how far the chosen one has recovered
function aheadStrip() {
  const near = recNear(), sims = recSim ? planAhead(9) : [], t = Array.from({ length: TW_N }, (_, i) => recTime(i) || Date.now()), all = t.map(x => subRecovery(x, [...near, ...sims.filter(w => w.endedAt <= x)])); if (!recSim && SUB_KEYS.every(k => all[0][k].pct >= 85)) return '';
  const sel = recSel, v = all.map(x => sel ? x[sel].pct : SUB_KEYS.filter(k => x[k].pct >= 85).length), mx = sel ? 100 : 32, on = recIn, px = n => Math.round(n / mx * 56), day = i => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(t[i]).getDay()], txt = sel ? v[on] + '%' : `${v[on]}/32 cơ`;
  return `<div class="tw"><p><b>${recSim ? `Trước ${esc(plainName(recSim.n))}, ${recWhen(recSim.t)}` : on ? 'Nếu nghỉ tới ' + recWhen(t[on]) : 'Bây giờ'}</b><em>${txt}</em></p>
    <div class="tw-b" style="--p:${on}" role="slider" tabindex="0" aria-label="Xem trước" aria-valuemin="1" aria-valuemax="${TW_N}" aria-valuenow="${on + 1}" aria-valuetext="${on ? recWhen(t[on]) : 'Bây giờ'}, ${txt}">${v.map((n, i) => `<i class="${i === on ? 'on' : ''}" style="height:${Math.max(3, px(n))}px"></i>`).join('')}<span class="tw-k"></span></div>
    <div class="tw-l" aria-hidden="true">${t.map((x, i) => `<span class="${i === on ? 'on' : ''}">${i === on ? (i ? new Date(x).getHours() + 'h' : 'Giờ') : i && day(i) !== day(i - 1) && Math.abs(i - on) > 1 ? day(i) : ''}</span>`).join('')}</div></div>`;
}
let twRun = null; // the finger on the bars, or the slide that follows it: { p: place 0–11, at: week shown, lv: the state of every muscle per week }
function twPaint(p) { // colours for a place between two weeks. Close to a week its own colours stand still
  const a = Math.floor(p), b = Math.min(TW_N - 1, a + 1), f = Math.max(0, Math.min(1, (p - a - .2) / .6)), cv = document.querySelector('.rc-cv'), mixed = {};
  document.querySelector('.tw-b')?.style.setProperty('--p', p.toFixed(3)); const lv = twRun.lv; // the living 3D body
  if (document.querySelector('.rc-fig.alive')) { liveTint(k => [REC_COL[lv[a][k]], REC_COL[lv[b][k]], f]); return; }
  if (!cv || !recMaps) { document.querySelectorAll('.rc-svg .rc-m').forEach(g => g.setAttribute('fill', REC_COL[lv[Math.round(p)][g.dataset.k]])); return; }
  const lut = k => { const x = lv[a][k], y = lv[b][k]; if (x === y || !f) return recLut(REC_COL[x]); return mixed[x + '' + y] ||= recLut(REC_COL[x]).map((c, i) => { const d = recLut(REC_COL[y])[i]; return c.map((v, j) => v + (d[j] - v) * f); }); };
  cv.getContext('2d').putImageData(recFill(lut, recSel), 0, 0);
}
function twTexts(i) { // title, counts and the line of the muscle for another week, without touching the body or the finger
  if (i === twRun.at) return; twRun.at = i; if (recMode === 'rec') recIn = i; else { const ws = twWeeks()[i]; setsWeek = ws >= weekStart() ? null : ws; }
  const t = document.createElement('template'); t.innerHTML = recMode === 'rec' ? viewRecReady() : viewRecSets();
  for (const q of ['.rc h1', '.rc-lg', '.tw p', '.tw-l', '.rc-tip', '.rc-kv']) { const a = document.querySelector(q), b = t.content.querySelector(q); if (a && b) a.innerHTML = b.innerHTML; }
  document.querySelectorAll('.tw-b i').forEach((e, k) => e.classList.toggle('on', k === i)); try { navigator.vibrate?.(4); } catch (e) { /* not supported */ }
}
function twStart() {
  recSim = null; const soon = recMode === 'rec', near = soon ? recNear() : null, l = soon ? Array.from({ length: TW_N }, (_, i) => subRecovery(recTime(i), near)) : twWeeks().map(weekSubs), on = soon ? recIn : Math.max(0, twWeeks().indexOf(setsWeek ?? weekStart()));
  twRun = { p: on, at: on, lv: l.map(x => Object.fromEntries(SUB_KEYS.map(k => [k, soon ? subRecLv(x[k].pct) : subSetLv(x[k].n, SUBS[k][3])]))) }; document.querySelector('.rc-fig')?.classList.add('drag'); }
function twGo(to) { // slides to a week and stays there
  if (!twRun) twStart(); const run = twRun, from = run.p, t0 = performance.now(), D = niuStill() ? 0 : Math.min(700, 180 + Math.abs(to - from) * 90);
  const step = now => { if (twRun !== run || !document.querySelector('.tw-b')) return; const k = D ? Math.min(1, Math.max(0, now - t0) / D) : 1; run.p = from + (to - from) * (1 - (1 - k) ** 3); twPaint(run.p); twTexts(Math.round(run.p)); if (k < 1) requestAnimationFrame(step); else { twRun = null; render(); } };
  D ? requestAnimationFrame(step) : step(t0);
}
(() => {
  let run = null, ask = 0;
  const place = e => { const r = run.b.getBoundingClientRect(); return Math.max(0, Math.min(TW_N - 1, (e.clientX - r.left + 2.5) / (r.width + 5) * TW_N - .5)); };
  document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.tw')?.querySelector('.tw-b'); if (b && e.isPrimary) run = { b, id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
  document.addEventListener('pointermove', e => {
    if (!run || e.pointerId !== run.id) return;
    if (!run.on) { const dx = Math.abs(e.clientX - run.x), dy = Math.abs(e.clientY - run.y); if (dy > 10 && dy > dx) { run = null; return; } if (dx < 6) return; run.on = true; twStart(); try { run.b.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ } }
    if (!twRun) return; twRun.p = place(e); if (ask) return; // at most one picture per frame
    ask = requestAnimationFrame(() => { ask = 0; if (!twRun || !document.querySelector('.tw-b')) return; twPaint(twRun.p); twTexts(Math.round(twRun.p)); });
  });
  const end = tap => e => { if (!run || e.pointerId !== run.id) return; const r = run, to = Math.round(place(e)); run = null; if (r.on) twGo(Math.round(twRun?.p ?? to)); else if (tap && r.b.isConnected) twGo(to); };
  document.addEventListener('pointerup', end(true)); document.addEventListener('pointercancel', end(false));
  document.addEventListener('keydown', e => { const b = e.target.closest?.('.tw-b'), d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!b || !d) return; e.preventDefault(); const to = +b.getAttribute('aria-valuenow') - 1 + d; if (to >= 0 && to < TW_N) { twGo(to); setTimeout(() => document.querySelector('.tw-b')?.focus({ preventScroll: true }), 760); } });
})();

/* ---------- tiles of the page "Thêm" ---------- */
// Each tile opens a page and already shows its latest number with a small picture of the data
const tileUp = '<span class="tl-g" aria-hidden="true">' + ic('chev') + '</span>';
const tileKg = v => v >= 1000 ? [fmtNum(Math.round(v / 100) / 10), 'tấn'] : [fmtNum(Math.round(v)), 'kg'];
const TILE_IC = { 'Giấc ngủ': 'moon', 'Bước chân': 'foot', 'Lịch sử': 'calendar', 'Tiến độ': 'up', 'Cơ thể': 'scale', 'Thư viện': 'barbell' };
function tile(act, name, num, unit, foot, pic = '', cls = '') {
  return `<button class="tl ${cls}" ${act}><span class="tl-h"><span>${TILE_IC[name] ? ic(TILE_IC[name]) : ''}${name}</span>${tileUp}</span><b class="tl-n${num === '' ? ' no' : ''}">${num === '' ? 'Chưa có' : num}${unit ? `<small>${unit}</small>` : ''}</b>${pic}<span class="tl-f">${foot}</span></button>`;
}
function tileLine(v, t) { // the last point is marked; points stand at their true distance in time
  if (v.length < 2) return '<span class="tl-p"></span>';
  const mn = Math.min(...v), r = Math.max(...v) - mn, t0 = t[0], tr = t[t.length - 1] - t0 || 1, p = v.map((y, i) => [4 + (t[i] - t0) / tr * 122, r ? 36 - (y - mn) / r * 30 : 21]), e = p[p.length - 1];
  return `<svg class="tl-p" viewBox="0 0 132 42" aria-hidden="true"><path d="${smoothPath(p)}"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="4"/></svg>`;
}
// Every lift with where it is going. Last 8 weeks: the best of the newest three sessions against the best before them.
// k: up (0.5% above), down (3% below), flat, new (under 4 sessions), old (not trained in 8 weeks), cardio. u: unit of the numbers. Light sessions are left out
function liftTrends() {
  const from = Date.now() - 56 * 864e5, by = {}, cut = repCuts(Infinity, true), top = l => Math.max(...l.map(x => x.v));
  for (const w of [...S.workouts].sort((a, b) => a.startedAt - b.startedAt)) { // of the older workouts only the latest one of each lift is needed
    const x = { t: w.startedAt, easy: w.startedAt >= from && easyDay(w) }; for (const n of new Set(w.exercises.map(e => e.name))) { const y = { ...x, w }; if (x.t < from) by[n] = [y]; else (by[n] ||= []).push(y); } }
  return Object.entries(by).map(([n, all]) => {
    for (const y of all) y.s = y.w.exercises.filter(e => e.name === n).flatMap(e => workSets(e.sets));
    const near = all.filter(x => x.t >= from), full = near.filter(x => !x.easy), l = full.length ? full : near.length ? near : all.slice(-1), cardio = isCardio(n), timed = isTimed(n), kg = !cardio && !timed && l.some(x => x.s.some(s => e1rm(num(s.w), num(s.r)) > 0));
    const val = x => cardio ? x.s.reduce((a, s) => a + num(s.r), 0) : Math.max(0, ...x.s.map(s => kg ? kgShow(n, e1rm(num(s.w), num(s.r))) : num(s.r)));
    const p = l.map(x => ({ t: x.t, v: val(x) })).filter(x => x.v > 0); if (!p.length) return null;
    const o = { n, p, u: cardio ? 'phút' : timed ? 'giây' : kg ? wUnit(n) : 'rep', now: p[p.length - 1].v, r: 0, d: 0, stay: 0 }; if (!near.length) return { ...o, k: 'old' }; if (cardio) return { ...o, k: 'cardio' }; if (p.length < 4) return { ...o, k: 'new' };
    const a = top(p.slice(-3)), b = top(p.slice(0, -3)), m = Math.max(a, b); o.r = a / b - 1;
    if (o.r < .005 && kg && cut[n] > p[0].t) { // lighter for more reps: judged by the sessions since
      const q = p.filter(x => x.t >= cut[n]); if (q.length < 4) return { ...o, r: 0, k: 'new', re: true };
      const c = top(q.slice(-3)), d = top(q.slice(0, -3)), h = Math.max(c, d), z = { ...o, p: q, r: c / d - 1 };
      return z.r >= .005 ? { ...z, k: 'up', d: c - q[0].v } : z.r < -.03 ? { ...z, k: 'down', d: o.now - h } : { ...z, k: 'flat', stay: q.length - 1 - q.findIndex(x => x.v >= h * .99) };
    }
    return o.r >= .005 ? { ...o, k: 'up', d: a - p[0].v } : o.r < -.03 ? { ...o, k: 'down', d: o.now - m } : { ...o, k: 'flat', stay: p.length - 1 - p.findIndex(x => x.v >= m * .99) };
  }).filter(Boolean);
}
// What to do about a lift that stands still or falls: the next session, and what in the diary may explain it
function liftAdvice(name) {
  const x = liftTrends().find(q => q.n === name); if (!x || (x.k !== 'flat' && x.k !== 'down')) return '';
  let fix = []; const rows = [], head = x.k === 'flat' ? `Đứng yên ${x.stay} buổi` : `Kém lúc cao nhất ${fmtNum(round1(-x.d))} ${x.u}`, pain = painHit(name), kg = v => `${fmtNum(kgShow(name, v))} ${wUnit(name)}`;
  if (pain) rows.push(['Lưu ý', `Đang đau ${esc(pain.area.toLowerCase())}, tập nhẹ là đúng`]);
  else {
    const reps = S.routines.flatMap(r => r.exercises).find(e => e.name === name)?.reps || S.workouts.find(w => w.plan?.some(p => p.name === name))?.plan.find(p => p.name === name).reps, h = reps && weightHint(name, reps);
    if (h && h.w > 0) rows.push(['Buổi sau', h.up ? 'Lên ' + kg(h.w) : h.down ? 'Giảm còn ' + kg(h.w) : `Giữ ${kg(h.w)}, ${h.reps ? `cố ${h.reps} rep` : 'thêm 1 rep'}`]);
    else if (x.u === 'giây') rows.push(['Buổi sau', `Giữ ${fmtNum(x.now + 5)} giây`]);
    else if (x.u === 'rep') rows.push(['Buổi sau', `Cố ${fmtNum(x.now + 1)} rep`]);
    else { const l = lastSets(name) || [], m = Math.max(0, ...l.map(s => num(s.w))), r = Math.max(0, ...l.filter(s => num(s.w) === m).map(s => num(s.r))); if (m && r) rows.push(['Buổi sau', `Giữ ${kg(m)}, cố ${r + 1} rep`]); }
    const why = []; let short = false; const first = Math.min(...S.workouts.map(w => w.startedAt)), wk = [1, 2, 3].map(i => weekStart(weekStart() - i * 7 * 864e5 + 36e5 * 12)).filter(t => t + 7 * 864e5 > first).map(weekSubs), n28 = x.p.filter(p => p.t > Date.now() - 28 * 864e5).length;
    if (wk.length) { const low = Object.entries(exSubs(name)).filter(([, v]) => v === 1).map(([k]) => [k, wk.reduce((a, w) => a + w[k].n, 0) / wk.length]).filter(([k, n]) => n < SUBS[k][3]).sort((a, b) => a[1] / SUBS[a[0]][3] - b[1] / SUBS[b[0]][3])[0]; if (low) short = true, why.push(`${SUBS[low[0]][1]} mới ${subNum(low[1])}/${SUBS[low[0]][3]} hiệp mỗi tuần`); }
    if (n28 < 4) why.push(`Chỉ ${n28} buổi trong 4 tuần`);
    const nights = Array.from({ length: 7 }, (_, i) => S.sleep?.[addDays(dayKey(), -i)]).filter(Boolean), sl = nights.reduce((a, e) => a + sleepMin(e), 0) / nights.length; if (nights.length >= 4 && sl < 390) why.push(`Ngủ trung bình ${fmtHM(sl)}`);
    why.slice(0, 2).forEach((t, i) => rows.push([i ? '' : 'Có thể vì', t]));
    fix = liftFixes(x, short);
    const alt = x.k === 'flat' && x.stay >= 8 && !fix.some(f => f[0] === 'swap') && (liftSwapTo(name) || swapCandidates(name)[0]); if (alt) rows.push(['Hoặc đổi bài', esc(exTitle(alt)), alt]);
  }
  return `<div class="lad ${x.k}"><h2>${head}</h2>${rows.map(([l, t, n]) => n ? `<button data-act="showEx" data-name="${esc(n)}"><span>${l}</span><b>${t}</b>${ic('chev')}</button>` : `<div><span>${l}</span><b>${t}</b></div>`).join('')}${fix.map(([k, t, b], i) => `<div><span>${i ? '' : 'Cách gỡ'}</span><b>${esc(t)}</b><button class="btn" data-act="liftFix" data-k="${k}" data-n="${esc(name)}" aria-label="${b}: ${esc(t)}">${b}</button></div>`).join('')}</div>`;
}
const TREND = { up: 'Đang lên', flat: 'Đứng yên', down: 'Đang tụt' };
const trendBar = c => `<span class="td-b" aria-hidden="true">${Object.keys(TREND).map(k => c[k] ? `<i class="${k}" style="flex:${c[k]}"></i>` : '').join('')}</span>`;
const trendCount = l => Object.fromEntries(Object.keys(TREND).map(k => [k, l.filter(x => x.k === k).length]));
// The progress page before a lift is chosen: all lifts, those that need attention first
function trendRow(x, act = 'progOpen') {
  const d = daysAgo(x.p[0].t), sub = x.k === 'flat' ? x.stay + ' buổi' : x.d ? `${fmtSigned(round1(x.d))} ${x.u}` : x.k === 'old' ? d ? `${d} ngày trước` : 'Hôm nay' : x.re ? 'Đổi rep' : `${x.p.length} buổi`;
  return `<button class="td-r p ${x.k}" data-act="${act}" data-n="${esc(x.n)}"><i class="ph-s">${exThumbSm(x.n)}</i><span>${esc(exTitle(x.n))}</span>${tileLine(x.p.map(q => q.v), x.p.map(q => q.t))}<b>${fmtNum(round1(x.now))}${x.u === 'kg' ? '' : `<i>${x.u}</i>`}<small>${sub}</small></b></button>`;
}
// On top the lift that rises fastest; the others by muscle, groups with lifts that fall or stand still first
const PROG_G = [['Ngực', ['chest']], ['Lưng', ['lats', 'midBack', 'traps', 'lowerBack']], ['Vai', ['frontDelt', 'sideDelt', 'rearDelt']], ['Tay', ['biceps', 'triceps', 'forearms']], ['Chân', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']], ['Bụng', ['abs', 'obliques']]];
function progLead(x) {
  const v = x.p.map(q => q.v), mn = Math.min(...v), r = Math.max(...v) - mn || 1, t0 = x.p[0].t, t1 = x.p[x.p.length - 1].t, P = x.p.map(q => [6 + (q.t - t0) / (t1 - t0 || 1) * 336, 112 - (q.v - mn) / r * 100]), e = P[P.length - 1], d = smoothPath(P), dm = t => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  return `<button class="td-x" data-act="progOpen" data-n="${esc(x.n)}"><small>Lên nhanh nhất</small><strong>${esc(exTitle(x.n))}</strong><span class="td-xn"><b>${fmtNum(round1(x.now))}</b><span>${x.u}${['kg', 'lb'].includes(x.u) ? ' 1RM' : ''}</span><em>${fmtSigned(round1(x.d))} ${x.u}, 8 tuần</em></span>
    <svg viewBox="0 0 350 122" aria-hidden="true"><defs><linearGradient id="tdxg" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#3d82ff" stop-opacity=".38"/><stop offset="1" stop-color="#3d82ff" stop-opacity="0"/></linearGradient></defs><path d="${d}L${e[0].toFixed(1)} 122L6 122Z" fill="url(#tdxg)"/><path d="${d}" class="ln"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="6"/></svg><span class="td-xd"><span>${dm(t0)}</span><span>${dm(t1)}</span></span></button>`;
}
let progF = ''; // '', or one of TREND: only those lifts
function progAll() {
  const L = liftTrends(), c = trendCount(L), many = Object.keys(TREND).filter(k => c[k]).length > 1; if (progF && (!many || !c[progF])) progF = '';
  const g = k => L.filter(x => x.k === k), row = x => trendRow(x), late = (a, b) => b.p[b.p.length - 1].t - a.p[a.p.length - 1].t, old = g('old').sort(late), best = g('up').sort((a, b) => b.r - a.r)[0];
  const sec = (k, name, cap) => { const l = g(k).sort(late); return l.length ? `<h2>${name}<span>${cap}</span></h2>${l.map(row).join('')}` : ''; };
  const par = n => { const s = Object.entries(exSubs(n) || {}).sort((a, b) => b[1] - a[1])[0]; return s ? SUBS[s[0]][2] : ''; }, rank = { down: 0, flat: 1, up: 2 }, judged = L.filter(x => progF ? x.k === progF : x.k in rank && x !== best), hurt = l => l.reduce((a, x) => a + (x.k === 'down' ? 100 : x.k === 'flat' ? 1 : 0), 0);
  const G = [...PROG_G, ['Khác', ['']]].map(([n, m]) => [n, m, judged.filter(x => m.includes(par(x.n)))]).filter(q => q[2].length).sort((a, b) => hurt(b[2]) - hurt(a[2])), say = l => { const q = trendCount(l); return [['down', 'tụt'], ['flat', 'đứng yên'], ['up', 'lên']].filter(([k]) => q[k]).map(([k, t]) => `${q[k]} ${t}`).join(', '); };
  const title = c.down ? `${c.down} bài đang tụt` : c.flat ? `${c.flat} bài đứng yên` : g('new').length ? `${g('new').length} bài mới tập${g('new').some(x => x.re) ? ' hoặc mới đổi rep' : ''}` : 'Tất cả bài tập';
  return `<div class="td"><div class="td-t">${best ? progLead(best) : `<h1>${title}</h1>`}</div>
    <div class="td-l">${many ? `<div class="seg td-f">${[['', 'Tất cả', c.up + c.flat + c.down], ['down', 'Tụt', c.down], ['flat', 'Đứng', c.flat], ['up', 'Lên', c.up]].map(([k, l, n]) => `<button class="${progF === k ? 'on' : ''}" aria-pressed="${progF === k}" data-act="progFilter" data-v="${k}"${n ? '' : ' disabled'}>${l} ${n}</button>`).join('')}</div>` : ''}${G.map(([n, m, l]) => `<div class="td-g">${m[0] ? figHtml(figSpec(SUB_KEYS.filter(k => m.includes(SUBS[k][2])))) : ''}<h2>${n}</h2><span>${say(l)}</span></div>${l.sort((a, b) => rank[a.k] - rank[b.k] || (a.k === 'down' ? a.r - b.r : a.k === 'flat' ? b.stay - a.stay : b.r - a.r)).map(row).join('')}`).join('')}${progF ? '' : sec('new', g('new').some(x => x.re) ? 'Mới tập, mới đổi rep' : 'Mới tập', '1RM kg, số buổi') + sec('cardio', 'Cardio', 'Lần gần nhất')}
    <div class="fcs">${old.length ? foldCard('pold', 'Lâu chưa tập', old.length + ' bài', old.map(row).join('')) : ''}${weeklyVolumeChart()}</div>${c.up + c.flat + c.down ? `<button class="rk-b" data-act="recUp"><span class="grow">Xem trên cơ thể<small>Cơ nào mạnh lên, cơ nào đang tụt</small></span>${ic('chev')}</button>` : ''}${(s => !s.L.some(x => x.b) ? '' : `<button class="rk-b" data-act="strOpen"><span class="grow">Điểm sức mạnh<small>Squat, đẩy ngực, deadlift so với cân nặng</small></span>${s.dots != null ? `<b>${s.dots}</b>` : ''}${ic('chev')}</button>`)(strengthNow())}${howRow()}<button class="rk-b" data-act="mythsOpen"><span class="grow">Mạng nói có đúng không?<small>${MYTHS.length} lời khuyên hay gặp, đối chiếu nghiên cứu</small></span>${ic('chev')}</button></div></div>`;
}
function weekTile() { // the seven days of this week next to the same days of last week, by weight lifted
  const ws = weekStart(), pw = weekStart(ws - 36e5), day = (s, i) => { const d = new Date(s); d.setDate(d.getDate() + i); return dayKey(d); }, sum = l => l.reduce((a, w) => a + volume(w), 0);
  const cur = Array.from({ length: 7 }, (_, i) => trainedOn(day(ws, i))), old = Array.from({ length: 7 }, (_, i) => trainedOn(day(pw, i))), now = cur.flat(), was = old.flat(), mx = Math.max(1, ...[...cur, ...old].map(sum));
  const goal = weekGoal(ws), mins = Math.round(now.reduce((a, w) => a + (w.endedAt - w.startedAt), 0) / 6e4), [kv, ku] = tileKg(sum(now)), [ov, ou] = tileKg(sum(was)), td = (new Date().getDay() + 6) % 7;
  const bar = (l, c) => `<i class="${c}" style="height:${l.length ? Math.max(4, Math.round(sum(l) / mx * 46)) : 0}px"></i>`;
  return `<button class="tl w" data-act="weekReport"><span class="tl-h">Tuần này${tileUp}</span>
    <span class="tl-3"><span><b class="tl-n">${now.length}${goal ? `<small>/${goal}</small>` : ''}</b>buổi</span><span><b class="tl-n">${kv}<small>${ku}</small></b>đã nâng</span><span><b class="tl-n">${fmtHM(mins)}</b>tập</span></span>
    <span class="tl-w" aria-hidden="true">${cur.map((l, i) => `<span class="${i === td ? 'on' : ''}"><span>${bar(old[i], 'o')}${bar(l, '')}</span>${i < 6 ? 'T' + (i + 2) : 'CN'}</span>`).join('')}</span>${was.length ? `<span class="tl-f"><i class="o"></i>Tuần trước ${was.length} buổi, ${ov} ${ou}</span>` : ''}</button>`;
}
function moreTiles() {
  const lv = meLevel(), ws = weekStart(), days = Array.from({ length: 28 }, (_, i) => { const d = new Date(ws); d.setDate(d.getDate() - 21 + i); return dayKey(d); }), hit = days.map(k => trainedOn(k).length), today = dayKey(), lastW = S.workouts.length ? Math.max(...S.workouts.map(w => w.startedAt)) : 0;
  const dn = lastW ? Math.round((dayStart(today) - dayStart(dayKey(lastW))) / 864e5) : 0, L = liftTrends(), lc = trendCount(L), lj = lc.up + lc.flat + lc.down;
  const bl = bodyLog().filter(b => b.w), b1 = bl[bl.length - 1], bs = b1 ? bl.filter(b => b.t >= b1.t - 30 * 864e5) : [], bd = b1 ? round1(b1.w - bs[0].w) : 0, bAgo = b1 ? daysAgo(b1.t) : 0;
  const seen = []; for (const w of [...S.workouts].sort((a, b) => b.startedAt - a.startedAt)) for (const e of w.exercises) if (!seen.includes(e.name)) seen.push(e.name);
  const lib = allExercises(), done = seen.filter(n => lib.includes(n)).length, pics = [...new Set([...seen, ...lib])].filter(n => exImg(n, 0)).slice(0, 3);
  return `<div class="tls"><button class="tl w me" ${go('profile')}>${meAva('')}<span class="grow"><b>${esc(meName() || 'Hồ sơ')}</b><small>Cấp ${lv.lv}</small><span class="tl-x"><i style="width:${Math.round(Math.max(0, Math.min(1, lv.p)) * 100)}%"></i></span></span>${(st => st == null ? '' : tierBadge(st, 46))(tierBw() ? tierAll(tierMus()) : null)}${tileUp}</button>
    ${liveTiles()}${S.workouts.length ? weekTile() : ''}
    ${tile(go('history'), 'Lịch sử', S.workouts.length ? hit.reduce((a, n) => a + n, 0) : '', S.workouts.length ? 'buổi, 4 tuần' : '', lastW && dn > 2 ? `Lần cuối ${dn} ngày trước` : '', `<span class="tl-p tl-d" aria-hidden="true">${days.map((k, i) => `<i class="${hit[i] ? 'on' : k > today ? 'nx' : ''}${k === today ? ' td' : ''}"></i>`).join('')}</span>`)}
    ${tile(go('progress'), 'Tiến độ', lj ? lc.up : L.length || '', lj ? 'bài đang lên' : L.length ? 'bài' : '', lj ? lc.down ? `${lc.down} bài đang tụt` : lc.flat ? `${lc.flat} bài đứng yên` : '' : L.length ? 'Mới tập' : '', lj ? (b => `${b ? `<span class="tl-b" aria-hidden="true">${exThumbSm(b.n)}<em>${fmtSigned(round1(b.d))}<small> ${b.u}</small></em></span>` : `<span class="tl-p tl-t">${trendBar(lc)}</span>`}`)(L.filter(x => x.k === 'up' && x.d > 0 && exImg(x.n, 0)).sort((a, b) => b.r - a.r)[0]) : '')}
    ${tile(go('body'), 'Cơ thể', b1 ? fmtNum(b1.w) : '', b1 ? 'kg' : '', b1 ? bAgo > 14 ? `Cân ${bAgo} ngày trước` : bs.length > 1 ? `${bd ? fmtSigned(bd) + ' kg' : 'Giữ nguyên'}, ${Math.max(1, Math.round((b1.t - bs[0].t) / 864e5))} ngày` : 'Lần cân đầu' : '', tileLine(bs.map(b => b.w), bs.map(b => b.t)))}
    ${tile(go('library'), 'Thư viện', done || lib.length, done ? `/${lib.length} bài` : 'bài', '', `<span class="tl-p tl-i" aria-hidden="true">${pics.map(exThumbSm).join('')}</span>`)}
    <button class="tl w ai" data-act="coachChat">${niuHead() || `<span class="ti-big">${ic('chat')}</span>`}<b class="grow">HLV AI</b>${tileUp}</button></div>`;
}

/* ---------- how the sets are done: rest, effort, reps, against the studies ----------
   Rest is estimated: time between two ticks of the same exercise minus about 3 seconds per rep. */
function restTook(a, i, j) {
  const ex = a.exercises[i], p = ex.sets[j - 1], ls = a.lastSet; if (!p?.done || p.type === 'w' || ex.ss || isCardio(ex.name) || a.lastMs == null || ls?.i !== i || ls.j !== j - 1) return 0;
  const gap = (activeMs(a) - a.lastMs) / 1000, r = num(ex.sets[j].r), rest = Math.round(gap - (isTimed(ex.name) ? r : Math.min(60, r * 3)));
  return gap >= 25 && rest >= 10 && rest <= 600 ? rest : 0; // ticked together, or a long break: says nothing
}
function howStats(days = 28) {
  const from = Date.now() - days * 864e5, o = { rest: [], rir: [], reps: [] };
  for (const w of S.workouts) if (w.startedAt >= from && !easyDay(w)) for (const e of w.exercises) if (!isCardio(e.name)) for (const s of workSets(e.sets)) {
    if (s.rs) o.rest.push([e.name, s.rs]); if (s.rir != null) o.rir.push([e.name, s.rir]); if (!isTimed(e.name) && num(s.r) > 0) o.reps.push([e.name, num(s.r)]);
  }
  return o;
}
const HOW_MIN = 8; // sets needed before saying anything
function howJudge(o = howStats()) {
  const share = (l, f) => l.filter(x => f(x[1])).length / l.length, mid = l => { const v = l.map(x => x[1]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const often = (l, f) => { const by = {}; for (const [n, v] of l) (by[n] ||= []).push(v); return Object.entries(by).filter(([, v]) => v.length >= 3 && v.filter(f).length * 2 > v.length).sort((a, b) => b[1].length - a[1].length).slice(0, 3).map(x => exTitle(x[0])); };
  const out = {};
  if (o.rest.length >= HOW_MIN) { const m = mid(o.rest), bad = m < 60; out.rest = { m, bad, t: bad ? 'Hơi ngắn. Nghỉ hơn 60 giây có lợi hơn một chút.' : 'Đủ rồi. Nghỉ quá 90 giây không thấy cơ to thêm.', ex: often(o.rest, v => v < 60), l: 'Hay nghỉ ngắn' }; }
  if (o.rir.length >= HOW_MIN) { const p = [0, 1, 2, 3].map(k => share(o.rir, v => k === 3 ? v >= 3 : v === k)), early = p[3] >= .5, all = p[0] >= .6;
    out.rir = { p, bad: early, early, all, t: early ? 'Hay dừng sớm. Cố thêm tới khi còn 1–2 rep thì cơ to tốt hơn.' : all ? 'Hầu như hiệp nào cũng hết sức. Chừa lại 1 rep cũng gần như vậy mà đỡ mệt.' : 'Đúng mức. Phần lớn hiệp dừng gần hết sức.', ex: early ? often(o.rir, v => v >= 3) : [], l: 'Hay dừng sớm' }; }
  if (o.reps.length >= HOW_MIN) { const p = [share(o.reps, v => v <= 7), share(o.reps, v => v > 7 && v <= 15), share(o.reps, v => v > 15)];
    out.reps = { p, bad: false, t: p[0] < .05 ? 'Cơ vẫn to tốt. Muốn sức tối đa lên nhanh hơn thì thêm vài hiệp nặng dưới 8 rep.' : 'Tạ nặng hay nhẹ cơ to như nhau, miễn là gần hết sức. Tạ nặng tăng sức nhiều hơn.' }; }
  return out;
}
/* ---------- is 6–8 reps right for every exercise ----------
   For size any count from about 5 to 30 works near failure, for the calves too. What decides is the next weight up:
   where one step is a big part of the load, the reps fall too far, so those exercises need a wider range. */
const REP_LOW = 8, REP_SMALL = /Lateral Raise|Front Raise|Rear Delt|Reverse Pec Deck|Face Pull|External Rotation|Pull-Apart|Upright Row|Dumbbell Fly|Kickback/;
const REP_ISO = n => REP_SMALL.test(n) || (/Raise|Curl|Extension|Pushdown|Skull|Fly|Pec Deck|Crossover|Kickback|Shrug|Crunch|Adduction|Abduction|Pullover|Straight-Arm/.test(n) && !/Back Extension/.test(n)); // one joint: the big lifts stay at 6–8 unless the next weight is out of reach
function repJump(name) { // → { w, to, left }: the reps left on the next weight for someone who gets 8 with this one
  const l = baseSets(name); if (!l?.length || isBodyEx(name)) return null; const w = Math.max(...l.map(s => s.w)), to = w > 0 ? upPlan(name, w, [6, REP_LOW]).w : 0;
  return to > w ? { w, to, left: Math.max(0, Math.round(30 * (w * (1 + REP_LOW / 30) / to - 1))) } : null;
}
function repTalk() { // the exercises done or planned at 8 reps or fewer that suit a wider range
  const seen = new Map(), from = Date.now() - 28 * 864e5;
  for (const r of S.routines) for (const e of r.exercises) { const q = parseReps(e.reps); if (q && q[1] <= REP_LOW) seen.set(e.name, true); }
  const by = {}; for (const w of S.workouts) if (w.startedAt >= from && !easyDay(w)) for (const e of w.exercises) for (const s of workSets(e.sets)) if (num(s.r) > 0) (by[e.name] ||= []).push(num(s.r));
  for (const [n, v] of Object.entries(by)) if (!seen.has(n) && v.sort((a, b) => a - b)[Math.floor(v.length / 2)] <= REP_LOW) seen.set(n, false);
  const out = []; for (const n of seen.keys()) {
    if (isCardio(n) || isTimed(n) || isBodyEx(n)) continue; const j = repJump(n), u = v => fmtNum(kgShow(n, v)), lift = REP_SMALL.test(n);
    if (j && j.left <= (REP_ISO(n) ? 5 : 2)) out.push({ n, r: j.left <= 2 ? '10–15' : '8–12', plan: seen.get(n), hard: true, t: `${u(j.w)} lên ${u(j.to)} ${wUnit(n)} là thêm ${Math.round((j.to / j.w - 1) * 100)}%, từ 8 rep tụt còn ${j.left ? 'khoảng ' + j.left : 'không tới 1'}` });
    else if (lift) out.push({ n, r: '10–15', plan: seen.get(n), hard: false, t: 'Tạ nhỏ, tay đòn dài, nặng quá thì dễ lấy đà' });
  }
  return out.sort((a, b) => b.hard - a.hard);
}
function openReps() {
  const l = repTalk(), fix = l.filter(x => x.plan).length;
  openSheet(`<div class="sheet-h"><h3>6–8 rep cho mọi bài?</h3><button class="link" data-act="how">Soát cách tập</button></div>
    <p class="hw-t">Ổn để cơ to, miễn là hiệp nào cũng gần hết sức. Chưa thấy nhóm cơ nào bắt buộc phải tạ nhẹ nhiều rep, kể cả bắp chân.</p>
    ${l.length ? `<h4 class="sw-h">Nên nhiều rep hơn</h4>${l.map(x => `<button class="rk-b" data-act="showEx" data-name="${esc(x.n)}"><span class="grow">${esc(exTitle(x.n))}<small>${x.t}${x.hard ? '' : '. Suy luận, chưa có nghiên cứu riêng'}</small></span><b>${x.r}</b></button>`).join('')}${fix ? `<button class="btn primary big mt" data-act="repsFix">Đổi số rep ${fix} bài trong lịch</button>` : ''}` : S.workouts.length || S.routines.length ? '<p class="rk-tip">Không có bài nào của bạn đang tập 8 rep trở xuống mà cần đổi.</p>' : ''}
    <p class="rk-tip">Bài khớp nào đau khi tạ nặng thì cũng nên nhẹ lại, 12–20 rep. Cơ vẫn to như vậy.</p>
    ${foldCard('rpWhy', 'Nghiên cứu đã dùng', '', ['loadnet', 'rm', 'calfload', 'many', 'heavy', 'ache', 'fail'].map(studyRow).join(''))}`);
}
function repsFix() {
  const to = Object.fromEntries(repTalk().filter(x => x.plan).map(x => [x.n, x.r])), was = JSON.stringify(S.routines.map(r => [r.id, r.exercises])); let n = 0;
  for (const r of S.routines) for (const e of r.exercises) { const q = parseReps(e.reps); if (to[e.name] && q && q[1] <= REP_LOW) { e.reps = String(e.reps).replace(/\d+\s*[–-]\s*\d+|\d+/, to[e.name]); n++; } }
  if (!n) return; save(); render(); openReps(); toast('Đã đổi số rep', 8000, () => { for (const [id, ex] of JSON.parse(was)) { const r = S.routines.find(r => r.id === id); if (r) r.exercises = ex; } save(); render(); if (!$('#sheet').hidden) openReps(); });
}
/* ---------- what people say online, against the studies ---------- */
const MYTHS = [ // [what is said, verdict, the answer, studies]
  ['Ép ngực trước để kích hoạt cơ ngực', 'Không đúng', 'Ngực không hoạt động nhiều hơn khi đẩy sau đó, tay sau lại phải gánh thêm. Đẩy trước, ép sau. Các nghiên cứu về ngực còn nhỏ.', ['flyfirst', 'prefly', 'preex']],
  ['Muốn cơ to phải tập 8–12 rep', 'Không đúng', 'Từ khoảng 5 đến 30 rep cơ to như nhau nếu gần hết sức. Tạ nặng tăng sức nhiều hơn.', ['loadnet', 'rm', 'many']],
  ['Bắp chân phải tập thật nhiều rep', 'Không đúng', '6–10 rep và 20–30 rep làm bắp chân to như nhau.', ['calfload']],
  ['Hiệp nào cũng phải tập tới kiệt sức', 'Không cần', 'Cần gần hết sức, nhưng dừng khi còn 1–2 rep cũng gần như vậy mà đỡ mệt.', ['fail', 'failm']],
  ['Nghỉ ngắn thì cơ to hơn', 'Không đúng', 'Nghỉ hơn 60 giây có lợi hơn một chút. Bài lớn cứ nghỉ 2 phút nếu cần để giữ số rep.', ['rest']],
  ['Đau cơ hôm sau mới là tập đủ', 'Không đúng', 'Đau cơ chủ yếu cho biết bạn vừa làm gì lạ. Không đau cơ vẫn to như thường.', ['sore', 'sore2']],
  ['Phải đổi bài liên tục cho cơ bất ngờ', 'Không đúng', 'Đổi liên tục có thể làm kém đi và khó biết mình có tiến bộ không. Giữ bài vài tháng, chỉ đổi khi có lý do.', ['varyx', 'vary']],
  ['Phải uống đạm trong 30 phút sau tập', 'Không cần', 'Đủ đạm trong cả ngày mới quan trọng. Uống trước hay sau buổi tập đều được.', ['window', 'prepost']],
  ['Mỗi cơ phải tập 2–3 buổi một tuần', 'Đúng một phần', 'Quan trọng là tổng số hiệp trong tuần. Chia 2 buổi thường dễ tập đủ hiệp hơn, bản thân số buổi không làm cơ to hơn.', ['freq', 'sets']],
  ['Tập toàn thân 5 buổi tốt hơn chia nhóm cơ', 'Chưa chắc', 'Cùng số hiệp mỗi tuần thì hai cách cho kết quả gần như nhau. Nghiên cứu hay được dẫn ra chỉ có 18 người, và nhóm còn lại tập mỗi cơ đúng 1 buổi một tuần. Chọn lịch bạn theo được lâu.', ['splitfb', 'fb5']],
  ['Lịch 4 buổi được 85% của lịch tốt nhất', 'Điểm tự chấm', 'Chưa thấy nghiên cứu nào đo ra số 85%. Phần đúng là lợi thêm giảm dần: ít buổi hơn mà vẫn đủ hiệp thì vẫn được phần lớn kết quả.', ['sets', 'splitfb']],
  ['Hạ tạ thật chậm thì cơ to hơn', 'Chưa thấy', 'Hạ có kiểm soát là đủ. Cố làm mỗi rep trên 10 giây có vẻ còn kém hơn.', ['slow', 'tempo']],
  ['Tập cardio làm mất cơ', 'Không đúng', 'Tổng hợp mới không thấy cardio làm cơ to ít đi. Một tổng hợp cũ hơn thấy chạy bộ có ảnh hưởng.', ['mix2', 'mix']],
  ['Tập bụng để giảm mỡ bụng', 'Còn tranh cãi', 'Chỉ tập bụng mà không ăn ít đi thì mỡ bụng không giảm. Một nghiên cứu nhỏ thấy giảm thêm chút ít khi tập bụng rất nhiều kèm chạy. Ăn uống vẫn là chính.', ['spot1', 'spot2']],
  ['Giãn cơ trước khi tập cho khỏe', 'Coi chừng', 'Giữ yên một tư thế từ 60 giây trở lên làm giảm sức ngay sau đó. Khởi động bằng tạ nhẹ của chính bài đó, giãn lâu thì để cuối buổi.', ['stretch']],
  ['Squat sâu hại đầu gối', 'Chưa có cơ sở', 'Với gối khỏe thì chưa thấy squat sâu gây hại, và mông to hơn nửa squat. Gối đang đau thì chỉ xuống tới mức không đau và nên hỏi bác sĩ.', ['deepsq', 'depth']],
];
function openMyths() {
  openSheet(`<div class="sheet-h"><h3>Mạng nói có đúng không?</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <p class="rk-tip">Bấm vào từng câu để xem trả lời và nghiên cứu.</p>
    ${MYTHS.map(([q, v, a, s], i) => foldCard('my' + i, q, v, `<p class="hw-t">${a}</p>${s.map(studyRow).join('')}`)).join('')}
    <p class="rk-tip">Nghiên cứu nói về số đông, từng người có thể khác.</p>`);
}
/* ---------- which exercise first ----------
   Size does not care much, strength goes to what is done first. So a small lift that tires the muscle a later big lift needs goes after it. */
const ordBig = n => !REP_ISO(n) && !isCardio(n) && !isTimed(n) && !(getEx(n)?.p || []).some(m => m === 'abs' || m === 'obliques');
function ordList(l) { // → { to: the exercises in the new order, moved: [[small, big]] }
    const moved = [], to = [...l]; if (to.some(e => e.ss)) return { to, moved };
    for (const e of [...l].reverse()) { if (!REP_ISO(e.name)) continue; const p = getEx(e.name)?.p || [], i = to.indexOf(e); let j = -1; to.forEach((b, k) => { if (k > i && ordBig(b.name) && (getEx(b.name)?.p || []).some(m => p.includes(m))) j = k; });
      if (j > 0) { moved.unshift([e.name, to[j].name]); to.splice(i, 1); to.splice(j, 0, e); } }
    return { to, moved };
}
const ordPlan = () => S.routines.map(r => ({ r, ...ordList(r.exercises) })).filter(x => x.moved.length);
// the reps a newly added exercise starts with, and its place: before cardio, else last
const repsFor = n => isCardio(n) ? '' : isTimed(n) ? '30–45' : isBodyEx(n) ? '8–15' : ordBig(n) ? me().exp === 'new' ? '8–12' : '6–8' : '10–15';
function exPut(l, e) { const c = isCardio(e.name) ? -1 : l.findIndex(x => isCardio(x.name)); l.splice(c < 0 ? l.length : c, 0, e); }
function openOrder() {
  const did = (orderedGet() || []).map(([id]) => S.routines.find(r => r.id === id)).filter(Boolean), l = did.length ? [] : ordPlan(), low = t => t[0].toLowerCase() + t.slice(1);
  openSheet(`<div class="sheet-h"><h3>Bài nào trước?</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${did.length ? `<h4 class="sw-h">Thứ tự mới của bạn</h4>${did.map(r => `<div class="rk-b"><span class="grow">${esc(plainName(r.name))}<small>${r.exercises.map((e, i) => `${i + 1}. ${esc(exTitle(e.name))}`).join('<br>')}</small></span></div>`).join('')}<button class="btn primary big mt" data-act="orderedOk">Ổn rồi</button><button class="text-btn" data-act="orderBack">Trả lại thứ tự cũ</button><h4 class="sw-h">Vì sao xếp vậy</h4>` : ''}
    <p class="hw-t">Bài quan trọng nhất với bạn tập đầu buổi, vì bài đầu lên sức nhiều nhất. Cơ to thì thứ tự nào cũng gần như nhau.</p>
    <div class="kv"><div><span>1. Bài lớn</span><b>Đẩy, chèo, kéo xô, squat</b></div><div><span>2. Bài nhỏ</span><b>Ép ngực, dang tay, cuốn tay</b></div><div><span>3. Cuối buổi</span><b>Bụng, cardio</b></div></div>
    <p class="rk-tip">Muốn ưu tiên cơ yếu, ví dụ vai giữa hay tay, thì đưa bài đó lên đầu. Ép ngực trước không làm ngực hoạt động nhiều hơn khi đẩy.</p>
    ${l.length ? `<h4 class="sw-h">Nên xếp lại</h4>${l.map(x => x.moved.map(([a, b]) => `<div class="rk-b"><span class="grow">${esc(exTitle(a))}<small>${esc(plainName(x.r.name))}: để sau ${esc(low(exTitle(b)))}</small></span></div>`).join('')).join('')}<button class="btn primary big mt" data-act="orderFix">Xếp lại ${l.length} buổi</button>` : S.routines.length && !did.length ? '<p class="rk-tip">Lịch của bạn đang xếp đúng kiểu này.</p>' : ''}
    ${foldCard('odWhy', 'Nghiên cứu đã dùng', '', ['eorder', 'flyfirst', 'prefly', 'preex', 'prefull', 'last'].map(studyRow).join(''))}`);
}
function orderFix() {
  const l = ordPlan(), was = l.map(x => [x.r.id, x.r.exercises.map(e => e.name)]); if (!l.length) return;
  for (const x of l) x.r.exercises = x.to; save(); render(); openOrder();
  toast('Đã xếp lại', 6000, () => { orderPut(was); save(); render(); if (!$('#sheet').hidden) openOrder(); });
}
const orderPut = was => { for (const [id, ns] of was) { const r = S.routines.find(r => r.id === id); if (r) { const at = n => { const i = ns.indexOf(n); return i < 0 ? 99 : i; }; r.exercises.sort((a, b) => at(a.name) - at(b.name)); } } };
/* Asked for by the user like the reps: once by itself, for a plan in use before this version. */
const ORDERED = 'gymlog.ordered' + TEST;
const orderedGet = () => { try { const d = JSON.parse(localStorage.getItem(ORDERED)); return d && Array.isArray(d.l) && Date.now() - d.t < 14 * 864e5 ? d.l : null; } catch (e) { return null; } };
function orderAuto() {
  if (!stateReady || S.settings.ordered || S.active || draft || tab !== 'workout' || !$('#sheet').hidden || !S.routines.length || !S.workouts.some(w => w.startedAt < TUNE_DAY)) return false;
  const l = ordPlan(); if (!l.length) { S.settings.ordered = Date.now(); save(); return false; }
  try { localStorage.setItem(ORDERED, JSON.stringify({ t: Date.now(), l: l.map(x => [x.r.id, x.r.exercises.map(e => e.name)]) })); } catch (e) { return false; } // no way back, no change
  for (const x of l) x.r.exercises = x.to; S.settings.ordered = Date.now(); save(); render(); toast(`Đã xếp lại thứ tự bài ${l.length} buổi`, 6000); return true;
}
function orderRow() { const d = orderedGet(); return d ? `<button class="rk-b tn-h" data-act="orderOpen">${ic('check')}<span class="grow">Đã xếp lại thứ tự bài<small>${d.length} buổi, bấm để xem</small></span>${ic('chev')}</button>` : ''; }
function orderBack() { const d = orderedGet(); localStorage.removeItem(ORDERED); if (d) orderPut(d); save(); closeSheet(); render(); toast('Đã trả lại thứ tự cũ'); }
/* ---------- the advice on reps put into the user's own schedule ----------
   Small lifts get a wider range, the others the 6–8 that is really done, and a week without abs gets an exercise for them. Shown first, applied on one tap. */
const REP_SETS = 6; let tuneNo = new Set();
function planTune() { // → [{ id, r, name, from, to, why, add }]
  const talk = new Map(repTalk().map(x => [x.n, x])), from = Date.now() - 28 * 864e5, by = {}, out = [];
  for (const w of S.workouts) if (w.startedAt >= from && !easyDay(w)) for (const e of w.exercises) for (const s of workSets(e.sets)) if (num(s.r) > 0) (by[e.name] ||= []).push(num(s.r));
  for (const r of S.routines) for (const e of r.exercises) {
    if (isCardio(e.name) || isTimed(e.name) || isBodyEx(e.name)) continue;
    const q = parseReps(e.reps), t = talk.get(e.name), v = (by[e.name] || []).sort((a, b) => a - b), mid = v.length >= REP_SETS ? v[Math.floor(v.length / 2)] : 0, put = (to, why) => out.push({ id: r.id + '|' + e.name, r, name: e.name, from: e.reps || '', to, why });
    if (t) { if (!q || q[1] < parseReps(t.r)[1]) put(t.r, t.t); }
    else if (q && q[1] > REP_LOW && mid >= 5 && mid <= REP_LOW) put('6–8', `Bạn đang tập ${mid} rep`);
  }
  if (schedSeq().length && !schedSeq().some(r => r.exercises.some(e => getEx(e.name)?.p.includes('abs')))) { const f = planFix('absU'); if (f && !f.more) out.push({ id: f.r.id + '|+', r: f.r, name: f.name, from: '', to: '3 hiệp, 10–15', why: 'Lịch chưa có bài bụng', add: true }); }
  return out;
}
const tuneKey = l => l.map(x => x.id + x.to).sort().join();
function tuneRow() {
  const d = tunedGet(); if (d) return `<button class="rk-b tn-h" data-act="tunedOpen">${ic('check')}<span class="grow">Đã chỉnh lịch của bạn<small>${d.length} chỗ, bấm để xem</small></span>${ic('chev')}</button>`;
  const l = planTune(); return l.length && S.settings.tuneOff !== tuneKey(l) ? `<button class="rk-b tn-h" data-act="tuneOpen">${ic('bolt')}<span class="grow">Cập nhật lịch của bạn<small>${l.length} thay đổi về số rep${l.some(x => x.add) ? ' và bài bụng' : ''}</small></span>${ic('chev')}</button>` : ''; }
function openTune(keep) {
  if (!keep) tuneNo = new Set(); const l = planTune(), on = l.filter(x => !tuneNo.has(x.id)).length, at = keep ? $('#sheetPanel').scrollTop : 0;
  openSheet(`<div class="sheet-h"><h3>Cập nhật lịch của bạn</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${l.length ? `<p class="rk-tip">Bấm vào dòng nào bạn không muốn đổi.</p>${[...new Set(l.map(x => x.r))].map(r => `<h4 class="sw-h">${esc(plainName(r.name))}</h4>${l.filter(x => x.r === r).map(x => { const y = !tuneNo.has(x.id); return `<button class="rk-b tn-r${y ? '' : ' no'}" data-act="tuneTap" data-id="${esc(x.id)}" aria-pressed="${y}"><i>${y ? ic('check') : ''}</i><span class="grow">${x.add ? 'Thêm ' + esc((t => t[0].toLowerCase() + t.slice(1))(exTitle(x.name))) : esc(exTitle(x.name))}<small>${x.why}</small></span><b>${x.from ? `<s>${esc(x.from)}</s>` : ''}${x.to}</b></button>`; }).join('')}`).join('')}
      <button class="btn primary big mt" data-act="tuneUse" ${on ? '' : 'disabled'}>Cho ${on} thay đổi vào lịch</button><button class="text-btn" data-act="tuneOff">Không cần, ẩn đi</button>` : `<div class="empty">${niu('happy', 'n-e')}Lịch của bạn không cần đổi gì</div>`}`);
  $('#sheetPanel').scrollTop = at;
}
function tunePut(l) { // → what was done, so that each change can be taken back later without touching other edits
  const did = []; for (const x of l) if (x.add) { const c = x.r.exercises.findIndex(e => isCardio(e.name)); x.r.exercises.splice(c < 0 ? x.r.exercises.length : c, 0, { name: x.name, sets: 3, reps: '10–15', rest: 60 }); did.push({ r: x.r.id, n: x.name, to: '10–15', add: 1 }); }
    else { const e = x.r.exercises.find(e => e.name === x.name && (e.reps || '') === x.from); if (!e) continue; e.reps = e.reps ? String(e.reps).replace(/\d+\s*[–-]\s*\d+|\d+/, x.to) : x.to; did.push({ r: x.r.id, n: x.name, from: x.from, to: e.reps }); }
  return did;
}
/* The user asked for it to be done for them: once, for a plan that was in use before this version, when the home page is open and nothing is being edited. */
const TUNED = 'gymlog.tuned' + TEST, TUNE_DAY = Date.parse('2026-12-29T00:00:00+07:00');
const tunedGet = () => { try { const d = JSON.parse(localStorage.getItem(TUNED)); return d && Array.isArray(d.l) && Date.now() - d.t < 14 * 864e5 ? d.l : null; } catch (e) { return null; } };
function tuneAuto() {
  if (!stateReady || S.settings.tuned || S.settings.tuneOff || S.active || draft || tab !== 'workout' || !$('#sheet').hidden || !S.routines.length || !S.workouts.some(w => w.startedAt < TUNE_DAY)) return false;
  const l = planTune(); if (!l.length) { S.settings.tuned = Date.now(); save(); return false; }
  const was = JSON.stringify(S.routines), did = tunePut(l);
  try { localStorage.setItem(TUNED, JSON.stringify({ t: Date.now(), l: did })); } catch (e) { S.routines = JSON.parse(was); return false; } // no way back, no change
  S.settings.tuned = Date.now(); save(); render(); toast(`Đã chỉnh ${did.length} chỗ trong lịch của bạn`, 6000); return true;
}
function openTuned() {
  const l = tunedGet() || [], name = id => plainName(S.routines.find(r => r.id === id)?.name || 'Buổi đã xóa');
  openSheet(`<div class="sheet-h"><h3>Đã chỉnh lịch của bạn</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${[...new Set(l.map(x => x.r))].map(r => `<h4 class="sw-h">${esc(name(r))}</h4>${l.filter(x => x.r === r).map(x => `<div class="rk-b tn-r"><span class="grow">${esc(exTitle(x.n))}${x.add ? '<small>Bài mới, 3 hiệp</small>' : ''}</span><b>${x.from ? `<s>${esc(x.from)}</s>` : ''}${esc(x.to)}</b></div>`).join('')}`).join('')}
    <button class="btn primary big mt" data-act="tunedOk">Ổn rồi</button><button class="text-btn" data-act="tunedBack">Trả lại lịch cũ</button>`);
}
function tunedBack() { // only what was changed here and not edited since
  for (const x of tunedGet() || []) { const ex = S.routines.find(r => r.id === x.r)?.exercises, i = ex ? ex.findIndex(e => e.name === x.n && e.reps === x.to) : -1; if (i < 0) continue; if (x.add) ex.splice(i, 1); else ex[i].reps = x.from; }
  localStorage.removeItem(TUNED); S.settings.tuneOff = tuneKey(planTune()); save(); closeSheet(); render(); toast('Đã trả lại lịch cũ');
}
function tuneUse() {
  const l = planTune().filter(x => !tuneNo.has(x.id)), was = JSON.stringify(S.routines.map(r => [r.id, r.exercises])); if (!l.length) return;
  tunePut(l);
  const left = planTune(); if (left.length) S.settings.tuneOff = tuneKey(left); // what was turned down is not asked again
  save(); closeSheet(); render(); toast(`Đã cho ${l.length} thay đổi vào lịch`, 10000, () => { for (const [id, ex] of JSON.parse(was)) { const r = S.routines.find(r => r.id === id); if (r) r.exercises = ex; } delete S.settings.tuneOff; save(); render(); });
}
function howRow() {
  if (!S.workouts.length) return ''; const j = howJudge(), n = Object.values(j).filter(x => x.bad).length;
  return `<button class="rk-b" data-act="how"><span class="grow">Soát cách tập<small>${!Object.keys(j).length ? 'Chưa đủ số' : n ? n + ' điều nên sửa' : 'Đang ổn'}</small></span>${ic('chev')}</button>`;
}
function openHow() {
  const o = howStats(), j = howJudge(o), bar = (l, v) => `<div class="rk-m"><span>${l}</span><i><u style="width:${(v * 100).toFixed(1)}%"></u></i><b>${Math.round(v * 100)}%</b></div>`;
  const say = x => `<p class="hw-t${x.bad ? ' bad' : ''}">${x.t}</p>${x.ex?.length ? `<p class="rk-tip">${x.l}: ${esc(x.ex.join(', '))}</p>` : ''}`, none = (l, t) => `<p class="rk-tip">${t}${l.length ? ` Mới có ${l.length}/${HOW_MIN} hiệp.` : ''}</p>`;
  openSheet(`<div class="sheet-h"><h3>Soát cách tập</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-tip">4 tuần gần nhất, không tính buổi nhẹ.</p>
    <h4 class="hw-h">Nghỉ giữa hiệp</h4>${j.rest ? `<div class="hw-n"><b>${fmtDur(j.rest.m * 1000)}</b><span>thường nghỉ, ước tính</span></div>${say(j.rest)}` : none(o.rest, 'App bắt đầu đo từ buổi tập tới, bạn cứ đánh dấu từng hiệp ngay khi xong.')}
    <h4 class="hw-h">Gắng sức</h4>${j.rir ? `${RIR.map(([k, l]) => bar(l + (k ? ' rep' : ''), j.rir.p[k])).join('')}${say(j.rir)}` : none(o.rir, 'Xong mỗi hiệp, chọn còn sức mấy rep thì app mới soát được.')}
    <h4 class="hw-h">Số rep mỗi hiệp</h4>${j.reps ? `${[['Tới 7 rep', 0], ['8–15 rep', 1], ['Từ 16 rep', 2]].map(([l, i]) => bar(l, j.reps.p[i])).join('')}${say(j.reps)}` : none(o.reps, 'Tập thêm vài hiệp là có số.')}
    <button class="rk-b" data-act="repsOpen"><span class="grow">6–8 rep cho mọi bài?<small>${(n => n ? `${n} bài nên nhiều rep hơn` : 'Bài nào nên nhiều rep hơn')(repTalk().length)}</small></span>${ic('chev')}</button>
    ${foldCard('hwWhy', 'Nghiên cứu đã dùng', '', ['rest', 'fail', 'failm', 'guess', 'load', 'load2'].map(studyRow).join(''))}`);
}
