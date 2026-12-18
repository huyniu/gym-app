// Year-in-review story (Wrapped), body photo timelapse video, camera rep counter.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

/* ===================== Gym Log Wrapped: the year in review as a story ===================== */
// In January the previous year is still the one worth looking back on.
const wrapYear = (t = Date.now()) => { const d = new Date(t); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); };
const DOW_FULL = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const HOUR_VI = [[4, 'buổi sáng sớm', 'Dân dậy sớm'], [9, 'buổi sáng', 'Người của buổi sáng'], [12, 'buổi trưa', 'Tập xuyên giờ nghỉ trưa'],
  [14, 'buổi chiều', 'Người của buổi chiều'], [18, 'buổi tối', 'Chiến binh sau giờ làm'], [22, 'đêm muộn', 'Cú đêm chính hiệu']];
function wrapStats(y = wrapYear()) {
  const from = new Date(y, 0, 1).getTime(), to = new Date(y + 1, 0, 1).getTime(), inY = t => t >= from && t < to;
  const ws = S.workouts.filter(w => inY(w.startedAt));
  if (!ws.length) return null;
  const vol = ws.reduce((a, w) => a + volume(w), 0);
  const mins = ws.reduce((a, w) => a + Math.max(0, Math.min(240, ((w.endedAt || w.startedAt) - w.startedAt) / 6e4)), 0);
  const byMonth = Array(12).fill(0), byDow = Array(7).fill(0), byHour = Array(HOUR_VI.length).fill(0);
  const sets = {}, mus = {}, lifts = {};
  let reps = 0, nSets = 0, top = null;
  for (const w of [...ws].sort((a, b) => a.startedAt - b.startedAt)) {
    const d = new Date(w.startedAt), h = d.getHours();
    byMonth[d.getMonth()]++; byDow[d.getDay()]++;
    byHour[h < 4 ? HOUR_VI.length - 1 : HOUR_VI.reduce((k, [f], i) => h >= f ? i : k, 0)]++;
    for (const e of w.exercises) {
      const ss = workSets(e.sets).filter(s => num(s.r) > 0); if (!ss.length) continue;
      sets[e.name] = (sets[e.name] || 0) + ss.length; nSets += ss.length;
      (getEx(e.name)?.p || []).forEach(m => mus[m] = (mus[m] || 0) + ss.length);
      if (isCardio(e.name) || isTimed(e.name)) continue;
      reps += ss.reduce((a, s) => a + num(s.r), 0);
      const best = Math.max(...ss.map(s => e1rm(num(s.w), num(s.r))));
      if (best > 0) { const l = lifts[e.name] = lifts[e.name] || { first: best, best: 0, n: 0 }; l.best = Math.max(l.best, best); l.n++; }
      for (const s of ss) if (num(s.w) > (top?.w || 0)) top = { w: num(s.w), r: num(s.r), name: e.name };
    }
  }
  const argmax = a => a.indexOf(Math.max(...a));
  const favs = Object.entries(sets).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const gains = Object.entries(lifts).filter(([, l]) => l.n >= 3 && l.best > l.first * 1.01)
    .map(([n, l]) => ({ n, from: Math.round(l.first), to: Math.round(l.best), pct: Math.round((l.best / l.first - 1) * 100) })).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 3);
  // longest run of consecutive weeks with at least one workout
  const wk = [...new Set(ws.map(w => weekStart(w.startedAt)))].sort((a, b) => a - b);
  let run = 0, best = 0; wk.forEach((w, i) => { run = i && Math.round((w - wk[i - 1]) / (7 * 864e5)) === 1 ? run + 1 : 1; best = Math.max(best, run); });
  const bw = bodyLog().filter(b => b.w && inY(b.t));
  const foodDays = Object.keys(S.food || {}).filter(k => k.startsWith(String(y)) && S.food[k].length);
  const nights = Object.entries(S.sleep || {}).filter(([k]) => k.startsWith(String(y))).map(([, e]) => sleepMin(e)).filter(m => m > 60);
  return {
    y, n: ws.length, days: new Set(ws.map(w => dayKey(w.startedAt))).size, hours: Math.round(mins / 60), vol: Math.round(vol), reps, nSets,
    month: argmax(byMonth), monthN: Math.max(...byMonth), byMonth, dow: argmax(byDow), hour: argmax(byHour), favs, gains, top,
    muscle: Object.entries(mus).sort((a, b) => b[1] - a[1])[0]?.[0] || null,
    prs: ws.reduce((a, w) => a + (w.prs || []).length, 0), weeks: best,
    w0: bw[0]?.w ?? null, w1: bw.length > 1 ? bw[bw.length - 1].w : null,
    foodDays: foodDays.length, meals: foodDays.reduce((a, k) => a + S.food[k].length, 0),
    protein: Math.round(foodDays.reduce((a, k) => a + S.food[k].reduce((b, f) => b + num(f.p), 0), 0) / 1000 * 10) / 10,
    sleep: nights.length >= 7 ? Math.round(nights.reduce((a, m) => a + m, 0) / nights.length) : null,
    badges: Object.values(S.badges || {}).filter(inY).length,
  };
}
const tonnes = kg => kg >= 1000 ? `${fmtNum(Math.round(kg / 100) / 10)} tấn` : `${fmtNum(kg)} kg`;
// The big number counts up when the slide appears.
const cnt = (v, dec = 0) => `<b class="yr-n" data-to="${v}" data-dec="${dec}">0</b>`;
function wrapSlides(st) {
  const fav = st.favs[0], img = fav && exImg(fav[0], 1), mo = `tháng ${st.month + 1}`, hr = HOUR_VI[st.hour];
  const maxM = Math.max(1, ...st.byMonth), sl = [];
  sl.push(['#c6f432', `<small>Gym Log Wrapped</small><div class="yr-year">${st.y}</div><p>Một năm ở phòng tập, nhìn lại bằng số liệu của chính bạn.</p><em>Chạm bên phải để xem tiếp</em>`]);
  sl.push(['#38bdf8', `<small>Năm nay bạn đã tập</small>${cnt(st.n)}<h3>buổi</h3><p>Tổng cộng <b>${fmtNum(st.hours)} giờ</b> trong <b>${st.days} ngày</b> khác nhau.</p>
    <div class="yr-months">${st.byMonth.map((v, i) => `<i style="--h:${Math.round(v / maxM * 100)}%" class="${i === st.month ? 'on' : ''}"><span>${i + 1}</span></i>`).join('')}</div>
    <p class="yr-sm">Chăm nhất vào <b>${mo}</b> với ${st.monthN} buổi.</p>`]);
  sl.push(['#f97316', `<small>Tổng khối lượng đã nâng</small>${cnt(st.vol >= 1000 ? Math.round(st.vol / 100) / 10 : st.vol, st.vol >= 1000 ? 1 : 0)}<h3>${st.vol >= 1000 ? 'tấn' : 'kg'}</h3>
    ${st.vol >= 4000 ? `<p>Bằng nhấc <b>${fmtNum(Math.round(st.vol / 4000 * 10) / 10)} con voi châu Á</b> lên khỏi mặt đất.</p>` : ''}
    <p>Hay <b>${fmtNum(Math.round(st.vol / 100))} chiếc xe máy</b>, qua ${fmtNum(st.reps)} rep trong ${fmtNum(st.nSets)} hiệp.</p>`]);
  if (fav) sl.push(['#a78bfa', `<small>Bài tập ruột của năm</small>${img ? `<img class="yr-img" src="${img}" alt="">` : ''}<h2>${esc(exTitle(fav[0]))}</h2><p><b>${fav[1]} hiệp</b> cả năm.</p>
    ${st.favs.slice(1).map((f, i) => `<p class="yr-sm">${i + 2}. ${esc(exTitle(f[0]))} · ${f[1]} hiệp</p>`).join('')}
    ${st.muscle ? `<p class="yr-sm">Nhóm cơ được chăm nhất: <b>${MUSCLES[st.muscle]}</b></p>` : ''}`]);
  sl.push(['#22c55e', `<small>Kiểu người tập của bạn</small><h2>${hr[2]}</h2><p>Bạn hay đến phòng tập vào <b>${hr[1]}</b>, nhiều nhất là <b>${DOW_FULL[st.dow]}</b>.</p>
    ${st.weeks >= 2 ? `<p>Chuỗi dài nhất: <b>${st.weeks} tuần liền</b> không bỏ tuần nào.</p>` : ''}`]);
  if (st.gains.length || st.top || st.prs) sl.push(['#eab308', `<small>Mạnh hơn đầu năm</small>${st.prs ? `${cnt(st.prs)}<h3>kỷ lục mới</h3>` : ''}
    ${st.gains.map(g => `<div class="yr-gain"><span>${esc(exTitle(g.n))}</span><b>${g.from} → ${g.to} kg</b><em>+${g.pct}%</em></div>`).join('')}
    ${st.top ? `<p class="yr-sm">Hiệp nặng nhất: <b>${fmtNum(st.top.w)} kg × ${st.top.r}</b> ở ${esc(exTitle(st.top.name))}${st.gains.length ? '. Số 1RM ở trên là ước tính.' : ''}</p>` : ''}`]);
  const body = [];
  if (st.w0 != null && st.w1 != null && Math.abs(st.w1 - st.w0) >= .3) body.push(`Cân nặng <b>${fmtNum(st.w0)} → ${fmtNum(st.w1)} kg</b> (${fmtSigned(Math.round((st.w1 - st.w0) * 10) / 10)} kg)`);
  if (st.meals) body.push(`Ghi <b>${fmtNum(st.meals)} món ăn</b> trong ${st.foodDays} ngày${st.protein >= .5 ? `, tổng <b>${fmtNum(st.protein)} kg đạm</b>` : ''}`);
  if (st.sleep) body.push(`Ngủ trung bình <b>${Math.floor(st.sleep / 60)} giờ ${st.sleep % 60} phút</b> mỗi đêm`);
  if (st.badges) body.push(`Mở khóa <b>${st.badges} huy hiệu</b>`);
  if (body.length) sl.push(['#ef4444', `<small>Ngoài giờ tập</small><h2>Cả cơ thể cùng tiến bộ</h2>${body.map(b => `<p>${b}</p>`).join('')}`]);
  sl.push(['#c6f432', `<small>${st.y} của bạn</small><div class="yr-sum">
      <div><b>${st.n}</b><span>buổi tập</span></div><div><b>${tonnes(st.vol)}</b><span>đã nâng</span></div>
      <div><b>${fmtNum(st.hours)} giờ</b><span>ở phòng tập</span></div><div><b>${st.prs}</b><span>kỷ lục</span></div></div>
    ${fav ? `<p class="yr-sm">Bài ruột: <b>${esc(exTitle(fav[0]))}</b></p>` : ''}<p class="yr-sm">${st.y + 1} sẽ còn mạnh hơn.</p>
    <button class="btn primary big" data-wr="share">${ic('download')} Lưu ảnh để đăng story</button><button class="btn big" data-wr="again" style="margin-top:8px">Xem lại từ đầu</button>`]);
  return sl;
}
let wrap = null;
function openWrapped(y = wrapYear()) {
  const st = wrapStats(y); if (!st) { toast(`Chưa có buổi tập nào trong năm ${y}`); return; }
  closeWrapped();
  S.wrapSeen = { ...(S.wrapSeen || {}), [y]: Date.now() }; save();
  const sl = wrapSlides(st), el = document.createElement('div');
  el.id = 'wrap'; el.className = 'yr';
  el.innerHTML = `<div class="yr-bars">${sl.map(() => '<i><b></b></i>').join('')}</div><button class="yr-x" data-wr="close" aria-label="Đóng">${ic('x')}</button>
    <div class="yr-stage">${sl.map(([c, h], i) => `<section class="yr-s" style="--c:${c}" data-i="${i}">${h}</section>`).join('')}</div>`;
  document.body.appendChild(el);
  wrap = { el, st, i: -1, n: sl.length, t: null, down: 0, paused: false };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; wrap.down = Date.now(); wrapPause(true); });
  el.addEventListener('pointerup', e => {
    const b = e.target.closest('[data-wr]'); if (b) { wrapAct(b.dataset.wr); return; }
    const held = Date.now() - wrap.down > 280; wrapPause(false);
    if (!held && wrap.down) wrapGo(wrap.i + (e.clientX < innerWidth / 3 ? -1 : 1));
    wrap.down = 0;
  });
  wrapGo(0);
}
function wrapGo(i) {
  if (!wrap) return;
  if (i >= wrap.n) { closeWrapped(); return; }
  i = Math.max(0, i); wrap.i = i;
  wrap.el.querySelectorAll('.yr-bars i').forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'on' : '');
  wrap.el.querySelectorAll('.yr-s').forEach((s, k) => s.classList.toggle('on', k === i));
  wrap.el.style.setProperty('--c', wrap.el.querySelectorAll('.yr-s')[i].style.getPropertyValue('--c'));
  const bar = wrap.el.querySelectorAll('.yr-bars i')[i].firstChild;
  bar.onanimationend = () => { if (wrap && wrap.i === i && i < wrap.n - 1) wrapGo(i + 1); };
  wrap.el.querySelectorAll('.yr-s.on .yr-n').forEach(countUp);
}
function wrapPause(p) { if (wrap) { wrap.paused = p; wrap.el.classList.toggle('paused', p); } }
function countUp(el) {
  const to = +el.dataset.to, dec = +el.dataset.dec, t0 = performance.now(), dur = 1100;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = to * e;
    el.textContent = fmtNum(dec ? Math.round(v * 10) / 10 : Math.round(v)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function closeWrapped() { if (wrap) { wrap.el.remove(); wrap = null; } }
async function wrapAct(a) {
  if (a === 'close') closeWrapped();
  else if (a === 'again') wrapGo(0);
  else if (a === 'share') {
    const blob = await wrapImage(wrap.st), file = new File([blob], `gymlog-wrapped-${wrap.st.y}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
}
// 1080×1920 story image.
async function wrapImage(st) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d'), F = (w, s) => `${w} ${s}px Inter, system-ui, -apple-system, sans-serif`, L = '#c6f432';
  try { await document.fonts?.ready; } catch (e) {}
  const box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
  g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = L; g.beginPath(); g.arc(980, 160, 260, 0, 7); g.fill();
  g.fillStyle = L; g.font = F(800, 64); g.fillText('GYM LOG', 80, 150);
  g.fillStyle = '#fff'; g.font = F(500, 44); g.fillText('Wrapped', 80, 215);
  g.fillStyle = '#fff'; g.font = F(900, 300); g.fillText(String(st.y), 60, 560);
  const cells = [[String(st.n), 'buổi tập'], [tonnes(st.vol), 'đã nâng'], [`${fmtNum(st.hours)} giờ`, 'ở phòng tập'], [String(st.prs), 'kỷ lục mới'],
    [`${st.days}`, 'ngày đến phòng'], [st.weeks ? `${st.weeks} tuần` : '—', 'chuỗi dài nhất']];
  cells.forEach(([v, l], i) => { const x = 80 + (i % 2) * 470, y = 640 + Math.floor(i / 2) * 250;
    box(x, y, 450, 220, 36, '#16171a'); g.fillStyle = i === 1 ? L : '#fff'; g.font = F(800, v.length > 8 ? 64 : 84); g.fillText(v, x + 36, y + 120); g.fillStyle = '#9da2af'; g.font = F(500, 36); g.fillText(l, x + 36, y + 180); });
  let y = 1420;
  const line = (k, v) => { g.fillStyle = '#9da2af'; g.font = F(500, 34); g.fillText(k, 80, y); g.fillStyle = '#fff'; g.font = F(700, 48); g.fillText(v.length > 34 ? v.slice(0, 33) + '…' : v, 80, y + 58); y += 128; };
  if (st.favs[0]) line('Bài tập ruột', exTitle(st.favs[0][0]));
  line('Kiểu người tập', `${HOUR_VI[st.hour][2]} · hay tập ${DOW_FULL[st.dow]}`);
  if (st.gains[0]) line('Tiến bộ lớn nhất', `${exTitle(st.gains[0].n)} +${st.gains[0].pct}%`);
  g.fillStyle = L; g.font = F(700, 36); g.fillText(`${st.y + 1} sẽ còn mạnh hơn`, 80, 1850);
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
function wrapCard() {
  const m = new Date().getMonth(), y = wrapYear();
  if ((m !== 11 && m !== 0) || S.wrapSeen?.[y] || !wrapStats(y)) return '';
  return `<button class="yr-card" data-act="wrapped"><span class="grow"><small>Đã có tổng kết năm</small><b>Gym Log Wrapped ${y}</b><em>Một năm tập luyện của bạn trong 1 phút</em></span><span class="yr-card-y">${String(y).slice(2)}</span></button>`;
}

/* ===================== Body photo timelapse (stays on the phone; the video itself is not encrypted) ===================== */
const TL_SPEED = [['Chậm', 1.1], ['Vừa', .7], ['Nhanh', .4]];
let tl = { pose: null, speed: 1, url: null, busy: false, ext: 'mp4' };
function tlPoses() { return POSES.filter(p => new Set(vault.items.filter(i => i.pose === p).map(i => weekStart(i.t))).size >= 2); }
// One photo per week (the latest of that week), oldest first.
function tlItems(pose) {
  const by = {}; vault.items.filter(i => i.pose === pose).forEach(i => { const w = weekStart(i.t); if (!by[w] || by[w].t < i.t) by[w] = i; });
  return Object.values(by).sort((a, b) => a.t - b.t);
}
const weightNear = t => { const x = bodyLog().filter(b => b.w && Math.abs(b.t - t) < 4 * 864e5).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]; return x ? x.w : null; };
function openTimelapse() {
  const ps = tlPoses(); if (!ps.length) { toast('Cần ảnh cùng một tư thế ở ít nhất 2 tuần'); return; }
  if (!ps.includes(tl.pose)) tl.pose = ps[0];
  const n = tlItems(tl.pose).length;
  openSheet(`<div class="sheet-h"><h3>Video timelapse</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${tl.url ? `<video class="tl-video" src="${tl.url}" autoplay loop muted playsinline></video>
      <div class="muted small mt" style="color:var(--warn)">Video này KHÔNG được mã hóa. Lưu ra máy là nằm trong Ảnh/Tệp như video thường.</div>
      <button class="btn primary big mt" data-act="tlSave">${ic('download')} Lưu / chia sẻ video</button><button class="btn big mt" data-act="tlRedo">Dựng lại</button>`
    : `<div class="muted small" style="margin-bottom:10px">Ghép mỗi tuần một ảnh thành video ngắn, có ngày và cân nặng. Ảnh được xử lý ngay trên máy.</div>
      <div class="muted small">Tư thế</div><div class="seg">${POSES.map(p => `<button class="${tl.pose === p ? 'on' : ''}" data-act="tlPose" data-v="${p}" ${ps.includes(p) ? '' : 'disabled'}>${p}</button>`).join('')}</div>
      <div class="muted small mt">Tốc độ</div><div class="seg">${TL_SPEED.map(([l], i) => `<button class="${tl.speed === i ? 'on' : ''}" data-act="tlSpeed" data-v="${i}">${l}</button>`).join('')}</div>
      <div id="tlBox" class="tl-box"><canvas id="tlCv" width="720" height="960"></canvas></div>
      <button class="btn primary big mt" data-act="tlMake" ${tl.busy ? 'disabled' : ''}>${ic('play')} Dựng video ${n} tuần</button>`}`, () => { tlFree(); });
}
function tlFree() { if (tl.url) URL.revokeObjectURL(tl.url); tl.url = null; }
const loadImg = src => new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => bad(new Error('Không đọc được ảnh')); im.src = src; });
// frames: [{ img, t, w }] oldest first. Draws on `cv` in real time and records it when the browser can.
async function renderTimelapse(cv, frames, hold = .7, onProgress) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, fade = Math.min(.35, hold * .6), endT = 1.6;
  const T = frames.length * hold + (frames.length - 1) * fade + endT, w0 = frames.find(f => f.w != null)?.w;
  const cover = (im, a) => { const s = Math.max(W / im.width, H / im.height); g.globalAlpha = a; g.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); g.globalAlpha = 1; };
  const label = (f, i) => {
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H - 150, W, 150);
    g.fillStyle = '#c6f432'; g.font = '800 34px Inter, system-ui, sans-serif'; g.fillText(`Tuần ${Math.round((weekStart(f.t) - weekStart(frames[0].t)) / (7 * 864e5)) + 1}`, 32, H - 92);
    g.fillStyle = '#fff'; g.font = '600 28px Inter, system-ui, sans-serif'; g.fillText(new Date(f.t).toLocaleDateString('vi-VN'), 32, H - 46);
    if (f.w != null) { g.textAlign = 'right'; g.font = '800 46px Inter, system-ui, sans-serif'; g.fillText(`${fmtNum(f.w)} kg`, W - 32, H - 82);
      if (w0 != null && i) { g.font = '600 26px Inter, system-ui, sans-serif'; g.fillStyle = '#9da2af'; g.fillText(`${fmtSigned(Math.round((f.w - w0) * 10) / 10)} kg`, W - 32, H - 42); } g.textAlign = 'left'; }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, H - 6, W, 6); g.fillStyle = '#c6f432'; g.fillRect(0, H - 6, W * (i + 1) / frames.length, 6);
  };
  const draw = t => {
    g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, W, H);
    const slot = hold + fade, i = Math.min(frames.length - 1, Math.floor(t / slot)), into = t - i * slot;
    if (t < T - endT) {
      cover(frames[i].img, 1);
      if (into > hold && frames[i + 1]) cover(frames[i + 1].img, (into - hold) / fade);
      label(into > hold + fade / 2 && frames[i + 1] ? frames[i + 1] : frames[i], into > hold + fade / 2 ? i + 1 : i);
    } else {
      const last = frames[frames.length - 1]; cover(last.img, .35);
      g.textAlign = 'center'; g.fillStyle = '#c6f432'; g.font = '900 64px Inter, system-ui, sans-serif'; g.fillText(`${frames.length} tuần`, W / 2, H / 2 - 40);
      g.fillStyle = '#fff'; g.font = '700 40px Inter, system-ui, sans-serif';
      if (w0 != null && last.w != null) g.fillText(`${fmtNum(w0)} → ${fmtNum(last.w)} kg`, W / 2, H / 2 + 30);
      g.font = '600 28px Inter, system-ui, sans-serif'; g.fillStyle = '#9da2af'; g.fillText('Gym Log', W / 2, H / 2 + 90); g.textAlign = 'left';
    }
  };
  const mime = window.MediaRecorder && cv.captureStream ? ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) : null;
  let rec = null; const chunks = [];
  if (mime) { rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5e6 }); rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.start(250); }
  draw(0);
  // requestAnimationFrame stops while the page or its frame is hidden; a timer backs it up, whichever comes first runs
  const next = f => { let run = false; const g = () => { if (!run) { run = true; f(performance.now()); } }; requestAnimationFrame(g); setTimeout(g, 50); };
  await new Promise(done => { const t0 = performance.now(); const loop = now => { const t = (now - t0) / 1000; draw(Math.min(t, T)); onProgress?.(Math.min(1, t / T)); t < T ? next(loop) : done(); }; next(loop); });
  if (!rec) return null;
  await Promise.race([new Promise(ok => { rec.onstop = ok; rec.stop(); }), new Promise(ok => setTimeout(ok, 4000))]); // never hang on a recorder that does not report back
  if (!chunks.length) return null;
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
}
async function makeTimelapse() {
  if (tl.busy) return; tl.busy = true;
  const btn = $('[data-act="tlMake"]'), cv = $('#tlCv'); if (btn) btn.disabled = true;
  try {
    const items = tlItems(tl.pose), frames = [];
    for (const [k, it] of items.entries()) { if (btn) btn.textContent = `Đang mở ảnh ${k + 1}/${items.length}…`; frames.push({ img: await loadImg(await vaultFull(it.id)), t: it.t, w: weightNear(it.t) }); }
    const out = await renderTimelapse(cv, frames, TL_SPEED[tl.speed][1], p => { if (btn) btn.textContent = `Đang dựng video ${Math.round(p * 100)}%`; });
    if (!out) { toast('Máy này chưa xuất được video. Bạn có thể quay màn hình khi bấm Dựng video.', 5000); return; }
    tlFree(); tl.url = URL.createObjectURL(out.blob); tl.ext = out.ext; tl.blob = out.blob;
    openTimelapse();
  } catch (e) { toast(e.message || 'Không dựng được video'); }
  finally { tl.busy = false; const b = $('[data-act="tlMake"]'); if (b) { b.disabled = false; } }
}
async function saveTimelapse() {
  if (!tl.blob) return;
  const file = new File([tl.blob], `timelapse-${dayKey()}.${tl.ext}`, { type: tl.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
  const a = document.createElement('a'); a.href = tl.url; a.download = file.name; a.click();
}

/* ===================== Camera rep counter (MediaPipe Pose, runs on the phone; video never leaves it) ===================== */
const POSE_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const POSE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
// j: landmark triple for the joint angle (left side; right side = +1). start: 'hi' if a rep starts with the joint open.
// amp: degrees the joint must travel for a rep (measured from where this person starts, so estimation error cancels out).
// far: absolute angle a full rep should reach, only used for the "go deeper" cue. d3: measure in 3D (world landmarks);
// push-ups are filmed from the side and the 3D estimate of a body lying down is poor, so they use the image.
const CAM_MODES = {
  squat: { n: 'Squat / chân', j: [23, 25, 27], start: 'hi', amp: 40, far: 105, d3: true, short: 'Xuống sâu hơn, đùi song song sàn' },
  push: { n: 'Hít đất / dips', j: [11, 13, 15], start: 'hi', amp: 30, far: 130, d3: false, short: 'Hạ người thấp hơn' },
  curl: { n: 'Cuốn tay', j: [11, 13, 15], start: 'hi', amp: 45, far: 100, d3: true, short: 'Cuốn lên hết biên độ' },
  press: { n: 'Đẩy qua đầu', j: [11, 13, 15], start: 'lo', amp: 45, far: 145, d3: true, short: 'Đẩy thẳng tay lên hết' },
};
function camModeOf(name) {
  const n = name.toLowerCase();
  if (/leg curl|leg extension|leg press|calf|hip thrust|glute bridge/.test(n)) return null;
  if (/squat|lunge|step-up|step up|thruster|wall sit/.test(n)) return 'squat';
  if (/push-up|push up|pushup|dip/.test(n)) return 'push';
  if (/curl/.test(n)) return 'curl';
  if (/overhead|shoulder press|military|arnold|push press/.test(n)) return 'press';
  return null;
}
// Angle at b in degrees. Uses z when the points have it (MediaPipe world landmarks, metres), so a squat filmed
// from the front measures the same as one filmed from the side. ar corrects x for 2D image coordinates.
function jointAngle(a, b, c, ar = 1) {
  const u = [(a.x - b.x) * ar, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)], v = [(c.x - b.x) * ar, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)];
  const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}
// Rep state machine relative to the person's own start position. Works in a flipped space where the start is the
// high end. Returns 'rep', 'short' (turned back before travelling amp degrees) or null; st.shallow marks a counted
// rep that did not reach m.far.
function repStep(st, ang, m) {
  const sg = m.start === 'hi' ? 1 : -1, a = ang * sg;
  if (st.top == null) { st.top = a; st.bot = a; st.ph = 'start'; }
  if (st.ph === 'start') {
    st.top = Math.max(a, st.top - .2); // follows the start position slowly if the person shifts
    if (st.top - a > m.amp * .5) { st.ph = 'move'; st.bot = a; }
    return null;
  }
  st.bot = Math.min(st.bot, a);
  const depth = st.top - st.bot;
  if (a >= st.top - Math.max(12, depth * .3)) { // back near the start position
    st.ph = 'start'; st.top = a;
    if (depth < m.amp) return 'short';
    st.reps++; st.shallow = st.bot * sg > m.far === (sg > 0); return 'rep';
  }
  return null;
}
// Form cues from one frame (landmarks of the chosen side).
function formCue(mode, P, ar) {
  // angle of the segment a→b away from straight down (0° = hanging, 180° = pointing up)
  const vert = (a, b) => { const d = [(b.x - a.x) * ar, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)]; return Math.acos(Math.max(-1, Math.min(1, d[1] / (Math.hypot(...d) || 1)))) * 180 / Math.PI; };
  if (mode === 'squat') { const lean = 180 - vert(P.hip, P.sh); if (lean > 55) return 'Giữ ngực cao, đừng gập người'; }
  if (mode === 'push' && P.ank) { const line = jointAngle(P.sh, P.hip, P.ank, ar); if (line < 150) return 'Siết bụng, giữ hông thẳng'; }
  if (mode === 'curl') { const sw = vert(P.sh, P.el); if (sw > 35) return 'Giữ khuỷu tay sát người'; }
  return null;
}
let poseLm = null, cam = null;
async function poseLoad() {
  if (poseLm) return poseLm;
  const { PoseLandmarker, FilesetResolver } = await import(`${POSE_CDN}/vision_bundle.mjs`);
  const fs = await FilesetResolver.forVisionTasks(`${POSE_CDN}/wasm`);
  const opts = d => ({ baseOptions: { modelAssetPath: POSE_MODEL, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minTrackingConfidence: .5 });
  try { poseLm = await PoseLandmarker.createFromOptions(fs, opts('GPU')); } catch (e) { poseLm = await PoseLandmarker.createFromOptions(fs, opts('CPU')); }
  return poseLm;
}
// Reads the chosen mode's angle and cue from a pose result. Exposed for tests.
// lms: 2D image landmarks (visibility, drawing); wl: 3D world landmarks for the angles when available.
function poseRead(lms, mode, ar, wl) {
  const m = CAM_MODES[mode]; if (!lms) return null;
  const vis = (k) => Math.min(...m.j.map(x => lms[x + k].visibility ?? 1));
  const k = vis(0) >= vis(1) ? 0 : 1; if (vis(k) < .5) return { lost: true };
  const use3 = wl && m.d3, pts = use3 ? wl : lms, r = use3 ? 1 : ar, [a, b, c] = m.j.map(x => pts[x + k]);
  const P = { sh: pts[11 + k], el: pts[13 + k], hip: pts[23 + k], ank: (lms[27 + k]?.visibility ?? 1) > .4 ? pts[27 + k] : null };
  return { ang: jointAngle(a, b, c, r), cue: formCue(mode, P, r), k };
}
const SKEL = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function openCam(i) {
  const ex = S.active?.exercises[i]; if (!ex) return;
  closeCam();
  const mode = camModeOf(ex.name) || 'squat', el = document.createElement('div');
  el.id = 'cam'; el.className = 'cam';
  el.innerHTML = `<video playsinline muted autoplay></video><canvas></canvas>
    <div class="cam-top"><button class="cam-b" data-cam="close" aria-label="Đóng">${ic('x')}</button><div class="cam-t"><b>${esc(exTitle(ex.name))}</b><small>Đặt máy cách 2–3 m, thấy cả người</small></div>
      <button class="cam-b" data-cam="snd" aria-label="Đọc số">${ic('bulb')}</button><button class="cam-b" data-cam="flip" aria-label="Đổi camera">${ic('refresh')}</button></div>
    <div class="cam-modes">${Object.entries(CAM_MODES).map(([k, v]) => `<button class="${k === mode ? 'on' : ''}" data-cam="mode" data-v="${k}">${v.n}</button>`).join('')}</div>
    <div class="cam-mid"><div class="cam-n">0</div><div class="cam-l">rep</div><div class="cam-cue"></div></div><div class="cam-vbt"></div>
    <div class="cam-load">${ic('refresh')} Đang tải bộ nhận dạng tư thế…<small>Lần đầu tải khoảng 20 MB, sau đó dùng được khi không có mạng. Video chỉ xử lý trên máy, không gửi đi đâu.</small></div>
    <div class="cam-bot"><button class="btn" data-cam="reset">Đếm lại</button><button class="btn primary grow" data-cam="save">Ghi 0 rep vào hiệp</button></div>`;
  document.body.appendChild(el);
  cam = { el, i, mode, facing: 'user', st: { reps: 0 }, ema: null, ready: 0, lastCue: 0, lastRep: 0, snd: S.settings.camVoice !== false, auto: null, stream: null, raf: 0, run: true };
  el.querySelector('[data-cam="snd"]').classList.toggle('on', cam.snd);
  el.addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (b) camAct(b.dataset.cam, b.dataset); else camCancelAuto(); });
  camStart();
}
async function camStart() {
  const c = cam; if (!c) return;
  try {
    c.stream?.getTracks().forEach(t => t.stop());
    c.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: c.facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (cam !== c) { c.stream.getTracks().forEach(t => t.stop()); return; }
    const v = c.el.querySelector('video'); v.srcObject = c.stream; c.el.classList.toggle('mirror', c.facing === 'user'); await v.play().catch(() => {});
    await poseLoad();
    if (cam !== c) return;
    c.el.querySelector('.cam-load').hidden = true; camCueSet('Đứng vào khung hình');
    camLoop();
  } catch (e) {
    const msg = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'Chưa được phép dùng camera. Đóng lại, mở lại và chọn Cho phép.'
      : e && e.name === 'NotFoundError' ? 'Không tìm thấy camera.' : 'Không tải được bộ nhận dạng. Lần đầu cần có mạng.';
    const l = c.el.querySelector('.cam-load'); l.hidden = false; l.innerHTML = `${ic('info')} ${msg}`;
  }
}
function camLoop() {
  const c = cam; if (!c || !c.run) return;
  const v = c.el.querySelector('video'), cv = c.el.querySelector('canvas');
  if (v.readyState >= 2 && v.videoWidth) {
    if (cv.width !== v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
    const res = poseLm.detectForVideo(v, performance.now()), lms = res.landmarks?.[0];
    camFrame(lms, v.videoWidth / v.videoHeight, res.worldLandmarks?.[0]);
    camDraw(cv, lms);
  }
  c.raf = requestAnimationFrame(camLoop);
}
// One frame of pose data → rep counting and cues. Kept apart from the camera so tests can feed it.
function camFrame(lms, ar, wl) {
  const c = cam; if (!c) return;
  const r = poseRead(lms, c.mode, ar, wl);
  if (!r || r.lost) { c.ready = 0; if (Date.now() - c.lastCue > 1500) camCueSet('Lùi ra một chút để thấy cả người'); return; }
  c.ema = c.ema == null ? r.ang : c.ema * .5 + r.ang * .5;
  barTrack(c, lms);
  const m = CAM_MODES[c.mode];
  if (c.ready < 10) { // wait until the body is in view and holding still before counting
    c.ready = c.prev != null && Math.abs(c.ema - c.prev) < 3 ? c.ready + 1 : 0; c.prev = c.ema;
    if (c.ready >= 10) { c.st = { reps: c.st.reps }; camCueSet('Sẵn sàng, bắt đầu!', 'ok'); camSay('Bắt đầu'); }
    return;
  }
  const ev = repStep(c.st, c.ema, m);
  if (ev === 'rep') barRep(c);
  if (ev === 'rep') {
    c.lastRep = Date.now(); camCount(); camSay(String(c.st.reps)); camCancelAuto();
    if (c.st.shallow) camCueSet(m.short, 'warn'); else camCueSet('Tốt!', 'ok');
    if (S.settings.camAuto !== false) c.auto = setTimeout(camAutoSave, 6000);
  } else if (ev === 'short') { camCueSet(m.short, 'warn'); camSay('Chưa đủ'); }
  else if (r.cue && Date.now() - c.lastCue > 2500) camCueSet(r.cue, 'warn');
}
function camDraw(cv, lms) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H); if (!lms) return;
  const m = CAM_MODES[cam.mode], k = poseRead(lms, cam.mode, W / H)?.k || 0, hot = m.j.map(x => x + k);
  g.lineWidth = Math.max(3, W / 160); g.lineCap = 'round';
  for (const [a, b] of SKEL) { const on = hot.includes(a) && hot.includes(b); g.strokeStyle = on ? '#c6f432' : 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(lms[a].x * W, lms[a].y * H); g.lineTo(lms[b].x * W, lms[b].y * H); g.stroke(); }
  for (const x of hot) { g.fillStyle = '#c6f432'; g.beginPath(); g.arc(lms[x].x * W, lms[x].y * H, W / 90, 0, 7); g.fill(); }
  if (cam.trail?.length > 1) { g.strokeStyle = 'rgba(198,244,50,.85)'; g.lineWidth = Math.max(3, W / 140); g.beginPath();
    cam.trail.forEach((p, i) => i ? g.lineTo(p.x * W, p.y * H) : g.moveTo(p.x * W, p.y * H)); g.stroke(); }
  if (cam.ema != null) { const b = lms[hot[1]]; g.save(); g.translate(b.x * W, b.y * H); if (cam.el?.classList.contains('mirror')) g.scale(-1, 1);
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(W / 22)}px Inter, system-ui, sans-serif`; g.fillText(`${Math.round(cam.ema)}°`, 14, -14); g.restore(); }
}
function camCount() {
  const n = cam.st.reps, el = cam.el.querySelector('.cam-n'); el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  cam.el.querySelector('[data-cam="save"]').textContent = `Ghi ${n} rep vào hiệp`;
}
function camCueSet(t, kind = '') { if (!cam) return; const el = cam.el.querySelector('.cam-cue'); el.textContent = t; el.className = `cam-cue ${kind}`; cam.lastCue = Date.now(); }
function camSay(t) {
  if (!cam?.snd || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'vi-VN'; u.rate = 1.15; speechSynthesis.speak(u); } catch (e) {}
}
function camCancelAuto() { if (cam?.auto) { clearTimeout(cam.auto); cam.auto = null; } }
function camAutoSave() { if (!cam || !cam.st.reps) return; camSay(`Xong ${cam.st.reps} rep`); camSave(); }
// Puts the count into the first unfinished set of the exercise and ticks it (starts the rest timer as usual).
function camSave() {
  const c = cam; if (!c) return;
  const n = c.st.reps, i = c.i, ex = S.active?.exercises[i];
  closeCam();
  if (!n || !ex) return;
  let j = ex.sets.findIndex(s => !s.done && s.type !== 'w'); if (j < 0) j = ex.sets.findIndex(s => !s.done);
  if (j < 0) { ex.sets.push({ w: ex.sets[ex.sets.length - 1]?.w ?? '', r: '', done: false }); j = ex.sets.length - 1; }
  ex.sets[j].r = String(n); focusEx = i;
  A.toggleSet({ i: String(i), j: String(j) });
  toast(`Đã ghi ${n} rep · hiệp ${j + 1}`);
}
function camAct(a, d) {
  const c = cam; if (!c) return;
  if (a === 'close') closeCam();
  else if (a === 'save') camSave();
  else if (a === 'reset') { camCancelAuto(); c.st = { reps: 0 }; c.ready = 0; c.ema = null; c.prev = null; camCount(); camCueSet('Đứng yên ở tư thế bắt đầu'); }
  else if (a === 'flip') { c.facing = c.facing === 'user' ? 'environment' : 'user'; camStart(); }
  else if (a === 'snd') { c.snd = !c.snd; S.settings.camVoice = c.snd; save(); c.el.querySelector('[data-cam="snd"]').classList.toggle('on', c.snd); toast(c.snd ? 'Đọc số rep: bật' : 'Đọc số rep: tắt'); }
  else if (a === 'mode') { c.mode = d.v; c.st = { reps: 0 }; c.ready = 0; c.ema = null; camCount(); c.el.querySelectorAll('[data-cam="mode"]').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); }
}
function closeCam() {
  if (!cam) return;
  camCancelAuto(); cam.run = false; cancelAnimationFrame(cam.raf); cam.stream?.getTracks().forEach(t => t.stop());
  try { speechSynthesis.cancel(); } catch (e) {}
  cam.el.remove(); cam = null;
}

/* ----- bar path and rep speed (velocity-based training) -----
   The bar is followed through the hands (shoulders for push-ups). Image units are turned into metres using the
   person's height: nose to ankles ≈ 93% of height, measured while they stand still before the set. */
function barPoint(mode, l) { const [a, b] = mode === 'push' ? [11, 12] : [15, 16]; return { x: (l[a].x + l[b].x) / 2, y: (l[a].y + l[b].y) / 2 }; }
function barTrack(c, lms, t = performance.now()) {
  if (!lms) return;
  const p = barPoint(c.mode, lms); p.t = t;
  c.trail = [...(c.trail || []), p].slice(-90); c.track = [...(c.track || []), p].filter(q => t - q.t < 15000);
  if (c.ready < 10 && c.mode !== 'push') { const span = (lms[27].y + lms[28].y) / 2 - lms[0].y; if (span > .3) c.mpu = ((S.profile?.height || 170) / 100 * .93) / span; }
}
// Lifting part of the last rep: from its lowest point to the highest point after it. Returns m/s or null.
function repSpeed(track, mpu) {
  if (!mpu || track.length < 4) return null;
  let lo = 0; track.forEach((p, i) => { if (p.y > track[lo].y) lo = i; });
  let hi = lo; for (let i = lo; i < track.length; i++) if (track[i].y < track[hi].y) hi = i;
  const dt = (track[hi].t - track[lo].t) / 1000, dy = (track[lo].y - track[hi].y) * mpu;
  return dt > .15 && dy > .08 ? dy / dt : null;
}
function barRep(c) {
  if (c.mode === 'push') { c.track = []; return; }
  const v = repSpeed(c.track || [], c.mpu); c.track = [];
  if (v == null) return;
  c.vels = [...(c.vels || []), v]; const best = Math.max(...c.vels.slice(0, 2)), loss = Math.round((1 - v / best) * 100);
  const el = c.el.querySelector('.cam-vbt');
  if (el) el.innerHTML = `Rep ${c.st.reps}: <b>${fmtNum(Math.round(v * 100) / 100)} m/s</b>${c.vels.length > 1 ? ` · ${loss > 0 ? 'chậm hơn ' + loss + '%' : 'nhanh như đầu hiệp'}` : ''}`;
  if (c.vels.length > 2 && loss >= 25) camCueSet(`Tốc độ giảm ${loss}%: còn khoảng 1–2 rep là hết sức`, 'warn');
}
