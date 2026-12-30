// A focus timer and slow breathing.
// The focus timer keeps the time it ends, not a countdown: iOS stops scripts while the app is out of sight, so the count is right on return but no sound can come from the background.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const focusMin = k => (S.focusLog?.[k] || []).reduce((a, x) => a + x.min, 0);
const calmMin = k => S.calmLog?.[k] || 0;
let focusIv = 0, breathRun = null, calmWake = null;
const calmScreen = async on => { try { if (on) calmWake = await navigator.wakeLock?.request('screen'); else { calmWake?.release(); calmWake = null; } } catch (e) { /* not allowed: the screen may dim */ } };

/* ---------- focus ---------- */
function focusLog(min, n, t = Date.now()) { const k = dayKey(t); S.focusLog = S.focusLog || {}; S.focusLog[k] = [...(S.focusLog[k] || []), { t, min, ...(n ? { n } : {}) }]; }
function focusTick(now = Date.now()) {
  const f = S.focus; if (!f) { clearInterval(focusIv); focusIv = 0; return; } const left = f.end - now;
  if (left <= 0) {
    focusLog(f.min, f.n, f.end); delete S.focus; save(); clearInterval(focusIv); focusIv = 0; calmScreen(false); const open = $('#fcT'); if (open) { sheetOnClose = null; closeSheet(); } render();
    if (left > -5000) beep(); toast(left > -6e4 ? `Xong ${f.min} phút tập trung. Nghỉ mắt 5 phút nhé` : `Phiên ${f.min} phút đã xong lúc ${hhmm(f.end)}`, 5000); return;
  }
  const s = Math.ceil(left / 1000), tx = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; document.querySelectorAll('.fc-t').forEach(e => { e.textContent = tx; });
  const r = $('#fcR'); if (r) r.style.strokeDashoffset = 100 * (1 - left / (f.min * 6e4));
}
const focusGo = () => { if (S.focus && !focusIv) focusIv = setInterval(focusTick, 500); focusTick(); };
function openFocus() {
  const f = S.focus, l = todosFor(dayKey()).filter(t => !t.done).slice(0, 5), n = focusMin(dayKey());
  if (f) {
    openSheet(`<div class="sheet-h"><h3>${esc(f.n || 'Tập trung')}</h3><button class="link" data-act="closeSheet">Thu nhỏ</button></div><div class="cm-o"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle id="fcR" cx="50" cy="50" r="46" pathLength="100"/></svg><b class="fc-t" id="fcT" role="timer"></b></div>
      <button class="btn big mt" data-act="focusStop">Dừng</button><p class="rk-tip">Rời app thì giờ vẫn chạy đúng, nhưng chuông chỉ kêu khi app đang mở.</p>`); focusGo(); return;
  }
  openSheet(`<div class="sheet-h"><h3>Tập trung</h3><button class="link" data-act="closeSheet">Đóng</button></div>${n ? `<p class="rk-tip">Hôm nay đã tập trung ${fmtNum(n)} phút.</p>` : ''}
    <label for="fcN">Làm việc gì</label><input id="fcN" maxlength="80" placeholder="Không bắt buộc" autocomplete="off">${l.length ? `<div class="lf-ideas mt">${l.map(t => `<button class="chip" data-act="focusPick" data-n="${esc(t.n)}">${esc(t.n)}</button>`).join('')}</div>` : ''}
    <div class="row gap mt cm-m">${[15, 25, 50].map(m => `<button class="btn grow${m === 25 ? ' primary' : ''}" data-act="focusStart" data-m="${m}">${m} phút</button>`).join('')}</div>`);
}

