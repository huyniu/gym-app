// The year as a story: the living 3D body stands behind every page and shows what the page tells. Month by month it fills with light,
// the camera flies to the muscle and the lift that got the most work, muscles with a record turn gold. The end can be saved as a picture or a 10 second video.
// Loaded before main.js: the home page asks yearCall. The numbers come from wrapStats (js/extra.js). Without 3D a still picture of the body stands there. Classic script: shares the global scope with the other js/*.js files.
function yearSubs(y, q) { // sets of every small muscle, part by part (months of a year, weeks of a month)
  const span = wrapSpan(y, q), m = Array.from({ length: span.n }, subZero), sum = subZero(), gold = new Set();
  for (const w of S.workouts) { if (!span.inY(w.startedAt)) continue; const p = span.at(w.startedAt);
    for (const e of w.exercises) { const n = isCardio(e.name) ? 0 : workSets(e.sets).length; if (!n) continue; const rec = (w.prs || []).includes(e.name);
      for (const [k, v] of Object.entries(exSubs(e.name))) if (k in sum) { m[p][k] += n * v; sum[k] += n * v; if (rec && v === 1) gold.add(k); } } }
  const rank = SUB_KEYS.filter(k => sum[k]).sort((a, b) => sum[b] - sum[a]); return { m, sum, gold, rank, max: rank.length ? sum[rank[0]] : 0 };
}
// how full the body is after `to` parts (may lie between two). A muscle that got little work never fills up
function yearFill(sb, to) {
  const out = {}; for (const k of sb.rank) { let c = 0; for (let i = 0; i < sb.m.length; i++) c += sb.m[i][k] * Math.max(0, Math.min(1, to - i)); out[k] = c / Math.max(sb.sum[k], sb.max * .35); }
  return out;
}
const yearSpan = st => [st.byMonth.findIndex(v => v), st.byMonth.length - [...st.byMonth].reverse().findIndex(v => v)]; // first month with a workout, and the one after the last
const cnt = (v, dec = 0) => `<b class="yr-n" data-to="${v}" data-dec="${dec}">0</b>`; // counts up when its page appears
function wrapSlides(st, sb = yearSubs(st.y, st.q)) { // [what the body shows, the words]
  const fav = st.favs[0], hr = HOUR_VI[st.hour], all = yearFill(sb, sb.m.length), yr = st.q == null, max = Math.max(1, ...st.byMonth), sl = [], most = sb.rank[0], whole = { y: -.05, h: 1.95, a: -.4 }, big = st.vol >= 1000;
  const bars = `<div class="yr-months">${st.byMonth.map((v, i) => `<i style="--h:${Math.round(v / max * 100)}%"><span>${i + 1}</span></i>`).join('')}</div>`, li = (l, v, c = '') => `<div class="yr-r ${c}"><span>${l}</span><b>${v}</b></div>`;
  sl.push([{ lit: all, cam: { ...whole, h: 1.2, y: .28 } }, yr ? `<small>Một năm của bạn</small><div class="yr-year">${st.y}</div>` : `<small>Tháng</small><div class="yr-year">${st.q % 12 + 1}</div>`]);
  sl.push([{ lit: {}, months: true, cam: whole, spin: true }, `<small class="yr-mo">${st.part} 1</small>${cnt(st.n)}<p>buổi, ${fmtNum(st.hours)} giờ tập</p>${bars}`]);
  sl.push([{ lit: all, cam: { ...whole, a: Math.PI - .4 }, spin: true }, `<small>Bạn đã nâng</small>${cnt(big ? Math.round(st.vol / 100) / 10 : st.vol, big ? 1 : 0)}<p>${big ? 'tấn' : 'kg'}${st.vol >= 4000 ? `, bằng ${fmtNum(Math.round(st.vol / 4000))} con voi châu Á` : ''}</p>${li('Hiệp', fmtNum(st.nSets))}${li('Rep', fmtNum(st.reps))}`]);
  if (most) sl.push([{ lit: { [most]: 1 }, sub: most }, `<small>Cơ được chăm nhất</small><h2>${SUBS[most][1]}</h2><p>${subNum(sb.sum[most])} hiệp</p>${sb.rank.slice(1, 3).map(k => li(SUBS[k][1], subNum(sb.sum[k]))).join('')}`]);
  if (fav) { const on = exSubs(fav[0]) || {}; sl.push([{ lit: Object.fromEntries(Object.entries(on).map(([k, v]) => [k, v === 1 ? 1 : .4])), ex: fav[0] }, `<small>${yr ? 'Bài ruột' : 'Tập nhiều nhất'}</small><h2>${esc(exTitle(fav[0]))}</h2><p>${fmtNum(fav[1])} hiệp</p>${st.favs.slice(1).map(f => li(esc(exTitle(f[0])), fmtNum(f[1]))).join('')}`]); }
  if (!yr) { const c = monthAgainst(st); if (c) sl.push([{ lit: all, cam: { y: .3, h: 1.05, a: Math.PI + .45 } }, `<small>${c.title}</small>${c.rows.map(([l, v, up]) => li(l, v, up ? 'blue' : '')).join('')}`]); }
  else sl.push([{ lit: all, cam: { y: .3, h: 1.05, a: Math.PI + .45 } }, `<small>Kiểu người tập</small><h2>${hr[2]}</h2><p>Hay tập ${hr[1]}, nhất là ${DOW_FULL[st.dow]}</p>${st.weeks >= 2 ? li('Tập đều dài nhất', st.weeks + ' tuần') : ''}`]);
  if (st.gains.length || st.prs) sl.push([{ lit: sb.gold.size ? Object.fromEntries([...sb.gold].map(k => [k, 1])) : all, gold: sb.gold, cam: whole, spin: true }, `<small>Mạnh hơn đầu ${yr ? 'năm' : 'tháng'}</small>${st.prs ? `${cnt(st.prs)}<p>kỷ lục mới${st.gains.length ? '. 1RM ước tính:' : ''}</p>` : ''}${st.gains.map(g => li(esc(exTitle(g.n)), `${fmtNum(Math.round(kgShow(g.n, g.from)))} → ${fmtNum(Math.round(kgShow(g.n, g.to)))} ${wUnit(g.n)}`, 'gold')).join('')}`]);
  const out = [st.w0 != null && st.w1 != null && Math.abs(st.w1 - st.w0) >= .3 && li('Cân nặng', `${fmtNum(st.w0)} → ${fmtNum(st.w1)} kg`), st.meals && li('Món đã ghi', fmtNum(st.meals)), st.protein >= .5 && li('Tổng đạm', fmtNum(st.protein) + ' kg'), st.sleep && li('Ngủ mỗi đêm', fmtHM(st.sleep)), st.badges && li('Huy hiệu', st.badges)].filter(Boolean);
  if (out.length) sl.push([{ lit: all, cam: { ...whole, a: .5 } }, `<small>Ngoài phòng tập</small>${out.join('')}`]);
  sl.push([{ lit: all, gold: sb.gold, cam: whole, spin: true }, `<div class="yr-year s">${st.title}</div><div class="yr-sum"><div><b>${st.n}</b><span>Buổi</span></div><div><b>${tonnes(st.vol)}</b><span>Đã nâng</span></div><div><b>${st.prs}</b><span>Kỷ lục</span></div></div>
    <div class="yr-go"><button class="cta line" data-wr="share">Ảnh</button><button class="cta" data-wr="film" hidden>Video</button><button class="cta line" data-wr="again">Xem lại</button></div>`]);
  return sl;
}
// this month held against the one before; a running month against the same days of it
function monthAgainst(st) {
  const live = st.q === monthNow(), upto = live ? new Date().getDate() : 0, a = monthStats(st.q, upto), b = monthStats(st.q - 1, upto); if (!b.n) return null;
  const row = (l, x, y, f) => [l, f(x) + (Math.round(x - y) ? ` (${x > y ? '+' : '−'}${f(Math.abs(x - y))})` : ', bằng'), x > y], int = v => fmtNum(Math.round(v));
  return { title: `So với ${live ? 'cùng kỳ ' : ''}tháng ${(st.q + 11) % 12 + 1}`, rows: [row('Buổi', a.n, b.n, int), row('Hiệp', a.sets, b.sets, int), row('Đã nâng', Math.round(a.vol), Math.round(b.vol), tonnes), row('Phút tập', a.min, b.min, int)] };
}
let wrap = null; // { el, st, sb, sl, scene: what the body shows, i: page }
const yearVideo = () => { const f = document.querySelector('[data-wr="film"]'); if (f) f.hidden = !(lvState === 'on' && filmOk()); }; // the body may arrive after the last page was opened
const yearNow = () => wrap?.scene; // for js/live.js
function openWrapped(y = wrapYear(), q) { // q: one month instead of the year
  const st = wrapStats(y, q); if (!st) { toast(`Chưa có buổi tập nào trong ${q == null ? 'năm ' + y : 'tháng ' + (q % 12 + 1)}`); return; }
  closeWrapped(); S.wrapSeen = { ...(S.wrapSeen || {}), [q ?? y]: Date.now() }; save();
  const sb = yearSubs(y, q), sl = wrapSlides(st, sb), el = document.createElement('div'), still = heroSpec(st.favs.map(f => ({ name: f[0] })));
  el.id = 'wrap'; el.className = 'yr'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${q == null ? 'Năm ' + y : st.title} của bạn`);
  el.innerHTML = `<div class="hero ${still.cam}" data-hero="${esc(JSON.stringify(still))}"></div><div class="yr-bars">${sl.map(() => '<i><b></b></i>').join('')}</div><button class="yr-x" data-wr="close" aria-label="Đóng">${ic('x')}</button>
    <div class="yr-stage">${sl.map(([, h], i) => `<section class="yr-s" data-i="${i}">${h}</section>`).join('')}</div>`;
  document.body.append(el); wrap = { el, st, sb, sl, scene: null, i: -1, n: sl.length, down: 0, paused: false, tick: 0 };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; wrap.down = Date.now(); wrapPause(true); });
  el.addEventListener('pointercancel', () => { if (wrap) { wrap.down = 0; wrapPause(false); } });
  el.addEventListener('pointerup', e => { if (!wrap || e.target.closest('button')) return; const held = Date.now() - wrap.down > 280, was = wrap.down; wrap.down = 0; wrapPause(false); if (!held && was) wrapGo(wrap.i + (e.clientX < innerWidth / 3 ? -1 : 1)); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-wr]'); if (b) wrapAct(b.dataset.wr); });
  wrapGo(0); heroFill();
}
function wrapGo(i) {
  if (!wrap) return; if (i >= wrap.n) { wrapAct('close'); return; }
  const w = wrap, last = i === w.n - 1; w.i = i = Math.max(0, i); clearInterval(w.tick);
  w.el.querySelectorAll('.yr-bars i').forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'on' : '');
  const pages = w.el.querySelectorAll('.yr-s'); pages.forEach((s, k) => { s.classList.toggle('on', k === i); s.inert = k !== i; });
  w.el.querySelectorAll('.yr-bars i')[i].firstChild.onanimationend = () => { if (wrap === w && w.i === i && !last) wrapGo(i + 1); };
  w.scene = { ...w.sl[i][0], id: i }; pages[i].querySelectorAll('.yr-n').forEach(countUp);
  if (last) { yearVideo(); }
  if (w.scene.months) { const [m0, m1] = yearSpan(w.st); let m = m0; const bars = pages[i].querySelectorAll('.yr-months i'), t = pages[i].querySelector('.yr-mo');
    const go = () => { if (wrap !== w) return clearInterval(w.tick); if (w.paused) return; bars.forEach((b, k) => b.className = k < m ? 'in' : k === m ? 'in on' : ''); t.textContent = m < m1 ? `${w.st.part} ${m + 1}, ${w.st.byMonth[m]} buổi` : `Nhiều nhất là ${w.st.part.toLowerCase()} ${w.st.month + 1}`; w.scene.lit = yearFill(w.sb, ++m); liveSync(); if (m > m1) { bars[w.st.month].classList.add('on'); clearInterval(w.tick); } };
    go(); w.tick = setInterval(go, Math.min(1100, 5000 / (m1 - m0))); }
  yearStill(); liveSync();
}
function yearStill() { // without the living body: the still picture of what the page is about
  if (lvState === 'on') return; const h = wrap.el.querySelector('.hero'), o = wrap.scene, s = o.ex ? heroSpec([{ name: o.ex }]) : o.sub ? { main: [o.sub], help: [], back: !(o.sub in SUB_FRONT), cam: 'fit' } : heroSpec(wrap.st.favs.map(f => ({ name: f[0] }))), raw = JSON.stringify(s);
  if (raw !== h.dataset.hero) { h.dataset.hero = raw; h.className = 'hero ' + s.cam; h.innerHTML = ''; heroFill(); }
}
function wrapPause(p) { if (wrap) { wrap.paused = p; wrap.el.classList.toggle('paused', p); } }
function countUp(el) {
  const to = +el.dataset.to, dec = +el.dataset.dec, t0 = performance.now();
  const step = now => { const k = Math.max(0, Math.min(1, (now - t0) / 1100)), v = to * (1 - (1 - k) ** 3); el.textContent = fmtNum(dec ? Math.round(v * 10) / 10 : Math.round(v)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function closeWrapped() { if (!wrap) return; clearInterval(wrap.tick); wrap.el.remove(); wrap = null; heroFill(); }
async function wrapAct(a) {
  if (a === 'close') { closeWrapped(); if (tab === 'workout') render(); } else if (a === 'again') wrapGo(0);
  else if (a === 'share') { const st = wrap.st, blob = await wrapImage(st); shareFile(new File([blob], st.file + '.png', { type: 'image/png' })); }
  else if (a === 'film') yearFilm(wrap.st);
}

/* ---------- picture and video ---------- */
const YEAR_LEN = 10, YEAR_ROLL = 6; // seconds; the months take the first six
function yearPaint(x, body, st, sb, q) {
  const { T, F, part } = filmPen(x, q), [m0, m1] = yearSpan(st), n = st.byMonth.length, step = 636 / n, m = q >= YEAR_ROLL ? n : m0 + q / YEAR_ROLL * (m1 - m0), max = Math.max(1, ...st.byMonth); filmBack(x, body, q);
  T(st.title, 40, 800, F(st.q == null ? 132 : 100), '#f4f5f7'); T(m < n ? `${st.part} ${Math.floor(m) + 1}` : st.all, 676, 800, F(34, 400), '#8f949e', 'right');
  st.byMonth.forEach((v, i) => { const k = Math.max(0, Math.min(1, m - i)), h = Math.max(4, v / max * 84 * k), X = 44 + i * step, bw = step - 8; x.fillStyle = m >= n && i !== st.month || i > m ? '#2b303a' : '#3d82ff'; x.beginPath(); x.roundRect ? x.roundRect(X, 922 - h, bw, h, Math.min(7, h / 2)) : x.rect(X, 922 - h, bw, h); x.fill(); });
  const vol = tonnes(st.vol).split(' ');
  [[String(st.n), '', 'Buổi'], [vol[0], vol[1], 'Đã nâng'], [fmtNum(st.hours), 'giờ', 'Ở phòng tập']].forEach(([v, u, l], i) => part(YEAR_ROLL + i * .22, () => { const X = [44, 224, 484][i], w = T(v, X, 1012, F(v.length > 5 ? 48 : 60, 400), '#f4f5f7'); if (u) T(u, X + w + 7, 1012, F(26, 400), '#8f949e'); T(l, X, 1048, F(24, 400), '#8f949e'); }));
  const g = st.gains[0], rows = [st.prs && ['Kỷ lục mới', String(st.prs), 1], g && [exTitle(g.n), `+${g.pct}%`, 1], st.favs[0] && [st.q == null ? 'Bài ruột' : 'Tập nhiều nhất', exTitle(st.favs[0][0])], sb.rank[0] && ['Cơ chăm nhất', SUBS[sb.rank[0]][1]]].filter(Boolean).slice(0, 4);
  rows.forEach(([l, v, c], i) => part(YEAR_ROLL + .8 + i * .22, () => { const Y = 1104 + i * 38; x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(44, Y - 28, 632, 1.5); T(l, 44, Y, F(25, 400), '#8f949e', 'left', c ? 440 : 210); T(v, 676, Y, F(25, 400), c ? '#f2b544' : '#f4f5f7', 'right', c ? 180 : 420); }));
  T('Gym Log', 44, 1258, F(26), '#6ba0ff');
}
const yearScene = (st, sb) => ({ year: true, fill: sec => { const [m0, m1] = yearSpan(st); return yearFill(sb, m0 + Math.min(1, sec / YEAR_ROLL) * (m1 - m0)); }, gold: sec => sec > YEAR_ROLL + .3 ? sb.gold : null });
function yearFilm(st) { const sb = yearSubs(st.y, st.q); filmRun({ on: yearScene(st, sb), len: YEAR_LEN, name: st.file, label: 'Quay video ' + st.title, paint: (x, body, q) => yearPaint(x, body, st, sb, q) }); }
async function wrapImage(st) { // 1080 × 1920
  const c = document.createElement('canvas'), x = c.getContext('2d'), sb = yearSubs(st.y, st.q), k = 1.5; c.width = FILM_W * k; c.height = FILM_H * k; x.scale(k, k); try { await document.fonts?.ready; } catch (e) { /* the phone's own font then */ }
  if (lvState === 'on' && lv) { try { lv.film.on(yearScene(st, sb), FILM_W * k, 820 * k); yearPaint(x, lv.film.draw(YEAR_LEN, YEAR_LEN), st, sb, YEAR_LEN); } finally { lv?.film.off(); } }
  else { const im = document.querySelector('.yr>.hero img'), b = document.createElement('canvas'); b.width = 720; b.height = 820; if (im?.naturalWidth) { const w = 820 / im.naturalHeight * im.naturalWidth; b.getContext('2d').drawImage(im, (720 - w) / 2, 0, w, 820); } yearPaint(x, b, st, sb, YEAR_LEN); }
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
// a line on the home page until the story was opened once: the year around New Year, the last month during its first five days after
function yearCall() {
  const d = new Date(), y = wrapYear(), q = monthNow() - 1, near = d.getMonth() === 11 && d.getDate() >= 20 || d.getMonth() === 0 && d.getDate() <= 20, count = (a, b) => { const { inY } = wrapSpan(a, b); return S.workouts.filter(w => inY(w.startedAt)).length; };
  const row = (attr, name, n) => `<button class="yr-call" data-act="wrapped" ${attr}>${ic('star')}<b>${name} của bạn</b><span>${n} buổi</span>${ic('chev')}</button>`;
  if (near && !S.wrapSeen?.[y]) { const n = count(y); if (n >= 5) return row('', 'Năm ' + y, n); }
  if (d.getDate() <= 5 && !S.wrapSeen?.[q]) { const n = count(y, q); if (n >= 4) return row(`data-q="${q}"`, 'Tháng ' + (q % 12 + 1), n); }
  return '';
}
