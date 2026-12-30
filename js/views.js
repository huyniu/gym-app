// Remaining screens (progress, settings, recovery, library, more), headers and render().
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

let progMetric = 'best', progIn = false, progTop = 0; // progIn: the lift was opened from the list of all lifts, progTop: how far that list was scrolled
// Exercise picker for the progress page: picture, names, sessions and best weight; most recent first.
function openProgPicker() {
  openSheet(`<div class="sheet-h"><h3>Chọn bài</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <input id="progQ" class="search" placeholder="Tìm bài…" autocomplete="off"><div id="progList"></div>`);
  renderProgList('');
}
function renderProgList(q) {
  const f = fold(q.trim()), last = {};
  S.workouts.forEach(w => w.exercises.forEach(e => { last[e.name] = Math.max(last[e.name] || 0, w.startedAt); }));
  const names = Object.keys(last).filter(n => exMatch(n, f)).sort((a, b) => last[b] - last[a]);
  $('#progList').innerHTML = names.map(n => { const cardio = isCardio(n), timed = isTimed(n), b = bestOf(n), k = S.workouts.filter(w => w.exercises.some(e => e.name === n)).length;
    const right = cardio ? 'Cardio' : timed ? 'Giữ tĩnh' : b.maxW ? fmtNum(b.maxW) + ' kg' : '';
    return `<button class="ex-row2${n === progEx ? ' on' : ''}" data-act="progSet" data-name="${esc(n)}">${exThumbSm(n)}<span class="grow"><b>${esc(n)}</b><small>${esc(EX_VI[n] || '')}${EX_VI[n] ? ' · ' : ''}${k} buổi · ${agoText((Date.now() - last[n]) / 36e5).toLowerCase()}</small></span><span class="prog">${right}</span></button>`; }).join('') || '<div class="empty">Không tìm thấy</div>';
}
function weeklyVolumeChart() {
  if (S.workouts.length < 2) return '';
  const curWs = weekStart(), vals = [], labels = [];
  for (let i = 7; i >= 0; i--) {
    const ws = curWs - i * 7 * 864e5, we = ws + 7 * 864e5;
    const wsList = S.workouts.filter(w => w.startedAt >= ws && w.startedAt < we);
    if (!vals.length && !wsList.length) continue;
    vals.push(Math.round(wsList.reduce((a, w) => a + volume(w), 0)));
    labels.push(new Date(ws).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' }));
  }
  const open = vals[vals.length - 1] > 0; if (!open) { vals.pop(); labels.pop(); } // nothing yet this week: the line ends with last week
  if (vals.length < 2) return '';
  return foldCard('pvol', 'Khối lượng mỗi tuần', fmtNum(Math.round(vals[vals.length - 1] / 100) / 10) + ' tấn', chart(vals, labels, { unit: ' kg', open, diff: false }));
}
// One set = one cell. rec: this set beat everything before it
function setCell(s, name, rec, cls = '') {
  const cardio = isCardio(name), timed = isTimed(name), w = num(s.w), W = fmtNum(kgShow(name, w)), tag = s.type ? `<i>${esc(s.type.toUpperCase())}</i>` : '';
  const [a, b] = cardio ? [`${fmtNum(s.r)}`, `phút${w ? `, ${fmtNum(w)} km` : ''}`] : timed ? [fmtNum(s.r), `giây${w ? `, ${W} ${wUnit(name)}` : ''}`] : w ? [W + (isLb(name) ? ' lb' : ''), '×' + s.r] : [fmtNum(s.r), 'rep'];
  return `<span class="sc${rec ? ' rec' : ''}${s.type === 'w' ? ' wu' : ''}${cls ? ' ' + cls : ''}"><b>${a}</b><small>${b}${tag}</small></span>`;
}
function progRows(pts) {
  let top = 0; const plain = isCardio(progEx) || isTimed(progEx);
  const rows = pts.map((p, i) => { const v = p.sets.map(s => s.type === 'w' ? 0 : plain ? num(s.r) : e1rm(num(s.w), num(s.r)) || num(s.r) / 1e3), m = Math.max(0, ...v), hit = i && m > top + 1e-6 ? v.indexOf(m) : -1; top = Math.max(top, m); return { p, hit }; }).reverse().slice(0, 15);
  const n = Math.max(1, ...rows.map(r => Math.min(5, r.p.sets.length)));
  return `<div class="section-h"><h2>Các buổi gần đây</h2>${rows.some(r => r.hit >= 0) ? '<span class="sc-k">Kỷ lục mới</span>' : ''}</div><div class="scs${n > 3 ? ' many' : ''}" style="--n:${n}">${n > 1 ? `<div class="sc-h"><span>Hiệp</span>${Array.from({ length: n }, (_, k) => `<span>${k + 1}</span>`).join('')}</div>` : ''}${rows.map(({ p, hit }) => `<div><time>${dMon(p.t)}</time><div>${p.sets.map((s, k) => setCell(s, progEx, k === hit)).join('')}</div></div>`).join('')}</div>`;
}
function viewProgress() {
  const names = [...new Set(S.workouts.flatMap(w => w.exercises.map(e => e.name)))].sort((a, b) => a.localeCompare(b));
  if (!names.length) return `<div class="empty">${niu('up', 'n-e')}Chưa có dữ liệu.<br>Tiến độ từng bài tập sẽ hiện ở đây sau khi bạn tập.</div>`;
  if (!names.includes(progEx)) { progEx = null; return progAll(); }
  const cardio = isCardio(progEx), timed = isTimed(progEx);
  const pts = S.workouts.filter(w => w.exercises.some(e => e.name === progEx)).map(w => {
    const e = w.exercises.find(e => e.name === progEx), ws = workSets(e.sets);
    if (cardio) {
      const mins = e.sets.reduce((a, s) => a + s.r, 0), km = e.sets.reduce((a, s) => a + s.w, 0);
      return { t: w.startedAt, mins, km, spd: mins > 0 && km > 0 ? Math.round(km / (mins / 60) * 10) / 10 : 0, sets: e.sets };
    }
    if (timed) {
      const maxS = ws.length ? Math.max(...ws.map(s => s.r)) : 0, totS = ws.reduce((a, s) => a + s.r, 0);
      return { t: w.startedAt, maxS, totS, sets: e.sets };
    }
    return { t: w.startedAt, best: ws.length ? Math.max(...ws.map(s => e1rm(s.w, s.r))) : 0, maxW: ws.length ? Math.max(...ws.map(s => s.w)) : 0,
      vol: ws.reduce((a, s) => a + s.w * s.r, 0), sets: e.sets };
  }).reverse();
  const sp = spanCut(pts), recent = sp.rows, line = (k, unit, next) => { const c = spanThin(recent, k, true); return chart(c.map(p => round1(p.v)), c.map(p => spanDay(p.t, c)), { unit, t: c.map(p => p.t), next: sp.far ? null : next }) + sp.seg; };
  if (cardio) {
    const mKey = ['mins', 'km', 'spd'].includes(progMetric) ? progMetric : 'mins';
    const mLbl = { mins: ['Phút', 'Thời gian (phút)', ' p'], km: ['Quãng đường', 'Quãng đường (km)', ' km'], spd: ['Tốc độ', 'Tốc độ TB (km/h)', ' km/h'] };
    const totMins = Math.round(pts.reduce((a, p) => a + p.mins, 0)), maxKm = Math.max(0, ...pts.map(p => p.km));
    return `
      <button class="ex-row2 prog-cur" data-act="progPick">${exThumbSm(progEx)}<span class="grow"><b>${esc(exTitle(progEx))}</b><small>${esc(progEx)}</small></span>${ic('chev')}</button>
      <div class="stats mt">
        <div class="stat"><b>${fmtNum(totMins)}</b><span>Tổng phút</span></div>
        <div class="stat"><b>${fmtNum(Math.round(maxKm * 10) / 10)}</b><span>Xa nhất (km)</span></div>
        <div class="stat"><b>${pts.length}</b><span>Buổi đã tập</span></div>
      </div>
      <div class="pl">
        <div class="seg">${Object.entries(mLbl).map(([k, [l]]) => `<button class="${mKey === k ? 'on' : ''}" data-act="metric" data-k="${k}">${l}</button>`).join('')}</div>
        ${line(mKey, mLbl[mKey][2])}
      </div>
    ${progRows(pts)}`;
  }
  if (timed) {
    const tKey = ['maxS', 'totS'].includes(progMetric) ? progMetric : 'maxS';
    const maxHold = Math.max(0, ...pts.map(p => p.maxS)), totAll = pts.reduce((a, p) => a + p.totS, 0);
    return `
      <button class="ex-row2 prog-cur" data-act="progPick">${exThumbSm(progEx)}<span class="grow"><b>${esc(exTitle(progEx))}</b><small>${esc(progEx)}</small></span>${ic('chev')}</button>
      <div class="stats mt">
        <div class="stat"><b>${fmtNum(maxHold)}s</b><span>Giữ lâu nhất</span></div>
        <div class="stat"><b>${fmtNum(totAll)}s</b><span>Tổng thời gian</span></div>
        <div class="stat"><b>${pts.length}</b><span>Buổi đã tập</span></div>
      </div>
      <div class="pl">
        <div class="seg"><button class="${tKey === 'maxS' ? 'on' : ''}" data-act="metric" data-k="maxS">Lâu nhất (s)</button><button class="${tKey === 'totS' ? 'on' : ''}" data-act="metric" data-k="totS">Tổng giây</button></div>
        ${line(tKey, ' giây')}
      </div>
      ${liftAdvice(progEx)}
    ${progRows(pts)}`;
  }
  const sKey = ['best', 'maxW', 'vol'].includes(progMetric) ? progMetric : 'best';
  const b = bestOf(progEx);
  const metricLabel = { best: 'Ước tính 1RM (kg)', maxW: 'Mức tạ cao nhất (kg)', vol: 'Khối lượng (kg × reps)' };
  return `
    <button class="ex-row2 prog-cur" data-act="progPick">${exThumbSm(progEx)}<span class="grow"><b>${esc(exTitle(progEx))}</b><small>${esc(progEx)}</small></span>${ic('chev')}</button>
    <div class="stats mt">
      <div class="stat"><b>${fmtNum(b.maxW)}<small>kg</small></b><span>Tạ cao nhất</span></div>
      <div class="stat"><b>${fmtNum(Math.round(b.best * 10) / 10)}<small>kg</small></b><span>1RM ước tính</span></div>
      <div class="stat"><b>${pts.length}</b><span>Buổi đã tập</span></div>
    </div>
    <div class="pl">
      <div class="seg">
        ${Object.keys(metricLabel).map(k => `<button class="${sKey === k ? 'on' : ''}" data-act="metric" data-k="${k}">${{best:'1RM',maxW:'Tạ max',vol:'Khối lượng'}[k]}</button>`).join('')}
      </div>
      ${line(sKey, ' kg', sKey === 'best' ? liftNext(pts.slice(-30), 'best') : null)}
    </div>
    ${liftAdvice(progEx)}
    ${progRows(pts)}`;
}

// Settings: how much this app keeps on the phone (app data in localStorage + photos/cache reported by the browser).
async function fillSnaps() {
  const l = await snapList(), el = $('#snapBox'); if (!el) return;
  el.innerHTML = l.length ? `<h4>Bản lưu trong máy</h4>${l.map(x => `<button class="fc2-l" data-act="snapBack" data-t="${x.t}"><span class="grow">${esc(x.why || capFirst(dayLabel(dayKey(x.t))))}<small>${x.why ? fmtDate(x.t) + ', ' : ''}${hhmm(x.t)}, ${x.n} buổi</small></span><em>Quay lại</em></button>`).join('')}<div class="muted small mt">App tự lưu mỗi ngày, giữ 7 bản. Xóa app là mất cả các bản này, nên vẫn cần Xuất.</div>` : '';
}
async function fillStorage() {
  fillSnaps();
  const el = $('#storeUse'); if (!el) return;
  let ls = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gymlog') && !(bigState && k === KEY)) ls += (k.length + (localStorage.getItem(k) || '').length) * 2; }
  if (bigState) { const { photos, mealQueue, ...log } = S; ls += JSON.stringify(log).length * 2; } // kept in the big store
  const mb = b => b >= 1048576 ? fmtNum(Math.round(b / 104857.6) / 10) + ' MB' : fmtNum(Math.max(1, Math.round(b / 1024))) + ' KB';
  let txt = `Dữ liệu ghi chép: <b>${mb(ls)}</b>`;
  try { const e = await navigator.storage?.estimate?.(); if (e?.usage) txt += ` · Tổng app (cả ảnh và bộ nhớ đệm): <b>${mb(e.usage)}</b>`; } catch (e) { /* not supported */ }
  if ($('#storeUse')) $('#storeUse').innerHTML = txt;
}
// A card folded down to one line: title and current value. It stays open across render().
const foldOpen = new Set();
const revList = (all, key, n = 4) => { const P = { pr: 0, warn: 1 }, items = [...all].sort((a, b) => (P[a[0]] ?? 2) - (P[b[0]] ?? 2)); // what matters must not end up folded
  const h = ([k, t]) => `<div class="rev-i"><span style="color:${REV_IC[k][1]}">${ic(REV_IC[k][0])}</span><span>${esc(t)}</span></div>`, cut = items.length > n + 1 ? n : items.length;
  return `<div class="rev">${items.slice(0, cut).map(h).join('')}</div>${cut < items.length ? foldCard(key, `Xem thêm ${items.length - cut} nhận xét`, '', items.slice(cut).map(h).join('')) : ''}`; };
document.addEventListener('toggle', e => { const k = e.target.dataset?.fold; if (k) foldOpen[e.target.open ? 'add' : 'delete'](k); }, true);
const foldCard = (key, title, val, body, cls = '') => `<details class="fc2 ${cls}" data-fold="${key}"${foldOpen.has(key) ? ' open' : ''}><summary><span class="grow">${title}</span>${val ? `<em>${val}</em>` : ''}${ic('chev')}</summary><div class="fc2-b">${body}</div></details>`;
/* ---------- numbers that look wrong ----------
   Old entries nobody questioned: sessions left running, a lift far above all others, a body number out of line, a meal whose kcal
   cannot hold its macros. "Đúng rồi" keeps an entry out of the list for good. */
const durMin = w => (w.endedAt - w.startedAt) / 6e4;
function usualMin(w) { // what a session like this one normally takes
  const l = S.workouts.filter(x => x !== w && sameKind(x, w) && durMin(x) >= 10 && durMin(x) <= 180).map(durMin).sort((a, b) => a - b);
  return Math.round(l.length ? l[l.length >> 1] : Math.max(20, Math.min(120, w.exercises.reduce((n, e) => n + e.sets.length, 0) * 3)));
}
function oddData() {
  const out = [], ok = new Set(S.oddOk || []), add = (key, t, title, sub, fix, act, id, v) => { if (!ok.has(key)) out.push({ key, t, title, sub, fix, act, id, v }); };
  const dm = t => { const d = new Date(t); return `${d.getDate()}/${d.getMonth() + 1}`; }, tops = {};
  for (const w of S.workouts) {
    if (durMin(w) > 240) { const u = usualMin(w); add('d' + w.id, w.startedAt, `${plainName(w.name)}, ${dm(w.startedAt)}`, `Dài ${fmtNum(Math.round(durMin(w) / 6) / 10)} giờ, buổi này thường ${u} phút`, `Đặt ${u} phút`, 'oddDur', w.id, u); }
    for (const e of w.exercises) if (!isCardio(e.name) && !isTimed(e.name)) { const m = Math.max(0, ...workSets(e.sets).map(s => num(s.w))); if (m > 0) (tops[e.name] = tops[e.name] || []).push([m, w]); }
  }
  for (const [name, l] of Object.entries(tops)) {
    if (l.length < 3) continue; const s = [...l].sort((a, b) => b[0] - a[0]), [m, w] = s[0], m2 = s[1][0];
    if (m > m2 * 1.6 && m > m2 + 10) add(`l${w.id}|${name}|${m}`, w.startedAt, `${exTitle(name)}, ${dm(w.startedAt)}`, `${fmtNum(kgShow(name, m))} ${wUnit(name)}, các buổi khác cao nhất ${fmtNum(kgShow(name, m2))} ${wUnit(name)}`, 'Sửa buổi', 'dayEditW', w.id);
  }
  for (const [k, lb, u] of [['w', 'Cân nặng', 'kg'], ['waist', 'Vòng bụng', 'cm']]) {
    const l = bodyLog().filter(b => b[k]);
    l.forEach((b, i) => { const p = l[i - 1], n = l[i + 1] || l[i - 2]; if (!p || b.t - p.t > 45 * 864e5) return; const d = (b[k] - p[k]) / p[k];
      if (Math.abs(d) >= .08 && (!n || Math.sign(b[k] - n[k]) === Math.sign(d) && Math.abs(b[k] - n[k]) / n[k] >= .08)) add(`b${b.id}${k}${b[k]}`, b.t, `${lb}, ${dm(b.t)}`, `${fmtNum(b[k])} ${u}, lần trước ${fmtNum(p[k])} ${u}`, 'Sửa số', 'editBody', b.id); });
  }
  for (const f of Object.values(S.food || {}).flat()) { const m = 4 * (f.p || 0) + 4 * (f.c || 0) + 9 * (f.f || 0);
    if (m > 100 && f.kcal < m * .4 || f.kcal > 4000) add(`f${f.id}|${Math.round(f.kcal)}`, f.t, `${f.name}, ${dm(f.t)}`, f.kcal > 4000 ? `${fmtNum(Math.round(f.kcal))} kcal cho một món` : `${fmtNum(Math.round(f.kcal))} kcal, đạm bột béo cộng lại ${fmtNum(Math.round(m))} kcal`, 'Sửa món', 'foodEdit', f.id); }
  return out.sort((a, b) => b.t - a.t);
}
function openOdd() {
  const l = oddData();
  openSheet(`<div class="sheet-h"><h3>Soát số liệu</h3><button class="link" data-act="closeSheet">Đóng</button></div>${l.length ? l.slice(0, 30).map(x => `<div class="odd"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small><div class="row gap"><button class="btn grow" data-act="${x.act}" data-id="${esc(x.id)}" data-v="${x.v || ''}">${x.fix}</button><button class="btn grow" data-act="oddOk" data-k="${esc(x.key)}">Đúng rồi</button></div></div>`).join('') + (l.length > 30 ? `<p class="muted small mt">và ${l.length - 30} chỗ nữa</p>` : '') : `<div class="empty">${niu('go', 'n-e')}Không có số nào lạ</div>`}`);
}

function viewSettings() {
  const on = k => S.settings[k] !== false, sw = (k, l, v) => `<button class="swr" role="switch" aria-checked="${!!v}" data-act="toggleSetting" data-k="${k}"><span class="grow">${l}</span><i class="${v ? 'on' : ''}"></i></button>`;
  const g = goalDeadline(), key = hasKey();
  return `<div class="fcs st-g">${grp(cloudRow())}<h2>Tập luyện</h2><div class="gp">
    ${foldCard('rest', li('clock') + 'Nghỉ giữa hiệp', fmtDur(S.settings.rest * 1000), `<div class="seg">${[60, 90, 120, 180].map(v => `<button class="${S.settings.rest === v ? 'on' : ''}" data-act="setRest" data-v="${v}">${fmtDur(v * 1000)}</button>`).join('')}</div>`)}
    ${foldCard('sound', li('sound') + 'Âm thanh', on('sound') ? 'Bật' : 'Tắt', `${sw('sound', 'Tiếng bíp', on('sound'))}${sw('countdownBeep', 'Đếm 3-2-1', on('countdownBeep'))}${sw('voiceNext', 'Đọc hiệp kế tiếp', S.settings.voiceNext)}${sw('mediaSession', 'Hiện bài trên màn khóa', S.settings.mediaSession)}<button class="btn big mt" data-act="testBeep">Thử tiếng</button>`)}
    ${sw('live', li('cube') + 'Cơ thể 3D sống', on('live'))}
    <button class="fc2-l" data-act="plateCfg"><span class="grow">${li('barbell')}Tạ của phòng</span><em>Thanh ${fmtNum(barKg())}, máy ${fmtNum(machineStep())} kg</em>${ic('chev')}</button>
    ${foldCard('event', li('trophy') + 'Mục tiêu', esc(g.label), `<div class="edit-meta" style="grid-template-columns:1fr 1fr;margin-top:0">
        <label>Tên<input id="setGoalLabel" value="${esc(g.label)}" placeholder="Tết"></label>
        <label>Ngày<input type="date" id="setGoalDate" value="${esc(g.date)}"></label></div>`)}</div>
    <h2>Ăn và ngủ</h2><div class="gp">
    ${foldCard('sleep', li('moon') + 'Giấc ngủ', `${fmtNum(sleepGoal().h)} giờ`, `<div class="row gap" style="margin-bottom:10px"><span class="grow">Lên giường trước</span>${tip('sleep')}<label class="slot-time"><input type="time" id="setBed" value="${esc(sleepGoal().bed)}" aria-label="Giờ đi ngủ mục tiêu"></label></div>
      <div class="seg">${[7, 7.5, 8, 8.5, 9].map(v => `<button class="${sleepGoal().h === v ? 'on' : ''}" data-act="setSleepH" data-v="${v}">${fmtNum(v)}h</button>`).join('')}</div>`)}
    ${foldCard('supps', li('drop') + 'Bổ sung', (S.settings.supps || []).length || '', `<input id="setSupps" placeholder="Creatine, Whey" aria-label="Thực phẩm bổ sung, cách nhau dấu phẩy" value="${esc((S.settings.supps || []).join(', '))}">`)}</div>
    <h2>Ứng dụng</h2><div class="gp">
    ${foldCard('ai', li('chat') + 'AI', key ? AI[aiProv()].name : 'Chưa có key', `<div class="row gap" style="margin-bottom:10px"><div class="seg grow">${[['gemini', 'Gemini'], ['claude', 'Claude']].map(([k, l]) => `<button class="${aiProv() === k ? 'on' : ''}" data-act="setAi" data-v="${k}">${l}</button>`).join('')}</div>${tip('ai')}</div>
      <input id="apiKey" type="password" placeholder="${key ? 'Đã lưu …' + esc(getKey().slice(-4)) + ', dán key mới để thay' : AI[aiProv()].hint}" autocomplete="off" autocorrect="off" spellcheck="false">
      <div class="row gap mt"><button class="btn grow" data-act="saveKey">Lưu key</button><button class="btn grow" data-act="testKey" ${key ? '' : 'disabled'}>Thử kết nối</button></div>
      ${aiProv() === 'gemini' && key ? `<button class="btn big mt" data-act="aiSpeed">${ic('bolt')} Chọn model nhanh nhất</button><div class="small muted mt">${esc(gemModel())}${lastAI ? `, ${(lastAI.ms / 1000).toFixed(1).replace('.', ',')} giây` : ''}</div>` : ''}
      ${key ? '<button class="text-btn" data-act="clearKey">Xóa key</button>' : ''}`)}
    ${foldCard('remind', li('bell') + 'Nhắc ghi chép', '23:55', `<ol class="steps small">
        <li>Mở app <b>Phím tắt</b>, tab <b>Tự động hóa</b>, bấm <b>+</b>.</li>
        <li><b>Thời gian trong ngày</b>: 23:55, hằng ngày, <b>Chạy ngay lập tức</b>.</li>
        <li>Thêm tác vụ <b>Hiển thị thông báo</b> rồi bấm Xong.</li></ol>`)}
    <button class="fc2-l" data-act="oddOpen"><span class="grow">${li('check')}Soát số liệu</span><em>${(n => n ? `${n} chỗ lạ` : 'Ổn')(oddData().length)}</em>${ic('chev')}</button>
    </div><h2>Dữ liệu và máy</h2><div class="gp">${foldCard('backup', li('download') + 'Sao lưu', S.lastBackup ? agoText((Date.now() - S.lastBackup) / 36e5) : 'Chưa có', `<div class="row gap"><button class="btn grow" data-act="exportData">Xuất</button><button class="btn grow" data-act="importData">Nhập</button>${tip('backup')}</div>
      <button class="rk-b" data-act="bkLock"><span class="grow">Mật khẩu file sao lưu</span><b>${bkLocked() ? 'Đang bật' : 'Chưa đặt'}</b>${ic('chev')}</button><button class="btn big mt" data-act="exportCsv">Xuất CSV</button><button class="btn big mt" data-act="imOpen">Lấy từ Hevy, Strong</button><div class="muted small mt">Ảnh body sao lưu riêng trong kho ảnh.</div><div class="muted small" id="storeUse">Đang tính dung lượng…</div><div id="snapBox"></div>`)}${oldRow()}${(setTimeout(fillStorage, 0), '')}
    ${foldCard('install', li('phone') + 'Cài lên iPhone', '', '<div class="muted">Mở bằng Safari, bấm <b>Chia sẻ</b>, chọn <b>Thêm vào MH chính</b>.</div>')}
    ${foldCard('credit', li('camera') + 'Nguồn ảnh', '', `<div class="muted small">Ảnh bài tập: <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener" style="color:var(--accent)">free-exercise-db</a> (Unlicense). Hình cơ thể 3D: <a href="https://github.com/robin38n/human-muscle-rig" target="_blank" rel="noopener" style="color:var(--accent)">human-muscle-rig</a> © 2026 Robin Neubauer, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" style="color:var(--accent)">CC BY 4.0</a>, dựng từ <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" target="_blank" rel="noopener" style="color:var(--accent)">BodyParts3D</a> © The Database Center for Life Science, CC BY 4.0; đã lược bớt và tô màu lại. Ảnh món ăn đã thu nhỏ và cắt vuông:</div>
        ${[...new Map(Object.entries(DISH_SRC).map(([n, x]) => [x[0], [n, x]])).values()].map(([n, [file, who, lic, licUrl, page]]) =>
          `<div class="muted" style="margin-top:6px">${esc(n)}: <a href="${esc(page)}" target="_blank" rel="noopener" style="color:var(--accent)">${esc(file)}</a> · ${esc(who || 'không rõ tác giả')} · ${licUrl ? `<a href="${esc(licUrl)}" target="_blank" rel="noopener" style="color:var(--muted)">${esc(lic)}</a>` : esc(lic)}</div>`).join('')}`)}
    </div></div>
    <button class="text-btn danger" data-act="clearAll">Xóa toàn bộ dữ liệu</button>
    <div class="muted small" style="text-align:center">${APP_VERSION}</div>`;
}

function recOverall(r = recovery()) {
  const xs = Object.values(r).filter(x => x.lastH != null), use = xs.length ? xs : Object.values(r);
  const pct = Math.round(use.reduce((a, x) => a + x.pct, 0) / use.length);
  return { pct, label: pct >= 85 ? 'Sẵn sàng cao' : pct >= 60 ? 'Sẵn sàng vừa' : 'Cần nghỉ', color: recColor(pct) };
}
// sets of one muscle in the last eight weeks against its target. Blue: the week reached it
function muscleWeeks(m) {
  const [lo, hi] = SET_TARGET[m] || [4, 10], ws = Array.from({ length: 8 }, (_, i) => { const d = new Date(weekStart()); d.setDate(d.getDate() - 7 * (7 - i)); return d.getTime(); }), v = ws.map(t => weekSets(t)[m].n), mx = Math.max(hi, ...v);
  return `<div class="mw"><p><b>${subNum(v[7])}<small>hiệp tuần này</small></b><span>Nên ${lo}–${hi}</span></p><div class="mw-c" style="--lo:${(lo / mx * 100).toFixed(1)}%">${v.map((x, i) => `<i class="${x >= lo ? 'ok' : ''}${i === 7 ? ' now' : ''}" style="height:${Math.max(2, x / mx * 100).toFixed(1)}%"><em>${x ? subNum(x) : ''}</em></i>`).join('')}</div><div class="mw-l">${ws.map(t => `<span>${new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}</span>`).join('')}</div></div>`;
}
function openMuscle(m) {
  const r = recovery()[m];
  const hits = e => { const x = getEx(e.name); return x && (x.p.includes(m) || (x.s || []).includes(m)); };
  const sessions = S.workouts.filter(w => w.exercises.some(hits)).slice(0, 8);
  const names = new Set(S.workouts.flatMap(w => w.exercises.filter(hits).map(e => e.name))), main = x => getEx(x.n).p.includes(m), late = x => x.p[x.p.length - 1].t;
  const lifts = liftTrends().filter(x => names.has(x.n)).sort((a, b) => main(b) - main(a) || late(b) - late(a)).slice(0, 6), suggest = DEFAULT_EX.filter(n => EX_MAP[n].p.includes(m) && !names.has(n) && !painHit(n) && !noEx().includes(n)).sort((a, b) => (rankIn(b, m)?.score || 0) - (rankIn(a, m)?.score || 0)).slice(0, 4);
  openSheet(`<div class="sheet-h"><h3>${MUSCLES[m]}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="mstat"><b style="color:${r.lastH == null ? 'var(--muted)' : recColor(r.pct)}">${r.lastH == null ? '—' : r.pct + '%'}</b>
      <div><div>${r.lastH == null ? 'Chưa tập nhóm cơ này' : r.hoursLeft ? `Còn ~${r.hoursLeft} giờ để hồi phục hoàn toàn` : 'Đã hồi phục, sẵn sàng tập'}</div>
      <div class="muted small">Lần cuối: ${agoText(r.lastH)}</div></div></div>
    ${S.workouts.length ? muscleWeeks(m) : ''}
    ${lifts.length ? `<h4>Bài đã tập</h4>${lifts.map(x => trendRow(x, 'exProg')).join('')}` : ''}
    ${sessions.length ? `${foldCard('mhist', 'Lịch sử gần đây', sessions.length + ' buổi', sessions.map(w => `<div class="mhist">
      <div class="muted small">${fmtDate(w.startedAt)} · ${agoText((Date.now() - w.endedAt) / 36e5)}</div>
      ${exCells(w, hits)}
    </div>`).join(''))}` : '<div class="empty">Chưa có buổi tập nào cho nhóm cơ này.</div>'}
    ${suggest.length ? `<h4>Bài chưa thử</h4>${suggest.map(n => exRow(n, null, 'showEx', RANKS[m] && m)).join('')}` : ''}`);
}

let libGroup = 'all', libEquip = 'all', libQ = '', libSub = null; // libSub: the small muscle chosen on the body
// blue: chosen, dark blue: trained directly in the last four weeks
function libCols() {
  const near = new Set(S.workouts.filter(w => w.startedAt >= Date.now() - 28 * 864e5).flatMap(w => w.exercises.map(e => e.name))), on = new Set([...near].flatMap(n => Object.entries(exSubs(n)).filter(x => x[1] === 1).map(x => x[0])));
  return Object.fromEntries(SUB_KEYS.map(k => [k, k === libSub ? '#3d82ff' : on.has(k) ? '#2d4a80' : REC_GREY]));
}
function libBody() {
  const col = libCols();
  return `<div class="lb"${libQ.trim() ? ' hidden' : ''}>${recMaps ? ['front', 'back'].map(s => `<canvas class="lb-cv" data-side="${s}" width="${REC_W}" height="${REC_H}" role="img" aria-label="${s === 'front' ? 'Mặt trước' : 'Mặt sau'}, chạm vào cơ để chọn bài"></canvas>`).join('') : exFig(k => k === libSub ? 1 : col[k] !== REC_GREY ? .5 : 0, ' data-act="libTap"')}${libSub ? '' : `<p>Chạm vào cơ để chọn bài${S.workouts.length ? '<span><i></i>Tập trong 4 tuần qua</span>' : ''}</p>`}</div>`;
}
function viewLibrary() {
  return `<input class="search" id="libQ" placeholder="Tìm bài tập…" value="${esc(libQ)}" autocomplete="off" autocorrect="off">${libQ.trim() ? '' : `<button class="rk-b" data-act="rank"><span class="grow">Xếp hạng theo nghiên cứu</span>${ic('chev')}</button>`}${libBody()}${libSub ? `<div class="lb-h"><b>${SUBS[libSub][1]}</b><span id="lbN">${libNames().length} bài</span><button class="link" data-act="libSub" data-k="">Bỏ chọn</button></div>` : ''}
    <div class="chips${libSub ? '' : ' gb'}">${libSub ? SUB_GROUPS.find(g => g[1].includes(libSub))[1].map(k => `<button class="chip ${k === libSub ? 'on' : ''}" data-act="libSub" data-k="${k}">${SUBS[k][0]}</button>`).join('') // muscles next to it: some are too small to hit on the body
      : [['all', 'Tất cả'], ...Object.entries(GROUPS)].map(([k, l]) => `<button class="chip ${libGroup === k ? 'on' : ''}" data-act="libGroup" data-g="${k}">${(g => g ? figHtml(figSpec(SUB_KEYS.filter(s => g[1].includes(SUBS[s][2])))) : `<i>${ic(k === 'cardio' ? 'heart' : 'list')}</i>`)(PROG_G.find(g => g[0] === l))}${l}</button>`).join('')}</div>
    <div class="chips" style="margin-top:-6px">${EQUIP_FILTERS.map(([k, l]) => `<button class="chip ${libEquip === k ? 'on' : ''}" data-act="libEquip" data-eq="${k}">${l}</button>`).join('')}</div>
    <div id="libList">${libList()}</div>`;
}
function libNames() {
  const q = fold(libQ.trim());
  return [...DEFAULT_EX, ...S.customEx.filter(n => !EX_MAP[n])]
    .filter(n => { const x = getEx(n); return (libSub ? exSubs(n)[libSub] === 1 : libGroup === 'all' || x?.g === libGroup) && exEquipMatch(n, libEquip) && exMatch(n, q); });
}
function libList() {
  const names = libNames();
  const last = {}; if (libSub) { for (const w of S.workouts) for (const e of w.exercises) last[e.name] = Math.max(last[e.name] || 0, w.startedAt); }
  const sc = Object.fromEntries(names.map(n => [n, (libSub && subScore(n, libSub)) || rankTop(n)?.score || 0])); names.sort((a, b) => sc[b] - sc[a] || (last[b] || 0) - (last[a] || 0)); // always from the highest score down, by the number shown
  if (!names.length) return `<div class="empty">${niu('tired', 'n-e')}Không tìm thấy bài tập</div>`;
  return `<div class="pick-list${libQ.trim() ? '' : ' nq'}">${names.map(n => exRow(n, last[n] ? (Date.now() - last[n]) / 36e5 : null, 'showEx', null, sc[n])).join('')}</div>`;
}
// the lift's own line, a way to its progress page. Not while a workout is being edited or its page lies on top: leaving would lose the place
function exHistory(name) {
  const x = tab !== 'edit' && !document.querySelector('.wow-sum') && liftTrends().find(q => q.n === name); if (!x) return '';
  const sub = x.k === 'flat' ? x.stay + ' buổi' : x.d ? `${fmtSigned(round1(x.d))} ${x.u}` : agoText((Date.now() - x.p[x.p.length - 1].t) / 36e5);
  return `<button class="td-r xh ${x.k}" data-act="exProg" data-n="${esc(name)}"><span>${TREND[x.k] || 'Tiến độ'}</span>${tileLine(x.p.map(q => q.v), x.p.map(q => q.t))}<b>${fmtNum(round1(x.now))}<i>${x.u}${x.u === 'kg' || x.u === 'lb' ? ' 1RM' : ''}</i><small>${sub}</small></b></button>`;
}
function openExercise(name) {
  const x = getEx(name);
  const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(name + ' hướng dẫn kỹ thuật');
  const b = bestOf(name), n = S.workouts.filter(w => w.exercises.some(e => e.name === name)).length;
  const isCustom = S.customEx.includes(name) && !EX_MAP[name];
  openSheet(`<div class="sheet-h"><h3>${esc(exTitle(name))}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${EX_VI[name] ? `<div class="muted" style="margin:-4px 0 10px">${esc(name)}</div>` : ''}
    ${exImg(name, 0) ? `<div class="demo"><img src="${exImg(name, 0)}" alt="Tư thế bắt đầu">${exImg(name, 1) ? `<img class="f2" src="${exImg(name, 1)}" alt="Tư thế kết thúc" onerror="this.style.display='none'">` : ''}</div>` : ''}
    ${x && !x.p.length ? '<div class="muted small" style="margin:10px 0">Cardio, không tính vào phục hồi cơ</div>' : ''}
    ${x?.p.length ? exWhere(name, 'tabindex="-1" aria-hidden="true"', true) || exMuscles(name) : ''}
    ${exHistory(name)}${rankLine(name)}
    ${S.active ? `<button class="btn primary big mt" data-act="addExFromLib" data-name="${esc(name)}">${ic('plus')} Thêm vào buổi đang tập</button>` : ''}
    <a class="btn big yt" href="${yt}" target="_blank" rel="noopener">${ic('play')} Xem video mẫu</a>
    ${S.exNotes?.[name] ? `<div class="coach mt">${ic('edit')}<div class="grow"><div class="coach-k">Ghi chú của bạn</div>${esc(S.exNotes[name])}</div></div>` : ''}
    ${x?.steps?.length ? `<h4>Cách thực hiện</h4><ol class="steps">${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${x?.tips?.length ? `<h4>Lưu ý</h4><ul class="tips">${x.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    ${n ? `<h4>Thành tích của bạn</h4><div class="kv"><div><span>Đã tập</span><b>${n} buổi</b></div>${b.maxW ? `<div><span>Tạ cao nhất</span><b>${fmtNum(kgShow(name, b.maxW))} ${wUnit(name)}</b></div><div><span>1RM ước tính</span><b>${fmtNum(Math.round(kgShow(name, b.best) * 10) / 10)} ${wUnit(name)}</b></div>` : ''}</div>` : ''}
    ${isCustom || !x || !rankTop(name) ? '' : `<button class="text-btn" data-act="noExTap" data-n="${esc(name)}">${noEx().includes(name) ? 'Phòng đã có bài này' : 'Phòng tôi không có bài này'}</button>`}${noExHtml(name)}
    ${isCustom ? `<div class="row gap mt"><button class="btn grow" data-act="editCustomEx" data-name="${esc(name)}">${ic('edit')} Sửa nhóm cơ</button><button class="btn danger" data-act="delCustomEx" data-name="${esc(name)}">Xóa bài</button></div>` : ''}`, () => liveSync());
}
let muscleDraft = null;
// Own exercise: tap the body to choose its muscles (first tap: main, second: helping, third: off)
function openMuscleChooser(name, cb, editing) {
  const cur = S.exMeta[name] || {};
  muscleDraft = { name, p: [...(cur.p || [])], s: [...(cur.s || [])], load: cur.load || 'db', timed: !!cur.timed, cb: cb || (() => {}), editing: !!editing };
  openSheet(`<div class="sheet-h"><h3>${esc(name)}</h3><button class="link" data-act="closeSheet">${editing ? 'Đóng' : 'Bỏ qua'}</button></div><div id="mcBox"></div>
    <label class="rep-i mc-timed"><input type="checkbox" id="mcTimed" ${muscleDraft.timed ? 'checked' : ''}><span>Giữ theo giây, như Plank</span></label>
    <button class="btn primary big mt" data-act="mcSave">Lưu bài tập</button>`,
    () => { const d = muscleDraft; muscleDraft = null; if (d && !d.editing) d.cb(d.name); });
  renderMuscleChooser();
}
function renderMuscleChooser() {
  const d = muscleDraft, box = $('#mcBox'); if (!d || !box) return;
  box.innerHTML = `<div class="seg mc-load">${[['bb', 'Thanh đòn'], ['db', 'Tạ đơn'], ['machine', 'Máy'], ['cable', 'Cáp'], ['body', 'Tự trọng']].map(([k, l]) => `<button class="${d.load === k ? 'on' : ''}" data-act="mcLoad" data-v="${k}" aria-pressed="${d.load === k}">${l}</button>`).join('')}</div>
    ${exFig(k => d.p.includes(SUBS[k][2]) ? 1 : d.s.includes(SUBS[k][2]) ? .5 : 0, ' data-act="mcTap"')}
    ${d.p.length || d.s.length ? exRows(musNames(d.p.map(m => MUSCLES[m])) || 'Chưa chọn', musNames(d.s.map(m => MUSCLES[m])) || '<small>Chạm thêm lần nữa</small>') : '<div class="mc-hint">Chạm vào cơ bài này tập</div>'}`;
}

// More starts with the score of the day; tapping it opens the details
const DAY_IC = { 'Tập luyện': ['barbell', 'Tập'], 'Ăn uống': ['apple', 'Ăn'], 'Giấc ngủ': ['moon', 'Ngủ'], 'Theo dõi': ['edit', 'Ghi'] };
const dayRings = parts => `<span class="ds-p">${parts.map(([n, v, m]) => `<span class="${v >= m * .8 ? 'ok' : ''}"><i>${ic(DAY_IC[n][0])}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" class="bg"/>${ringArc(46, 0, v / m, 'm0')}</svg></i>${DAY_IC[n][1]}</span>`).join('')}</span>`;
function moreTop() { // today's score next to the six days before
  if (!S.profile && !S.workouts.length) return '';
  const l = Array.from({ length: 7 }, (_, i) => { const k = addDays(dayKey(), i - 6), d = dayScore(k); return [k, d.score, d.parts]; }), wd = k => { const d = dowOf(dayStart(k) + 432e5); return d < 7 ? 'T' + (d + 1) : 'CN'; };
  return `<button class="dsc" data-act="openDay" data-k="${l[6][0]}" aria-label="Điểm hôm nay ${l[6][1]} trên 100, hôm qua ${l[5][1]}"><span class="ds-r"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="bg"/>${ringArc(44, 0, l[6][1] / 100, 'm0')}</svg><b>${l[6][1]}</b></span>${dayRings(l[6][2])}<span class="dsc-b" aria-hidden="true">${l.map(([k, v], i) => `<span class="${i === 6 ? 'on' : ''}"><i style="height:${Math.max(4, Math.round(v * .4))}px"></i>${wd(k)}</span>`).join('')}</span></button>`;
}
function viewMore() {
  const wy = wrapYear(), row = ([attr, i, l, r]) => `<button class="lib-item" ${attr}><span class="ti-big">${ic(i)}</span><div class="grow">${l}</div>${r ? `<small>${r}</small>` : ''}<span class="chev">${ic('chev')}</span></button>`;
  const bk = daysAgo(S.lastBackup);
  return `<input id="findQ" type="search" class="search find" placeholder="Tìm, hoặc ghi “ăn phở bò”" aria-label="Tìm chức năng, bài tập, hoặc ghi nhanh" autocomplete="off" autocorrect="off"><div id="findOut"></div><div class="more-b">${moreTop()}${moreTiles()}<div class="lst">${[
    ...(wrapStats(wy) ? [['data-act="wrapped"', 'star', `Năm ${wy} của bạn`]] : []),
    ...((n => n ? [['data-act="oddOpen"', 'info', 'Số liệu lạ', `${n} chỗ`]] : [])(oddData().length)),
    [go('settings'), 'sliders', 'Cài đặt', cloudJob() ? cloudJob()[0] : cloudSafe() ? 'Đã đồng bộ' : S.workouts.length ? bk == null ? 'Chưa sao lưu' : bk ? `Sao lưu ${bk} ngày trước` : 'Đã sao lưu hôm nay' : '']].map(row).join('')}</div></div>`;
}

const TABS = [['workout', 'Tập'], ['recovery', 'Cơ thể'], ['nutrition', 'Thực đơn'], ['more', 'Thêm']];
const TITLES = { life: 'Một ngày', health: 'Sức khỏe', desk: 'Đời sống', profile: 'Hồ sơ', vault: 'Kho ảnh body', workout: 'Tập luyện', recovery: 'Phục hồi cơ', nutrition: 'Thực đơn', library: 'Thư viện bài tập', more: 'Thêm', body: 'Cơ thể', history: 'Lịch sử', progress: 'Tiến độ', settings: 'Cài đặt', edit: 'Sửa buổi tập' };
const backFrom = {}; // page -> the page it was opened from
const SUB = ['library', 'history', 'progress', 'settings', 'body', 'vault', 'profile', 'life', 'health', 'desk'];
function render() {
  dayRoll();
  document.body.classList.toggle('on-active', tab === 'workout' && !!S.active);
  document.body.classList.toggle('on-home', tab === 'workout' && !S.active);
  document.body.classList.toggle('on-vault', tab === 'vault');
  if (tab !== 'vault' && vault.key) vaultLock();
  $('#hdr').innerHTML = tab === 'workout' && S.active ? abar2()
    : tab === 'workout' ? homeHeader() : tab === 'recovery' ? recHeader()
    : tab === 'nutrition' && S.profile && !nutEdit ? foodHeader() : tab === 'more' ? dialHead('Thêm')
    : `<h1>${SUB.includes(tab) ? `<button class="back" ${tab === 'progress' && progEx && progIn ? 'data-act="progAll"' : `data-act="tab" data-back="1" data-tab="${backFrom[tab] || (tab === 'vault' ? 'body' : ['life', 'desk', 'health'].includes(tab) ? 'settings' : 'more')}"`} aria-label="Quay lại">${ic('back')}</button>` : tab === 'edit' ? `<button class="back" data-act="cancelEdit" aria-label="Hủy sửa">${ic('back')}</button>` : ''}${TITLES[tab]}${tab === 'edit' ? '<button class="hd-s" data-act="saveEdit">Lưu</button>' : ''}</h1>`;
  main.innerHTML = cutHold(() => ({ workout: viewWorkout, recovery: viewRecovery, nutrition: viewNutrition, library: viewLibrary, more: viewMore, body: viewBody, vault: viewVault, profile: viewProfile, history: viewHistory, progress: viewProgress, settings: viewSettings, edit: viewEdit, life: viewLife, health: viewHealth, desk: viewDesk })[tab]());
  const cur = SUB.includes(tab) || tab === 'edit' ? 'more' : tab;
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${l}${k === 'workout' && S.active && tab !== 'workout' ? '<span class="dot"></span>' : ''}</button>`).join('');
  document.body.classList.toggle('dialed', tab === 'recovery' || !!main.querySelector('.hm, .eatn, .dsc, .me, .sg')); heroFill(); recPaint(); libPaint(); restDial(); rulerSettle();
}