/* ---------- slow breathing: 4 seconds in, 6 out, six breaths a minute ---------- */
const breathAt = ms => { const x = ms % 1e4; return x < 4000 ? ['Hít vào', 4 - Math.floor(x / 1000), x / 4000] : ['Thở ra', 6 - Math.floor((x - 4000) / 1000), 1 - (x - 4000) / 6000]; };
function openBreath() {
  openSheet(`<div class="sheet-h"><h3>Thở chậm</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-why">Hít vào 4 giây, thở ra 6 giây. Ngồi thoải mái, thở bằng mũi.</p>
    <div class="row gap mt cm-m">${[2, 5, 10].map(m => `<button class="btn grow${m === 5 ? ' primary' : ''}" data-act="breathStart" data-m="${m}">${m} phút</button>`).join('')}</div>
    <p class="rk-tip">Chóng mặt thì dừng và thở bình thường. Bài này giúp bớt căng thẳng, không thay thuốc.</p>${pmRow(36624160, 'Fincham 2023', 'Gộp 12 thử nghiệm, 785 người: bớt căng thẳng, mức nhỏ đến vừa')}`);
}
function breathStart(min) {
  const run = breathRun = { t: performance.now(), min }, still = niuStill(); calmScreen(true);
  openSheet(`<div class="sheet-h"><h3>Thở chậm</h3><button class="link" data-act="closeSheet">Dừng</button></div><div class="cm-o cm-b"><i id="brO"></i><b id="brW"></b><span id="brS"></span></div><p class="rk-tip cm-c" id="brL"></p>`, () => breathEnd(run));
  const step = () => {
    if (breathRun !== run) return; const ms = performance.now() - run.t, left = Math.ceil(min * 60 - ms / 1000); if (left <= 0) { sheetOnClose = null; closeSheet(); breathEnd(run); return; }
    const [w, s, f] = breathAt(ms), o = $('#brO'); if (!o) { breathEnd(run); return; } if (!still) o.style.transform = `scale(${(.45 + .55 * (.5 - Math.cos(f * Math.PI) / 2)).toFixed(3)})`;
    if ($('#brW').textContent !== w) $('#brW').textContent = w; $('#brS').textContent = s; $('#brL').textContent = `Còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; requestAnimationFrame(step);
  }; step();
}
function breathEnd(run) { // whole minutes only
  if (breathRun !== run) return; breathRun = null; calmScreen(false); const m = Math.min(run.min, Math.floor((performance.now() - run.t) / 6e4 + .02)); if (m < 1) return;
  const k = dayKey(); S.calmLog = S.calmLog || {}; S.calmLog[k] = calmMin(k) + m; save(); render(); toast(`Đã thở chậm ${m} phút`);
}

/* ---------- ways in ---------- */
const calmRow = () => { const n = focusMin(dayKey()), c = calmMin(dayKey()); if (S.focus) setTimeout(focusGo); return `<div class="cm-g"><button data-act="focusOpen">${ic('clock')}<span>Tập trung<small class="${S.focus ? 'fc-t' : ''}">${S.focus ? '…' : n ? `${fmtNum(n)} phút hôm nay` : 'Phiên 25 phút'}</small></span></button><button data-act="breathOpen">${ic('pulse')}<span>Thở chậm<small>${c ? `${c} phút hôm nay` : '5 phút, bớt căng'}</small></span></button></div>`; };
// Lines the quick line understands; a tap fills one in to be changed
const SAY = [['Ăn uống', ['ăn phở bò', 'nước 500ml']], ['Cơ thể', ['cân 71,5', 'ngủ 23h đến 6h30', 'bước 8000', 'nhịp tim 62']]];
function openSay() {
  openSheet(`<div class="sheet-h"><h3>Gõ được những gì</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-tip">Chạm một dòng để đưa vào ô ghi nhanh rồi sửa lại.</p>${SAY.map(([h, l]) => `<h4 class="sw-h">${h}</h4><div class="lf-ideas">${l.map(x => `<button class="chip" data-act="sayPick" data-n="${esc(x)}">${esc(x)}</button>`).join('')}</div>`).join('')}`);
}
function openQuickSheet() {
  openSheet(`<div class="sheet-h"><h3>Ghi nhanh</h3><button class="link" data-act="closeSheet">Đóng</button></div>${quickBox('Ăn phở bò, cân 71,5', 'qkS')}${quickTiles()}
    <button class="text-btn" data-act="sayOpen">Gõ được những gì</button>`);
}
// the things logged every day, with what today already has
function quickTiles() {
  const k = logDay(), w = bodyLog().filter(b => b.w && dayKey(b.t) === dayKey()).pop(), s = sleepMin(S.sleep?.[dayKey()]), c = Math.round(dayTotals(k).kcal), n = stepsOf(k);
  return `<div class="wt qk-t">${[['weighOpen', 'scale', 'Cân nặng', w ? fmtNum(w.w) + ' kg' : ''], [`sleepLog" data-k="${dayKey()}`, 'moon', 'Giấc ngủ', s ? fmtHM(s) : ''], ['addFoodManual', 'apple', 'Bữa ăn', c ? fmtNum(c) + ' kcal' : ''], ['quickWater', 'drop', 'Uống 250 ml', `${fmtNum(waterOf(k) / 1000)}/${fmtNum(waterGoal() / 1000)} lít`], [`stepsOpen" data-k="${k}`, 'steps', 'Bước chân', n ? fmtNum(n) : '']].map(([a, i, t, v]) => `<button class="wt-b${v && a !== 'quickWater' ? ' ok' : ''}" data-act="${a}">${ic(i)}<b>${t}</b><small>${v || 'Chưa ghi'}</small></button>`).join('')}</div>`;
}

// What was once written down outside the gym: no longer offered anywhere, but nobody's notes are thrown away
const oldKept = () => [['desk', 'edit', 'Việc, chi tiêu, ghi chú', ['todos', 'spend', 'notes', 'bills', 'income', 'debts', 'saves']], ['life', 'calendar', 'Tâm trạng, thói quen', ['mood', 'habits', 'habitLog']], ['health', 'pulse', 'Huyết áp, thuốc, xét nghiệm', ['vitals', 'meds', 'labs']]].filter(x => x[3].some(k => Object.keys(S[k] || {}).length));
const oldRow = () => oldKept().length ? '<button class="rk-b" data-act="oldOpen"><span class="grow">Ghi chép cũ</span>' + ic('chev') + '</button>' : '';
const openOld = () => openSheet(`<div class="sheet-h"><h3>Ghi chép cũ</h3><button class="link" data-act="closeSheet">Đóng</button></div><p class="rk-tip">App giờ chỉ lo việc tập. Những gì bạn từng ghi vẫn còn đây và vẫn nằm trong file sao lưu.</p>${grp(oldKept().map(([t, i, l]) => `<button class="rk-b" ${go(t)}>${li(i)}<span class="grow">${l}</span>${ic('chev')}</button>`).join(''))}`);

const calmActs = {
  oldOpen: () => openOld(),
  focusOpen: () => openFocus(), focusPick: d => { $('#fcN').value = d.n; },
  focusStart: d => { const min = +d.m, n = $('#fcN').value.trim(); S.focus = { end: Date.now() + min * 6e4, min, ...(n ? { n } : {}) }; save(); calmScreen(true); openFocus(); render(); },
  focusStop: () => { const f = S.focus; if (!f) return; const m = Math.floor(f.min - (f.end - Date.now()) / 6e4); if (m >= 5) focusLog(m, f.n); delete S.focus; calmScreen(false); save(); closeSheet(); render(); toast(m >= 5 ? `Đã ghi ${m} phút tập trung` : 'Đã dừng, dưới 5 phút nên không ghi'); },
  breathOpen: () => openBreath(), breathStart: d => breathStart(+d.m), quickOpen: () => openQuickSheet(),
  quickWater: () => { const k = logDay(); S.water = S.water || {}; S.water[k] = waterOf(k) + 250; save(); closeSheet(); render(); toast('Thêm 250 ml', 4000, () => { S.water[k] = Math.max(0, waterOf(k) - 250); save(); render(); }); },
  findRun: () => { const e = $('#findQ'), r = gymLine(e.value); if (!r) return; e.value = ''; e.blur(); document.body.classList.remove('finding'); const undo = r.run(); toast(`${r.kind}: ${r.say}`, 6000, undo); }, sayOpen: () => openSay(), sayPick: d => { openQuickSheet(); const e = $('#qkS'); e.value = d.n; e.focus(); e.dispatchEvent(new Event('input', { bubbles: true })); },
  often: d => { const x = oftenSpend()[+d.i]; if (!x) return; const undo = deskPush('spend', { id: uid(), k: dayKey(), t: Date.now(), n: x.n, v: x.v, c: x.c }); if (!$('#sheet').hidden) closeSheet(); toast(`Chi tiêu: ${x.n}, ${vnd(x.v)}`, 6000, undo); },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.focus) focusGo(); });
