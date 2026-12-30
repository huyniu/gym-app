// Food: targets and sample menu, food log, meal photo AI, manual entry, family meals, next-meal ideas, water and supplements.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const PROT = ['Ức gà', 'Cá basa', 'Thịt bò nạc', 'Thịt heo nạc', 'Đậu phụ'], CARB = ['Cơm trắng', 'Khoai lang luộc', 'Bún'];
function foodItem(n, g) { const f = FOODS[n], k = g / 100; return { name: `${n} ${fmtNum(g)} g`, base: n, g, kcal: f[0] * k, p: f[1] * k, c: f[2] * k, f: f[3] * k }; }
function nextMealIdeas() {
  const p = S.profile; if (!p) return null;
  const t = targets(p), tot = dayTotals(foodDay), K = Math.round(t.kcal - tot.kcal), P = Math.round(t.protein - tot.p);
  const night = foodDay === logDay() && foodDay !== dayKey(), late = night || foodDay === dayKey() && new Date().getHours() >= 20, ideas = [];
  // calories nearly used up but protein missing: single lean portions, the most protein per calorie first
  if (K < 120) return { K, P, full: true, ideas: P <= 10 || K < -250 ? [] : [['Lòng trắng trứng', 132, '4 lòng trắng trứng'], ['Ức gà', 100], ['Cá basa', 100], ['Thịt bò nạc', 80]].map(([n, g, name]) => ({ ...foodItem(n, g), ...(name ? { name } : {}) }))
    .concat(DISHES.filter(d => d[0] === 'Whey protein').map(d => ({ name: `${d[0]}, ${d[1]}`, base: d[0], dish: d[0], g: d[2], kcal: d[3], p: d[4], c: d[5], f: d[6] })))
    .filter(x => !noEatHit(x.base)).sort((a, b) => b.p / b.kcal - a.p / a.kcal).slice(0, 4).map(x => ({ items: [x], tot: { kcal: x.kcal, p: x.p } })) };
  const hr = night ? 23 : foodDay === dayKey() ? new Date().getHours() : 12, meals = hr < 10 ? 3 : hr < 15 ? 2 : 1;
  const Km = K / meals, Pm = Math.max(0, P) / meals;
  const veg = foodItem('Rau xanh luộc', 200), oil = { ...foodItem('Dầu ăn', 5), name: 'Dầu nấu 1 thìa' }, fixed = veg.kcal + oil.kcal;
  // home-cooked: a protein sized to the protein gap, then rice/potato/noodles for what is left
  const carbs = CARB.filter(x => !noEatHit(x));
  PROT.filter(x => !noEatHit(x)).forEach((pn, k) => {
    const pf = FOODS[pn], need = Math.max(Pm, 20);
    let gp = Math.min(250, Math.max(80, Math.round(need / (pf[1] / 100) / 10) * 10));
    if (gp * pf[0] / 100 + fixed > Km) gp = Math.max(60, Math.floor((Km - fixed) * .9 / (pf[0] / 100) / 10) * 10);
    const cn = (carbs.length ? carbs : CARB)[k % (carbs.length || CARB.length)], rest = Km - gp * pf[0] / 100 - fixed;
    const gc = Math.min(late ? 100 : 300, Math.max(0, Math.floor(rest / (FOODS[cn][0] / 100) / 10) * 10));
    const items = [foodItem(pn, gp), ...(gc >= 50 ? [foodItem(cn, gc)] : []), veg, oil];
    ideas.push({ kind: 'Tự nấu / cơm bình dân', items });
  });
  // eating out: a dish that fits, protein first
  DISHES.filter(d => !noEatHit(d[0]) && d[3] <= Km * 1.1 && d[3] >= Km * .4 && d[4] >= 15).sort((a, b) => (b[4] - Math.abs(Km - b[3]) / 25) - (a[4] - Math.abs(Km - a[3]) / 25)).slice(0, 2)
    .forEach(d => ideas.push({ kind: 'Ăn ngoài', dish: d[0], items: [{ name: `${d[0]} (${d[1]})`, dish: d[0], g: d[2], kcal: d[3], p: d[4], c: d[5], f: d[6] }] }));
  const sum = it => it.reduce((a, x) => ({ kcal: a.kcal + x.kcal, p: a.p + x.p }), { kcal: 0, p: 0 });
  const homes = ideas.filter(x => !x.dish).sort((a, b) => sum(b.items).p - sum(a.items).p).slice(0, 2), outs = ideas.filter(x => x.dish);
  return { K, P, late, meals, Km, ideas: [...homes, ...outs].map(x => ({ ...x, tot: sum(x.items) })) };
}
let nextIdeas = null;
// a home-cooked meal as a plate: how much of it is meat or fish, rice, vegetables (by weight; oil is left out)
const PLATE = ['#3d82ff', '#f0d9a8', '#4fae6e'], plateKind = (x, i) => /^Dầu/.test(x.name) ? -1 : !i ? 0 : /^Rau/.test(x.name) ? 2 : 1;
function plateSvg(items) {
  const l = items.map((x, i) => [plateKind(x, i), x.g]).filter(x => x[0] >= 0), all = l.reduce((a, x) => a + x[1], 0) || 1, C = 2 * Math.PI * 19; let at = 0;
  return `<svg class="plate" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e9ecf2"/><circle cx="50" cy="50" r="40" fill="#cfd5e0"/>${l.map(([k, g]) => { const a = at / all, n = g / all; at += g; return `<circle cx="50" cy="50" r="19" fill="none" stroke="${PLATE[k]}" stroke-width="38" stroke-dasharray="${Math.max(0, n * C - 1.2).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-a * C).toFixed(2)}"/>`; }).join('')}</svg>`;
}
function openNextMeal() {
  const r = nextIdeas = nextMealIdeas(); if (!r) { toast('Nhập thông tin cơ thể ở Thực đơn trước'); return; }
  openSheet(`<div class="sheet-h"><h3>Bữa tiếp ăn gì?</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="nm-left"><div><b>${fmtNum(Math.max(0, r.K))}</b><small>kcal còn lại</small></div><div><b class="sky">${macPic(0)}${fmtNum(Math.max(0, r.P))}</b><small>g đạm còn thiếu</small></div></div>
    ${!r.full && r.meals > 1 ? `<div class="muted small" style="margin:-4px 0 10px;text-align:center">Bữa này nên khoảng ${fmtNum(Math.round(r.Km / 10) * 10)} kcal</div>` : ''}
    ${r.full && r.ideas.length ? `<p class="rk-tip">Calo gần đủ mà còn thiếu đạm. Chọn món nhiều đạm, ít calo:</p>${r.ideas.map((x, i) => `<button class="rk-b" data-act="nextMealAdd" data-i="${i}">${x.items[0].dish ? foodThumb(x.items[0]) : /trứng/i.test(x.items[0].name) ? `<span class="fthumb">${macPic(0)}</span>` : foodThumb({})}<span class="grow">${esc(x.items[0].name)}<small>${Math.round(x.tot.p)} g đạm, ${fmtNum(Math.round(x.tot.kcal))} kcal</small></span>${ic('plus')}</button>`).join('')}`
    : r.full ? `<div class="empty">${niu('go', 'n-e')}${r.K < -100 ? `Hôm nay đã vượt ${fmtNum(-r.K)} kcal.` : 'Đã gần đủ calo hôm nay.'} Đói thì ăn rau, dưa chuột, uống nước.</div>`
    : r.ideas.map((x, i) => `<div class="nm">${x.dish ? foodThumb({ dish: x.dish }) : plateSvg(x.items)}<div class="grow"><b>${esc(x.dish || x.items[0].base + (x.items[1]?.base && x.items[1].base !== 'Rau xanh luộc' ? ' + ' + x.items[1].base.toLowerCase() : ''))}</b><small class="mg">${macPic(0)}${Math.round(x.tot.p)} g<span>${fmtNum(Math.round(x.tot.kcal))} kcal</span></small>
      ${x.dish ? '' : `<ul>${x.items.map((it, j) => (k => `<li><i style="background:${k < 0 ? '#8a90a0' : PLATE[k]}"></i>${esc(it.name)}</li>`)(plateKind(it, j))).join('')}</ul>`}</div><button class="nm-a" data-act="nextMealAdd" data-i="${i}" aria-label="Ghi bữa này">${ic('plus')}</button></div>`).join('')}
    ${r.late ? '<div class="muted small mt">Đã sau 20h nên tinh bột được giảm bớt.</div>' : ''}`);
}
const waterGoal = () => Math.round((S.profile?.weight || 70) * 35 / 250) * 250; // ml
const waterOf = k => S.water?.[k] || 0;
const suppsOf = k => S.suppLog?.[k] || [];
function waterCard(k) {
  const ml = waterOf(k), goal = waterGoal(), cups = Math.round(goal / 250), have = Math.round(ml / 250), supps = S.settings.supps || [];
  return `<div class="water"><div class="row gap">
      <div class="grow"><span>Nước</span><b>${fmtNum(ml / 1000)}<small> / ${fmtNum(goal / 1000)} lít</small></b><div class="cups">${Array.from({ length: Math.max(cups, have) }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}</div></div>
      <button class="icon" data-act="water" data-v="-250" aria-label="Bớt 1 ly">${ic('minus')}</button><button class="icon add" data-act="water" data-v="250" aria-label="Thêm 1 ly">${ic('plus')}</button></div>
    ${supps.length ? `<div class="chips wrap mt">${supps.map(s => `<button class="chip${suppsOf(k).includes(s) ? ' on' : ''}" data-act="supp" data-s="${esc(s)}">${suppsOf(k).includes(s) ? ic('check') + ' ' : ''}${esc(s)}</button>`).join('')}</div>` : ''}</div>`;
}
const ACT = [[1.2, 'Ít vận động (văn phòng)'], [1.375, 'Tập 1–3 buổi/tuần'], [1.55, 'Tập 3–5 buổi/tuần'], [1.725, 'Tập 6–7 buổi/tuần'], [1.9, 'Lao động nặng + tập']];
const GOALS = { cut: ['Giảm mỡ', -450], keep: ['Giữ cân', 0], bulk: ['Tăng cơ', 300] };
function targets(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.act, delta = p.kcalDelta != null ? p.kcalDelta : GOALS[p.goal][1];
  const kcal = Math.max(p.sex === 'm' ? 1500 : 1200, Math.round((tdee + delta + (p.adj || 0)) / 10) * 10); // never advise eating less than this
  const protPerKg = p.protPerKg || (p.goal === 'cut' ? 2.2 : 2);
  const fatPct = (p.fatPct || 25) / 100;
  const protein = Math.round(p.weight * protPerKg);
  const fat = Math.round(kcal * fatPct / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carbs, water: Math.round(p.weight * 35 / 100) / 10 };
}
const macro = (f, g) => { const d = FOODS[f]; return [d[0] * g / 100, d[1] * g / 100, d[2] * g / 100, d[3] * g / 100]; };
const LEAN_SWAP = { 'Cá hồi': 'Cá basa', 'Trứng gà': 'Lòng trắng trứng', 'Thịt heo nạc': 'Ức gà' };
// Foods this person cannot eat: another protein or carb of the same size takes the place, the rest is left out
function menuSafe(menu) {
  if (!me().noEat?.length) return menu;
  return { ...menu, meals: menu.meals.map(([n, it]) => [n, it.flatMap(([x, g, r]) => {
    if (!noEatHit(x)) return [[x, g, r]];
    const s = (r === 'P' ? PROT : r === 'C' ? CARB : []).find(y => !noEatHit(y) && !it.some(z => z[0] === y)), k = r === 'P' ? 1 : 2;
    return s ? [[s, g * FOODS[x][k] / FOODS[s][k], r]] : [];
  })]) };
}
function planMenu(menu, t, goal) {
  menu = menuSafe(menu);
  // When cutting, swap fatty proteins for lean ones (same protein amount).
  if (goal === 'cut') menu = { ...menu, meals: menu.meals.map(([n, it]) => [n, it.map(([f, g, r]) => {
    const s = r === 'P' && LEAN_SWAP[f]; return s && !noEatHit(s) ? [s, g * FOODS[f][1] / FOODS[s][1], r] : [f, g, r]; })]) };
  // Solve scale factors: sp (protein foods) & sc (carb foods) hit protein/carb targets, so (oil, nuts) fills the fat target.
  const items = menu.meals.flatMap(([, it]) => it);
  const sum = (role, k) => items.filter(i => i[2] === role).reduce((a, [f, g]) => a + macro(f, g)[k], 0);
  const P = r => sum(r, 1), C = r => sum(r, 2), F = r => sum(r, 3);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, isFinite(v) ? v : 1));
  let sp = 1, sc = 1, so = 1;
  for (let k = 0; k < 4; k++) {
    const tp = t.protein - P('F') - so * P('O'), tc = t.carbs - C('F') - so * C('O'), det = P('P') * C('C') - P('C') * C('P');
    sp = clamp((tp * C('C') - P('C') * tc) / det, .4, 3); sc = clamp((P('P') * tc - tp * C('P')) / det, .4, 3);
    so = F('O') ? clamp((t.fat - F('F') - sp * F('P') - sc * F('C')) / F('O'), 0, 5) : 1;
  }
  const round = (f, g) => { const u = FOODS[f][4]; if (u && (f.startsWith('Trứng') || f.startsWith('Lòng'))) return Math.max(1, Math.round(g / u[1])) * u[1]; const step = g < 50 ? 5 : 10; return Math.max(5, Math.round(g / step) * step); };
  const scale = { P: sp, C: sc, O: so, F: 1 };
  return menu.meals.map(([meal, items]) => [meal, items.map(([f, g, role]) => [f, g * scale[role]]).filter(([, g]) => g >= 2.5)
    .map(([f, g]) => { const gg = round(f, g); return [f, gg, macro(f, gg)]; })]);
}
function portion(f, g) {
  const u = FOODS[f][4];
  if (u && (f.startsWith('Trứng') || f.startsWith('Lòng'))) return `${Math.round(g / u[1])} ${u[0]}`;
  if (u) { const k = Math.round(g / u[1] * 2) / 2; return `${g}g <span class="muted">(~${fmtNum(k)} ${u[0]})</span>`; }
  return `${g}g`;
}
function viewNutrition() {
  const p = S.profile;
  if (!p || nutEdit) {
    if (!pDraft) pDraft = { ...(p || { sex: 'm', age: '', height: '', weight: '', act: 1.55, goal: 'bulk' }) };
    const v = pDraft;
    return `<div class="card"><div class="title" style="margin-bottom:10px">Thông tin của bạn</div>
      <div class="seg" style="margin-bottom:10px">${[['m', 'Nam'], ['f', 'Nữ']].map(([k, l]) => `<button class="${v.sex === k ? 'on' : ''}" data-act="pSex" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="form3">
        <label>Tuổi<input id="pAge" inputmode="numeric" value="${esc(v.age)}" placeholder="25"></label>
        <label>Cao (cm)<input id="pHeight" inputmode="numeric" value="${esc(v.height)}" placeholder="170"></label>
        <label>Nặng (kg)<input id="pWeight" inputmode="decimal" value="${esc(v.weight)}" placeholder="65"></label>
      </div>
      <label class="lbl">Mức vận động<select id="pAct">${ACT.map(([k, l]) => `<option value="${k}" ${+v.act === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="lbl">Mục tiêu</div>
      <div class="seg">${Object.entries(GOALS).map(([k, [l]]) => `<button class="${v.goal === k ? 'on' : ''}" data-act="pGoal" data-v="${k}">${l}</button>`).join('')}</div>
      <details class="fold mt"><summary class="small muted">Tùy chỉnh calo & tỷ lệ macro (nâng cao)</summary>
        <div class="form3 mt">
          <label>Lệch TDEE (kcal)<input id="pDelta" inputmode="text" value="${esc(v.kcalDelta ?? GOALS[v.goal][1])}" placeholder="-450"></label>
          <label>Đạm (g/kg)<input id="pProt" inputmode="decimal" value="${esc(v.protPerKg ?? (v.goal === 'cut' ? 2.2 : 2))}" placeholder="2"></label>
          <label>% Chất béo<input id="pFat" inputmode="numeric" value="${esc(v.fatPct ?? 25)}" placeholder="25"></label>
        </div>
      </details>
      <button class="btn primary big mt" data-act="saveProfile">Tính thực đơn</button>
      ${p ? '<button class="btn big mt" data-act="cancelProfile">Hủy</button>' : ''}</div>`;
  }
  const t = targets(p), menu = MENUS[S.menuIdx % MENUS.length], plan = planMenu(menu, t, p.goal);
  const tot = plan.flatMap(([, it]) => it).reduce((a, [, , m]) => a.map((v, i) => v + m[i]), [0, 0, 0, 0]);
  return `${foodLogCard(t)}${adviceCard(false)}
    <div class="gp nu-g">${quickMealsRow()}${foldCard('goal', li('trophy') + 'Mục tiêu', fmtNum(t.kcal) + ' kcal', `<div class="kv">${[['Kiểu', GOALS[p.goal][0]], ['Đạm', t.protein + ' g'], ['Tinh bột', t.carbs + ' g'], ['Béo', t.fat + ' g'], ['Nước', fmtNum(t.water) + ' lít'], ['Tiêu hao mỗi ngày', fmtNum(t.tdee) + ' kcal']].map(([k, x]) => `<div><span>${k}</span><b>${x}</b></div>`).join('')}
      ${p.adj ? `<button data-act="resetAdj"><span>Chỉnh theo cân, chạm để bỏ</span><b>${fmtSigned(p.adj)} kcal</b></button>` : ''}</div>
      <button class="btn big mt" data-act="editProfile">Sửa</button>`)}
    ${foldCard('menu', li('book') + 'Thực đơn mẫu', fmtNum(Math.round(tot[0])) + ' kcal', `<div class="row gap"><button class="btn grow" data-act="groceryOpen">${ic('check')} Đi chợ</button><button class="btn grow" data-act="nextMenu">${ic('refresh')} Đổi</button>${tip('menu')}</div>
      ${plan.map(([meal, items], mi) => `<div class="mn"><div class="row"><b class="grow">${meal}</b><button class="btn" data-act="menuEat" data-m="${mi}" aria-label="Ghi ${esc(meal)} vào hôm nay">Đã ăn</button></div>
        ${items.map(([f, g]) => `<div class="food"><span class="grow">${esc(f)}</span><span>${portion(f, g)}</span></div>`).join('')}</div>`).join('')}`)}</div>`;
}
let nutEdit = false, pDraft = null;

let foodDay = logDay(), mealDraft = null, slot = null, dayOn = foodDay, shownDay = '';
// The app can stay in memory for days: when the day changes, what is logged goes to the new one
function dayRoll() { const k = logDay(); shownDay = dayKey() + k; if (k !== dayOn) { dayOn = foodDay = k; lifeK = null; } }
const dishImg = name => DISH_SRC[name] ? `img/food/${foodSlug(name)}.jpg` : null;
function thumbOf(dataUrl, size = 112) {
  return new Promise(ok => { const img = new Image(); img.onload = () => {
    const c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = size;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size); ok(c.toDataURL('image/jpeg', .62)); };
    img.onerror = () => ok(null); img.src = dataUrl; });
}
const foodThumb = f => { const src = f.ph && S.photos?.[f.ph]?.src || f.dish && dishImg(f.dish);
  return src ? `<img class="fthumb" src="${src}" alt="" loading="lazy">` : `<span class="fthumb ph">${ic('apple')}</span>`; };
const MEAL_H = { 'Sáng': 8, 'Trưa': 12, 'Chiều': 15, 'Tối': 19 };
const mealDefaultTime = m => String(MEAL_H[m]).padStart(2, '0') + ':00';
const newSlot = k => k === dayKey() ? { k, meal: mealOf(Date.now()), time: hhmm(Date.now()) } : k === logDay() ? { k, meal: 'Tối', time: '23:59' } : { k, meal: 'Trưa', time: mealDefaultTime('Trưa') };
const logTime = k => k === dayKey() ? Date.now() : dayStart(k) + (k === logDay() ? 1439 * 6e4 : 12 * 36e5); // after midnight: the last minute of the evening before
const slotTime = () => { const [hh, mm] = (slot.time || mealDefaultTime(slot.meal)).split(':').map(Number); return dayStart(slot.k) + hh * 36e5 + mm * 6e4; };
function slotPicker() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(dayKey(), -i));
  if (!days.includes(slot.k)) days.push(slot.k);
  return `<div class="slot"><select id="slotDay" aria-label="Ngày">${days.map(k => `<option value="${k}" ${k === slot.k ? 'selected' : ''}>${esc(dayLabel(k).charAt(0).toUpperCase() + dayLabel(k).slice(1))}</option>`).join('')}</select>
    <label class="slot-time">${ic('clock')}<input type="time" id="slotTime" value="${esc(slot.time)}" aria-label="Giờ ăn"></label></div>
    <div class="seg slot-meal">${Object.keys(MEAL_H).map(m => `<button class="${slot.meal === m ? 'on' : ''}" data-act="setSlotMeal" data-v="${m}">${m}</button>`).join('')}</div>
    ${slot.guessed ? '<div class="slot-hint">Đã lấy ngày và giờ theo lúc chụp ảnh, sửa nếu sai.</div>' : ''}`;
}
const mealOf = t => { const h = new Date(t).getHours(); return h < 10 ? 'Sáng' : h < 14 ? 'Trưa' : h < 17 ? 'Chiều' : 'Tối'; };
function dayTotals(k) { return (S.food[k] || []).reduce((a, f) => ({ kcal: a.kcal + f.kcal, p: a.p + f.p, c: a.c + f.c, f: a.f + f.f }), { kcal: 0, p: 0, c: 0, f: 0 }); }
function foodRow(f, thumb) { // tap to edit or delete
  return `<button class="fitem" data-act="foodEdit" data-id="${f.id}">${thumb ? foodThumb(f) : ''}<span class="grow">${esc(f.name)}${f.p ? `<small class="mg" aria-label="${Math.round(f.p)} g đạm">${macPic(0)}${Math.round(f.p)} g</small>` : ''}</span><b>${fmtNum(Math.round(f.kcal))}</b></button>`;
}
function foodGroups(items) {
  const out = [], seen = new Set();
  for (const f of items) {
    if (f.ph && S.photos?.[f.ph]) {
      if (seen.has(f.ph)) continue; seen.add(f.ph);
      const g = items.filter(x => x.ph === f.ph), k = g.reduce((a, x) => a + x.kcal, 0);
      out.push(`<div class="pgroup"><div class="pg-side"><img src="${S.photos[f.ph].src}" alt="Ảnh bữa ăn"><span>${hhmm(f.t)} · ${fmtNum(Math.round(k))} kcal</span></div><div class="grow">${g.map(x => foodRow(x, false)).join('')}</div></div>`);
    } else out.push(foodRow(f, true));
  }
  return out.join('');
}
// the large photo on top of a dish's sheet (nothing when there is no photo)
const dishBig = dish => { const h = foodThumb({ dish }); return h.startsWith('<img') ? `<div class="dish-big">${h.replace('loading="lazy"', '')}</div>` : ''; };
let foodEditing = null;
// Meals of 1.000 kcal and more were once saved as 1,05 kcal after an edit. Their macros give them away.
function foodRepair() {
  let n = 0;
  for (const f of Object.values(S.food || {}).flat()) { const m = 4 * (f.p || 0) + 4 * (f.c || 0) + 9 * (f.f || 0); if (f.kcal >= 1 && f.kcal < 10 && m > 500 && Math.abs(f.kcal * 1000 / m - 1) < .5) { f.kcal = Math.round(f.kcal * 1000); n++; } }
  if (n) { save(); render(); } return n;
}
// What is left of the day once the open sheet is saved: one line above its button, kept up to date while typing.
const aftBox = '<div class="aft" id="aft" aria-live="polite"></div>';
function aftFood() {
  const q = id => numK($(id)?.value), sum = l => ({ kcal: sumOf(l, 'kcal'), p: sumOf(l, 'p') });
  if ($('#feK') && foodEditing) return { kcal: q('#feK'), p: q('#feP'), k: $('#feDay').value, old: findFood(foodEditing.id) };
  if ($('#qaK')) return { kcal: q('#qaK'), p: q('#qaP') };
  if ($('#mfTot')) { const f = FOODS[$('[data-act="mfPickSave"]')?.dataset.name], g = q('#mfG') / 100; return f && { kcal: f[0] * g, p: f[1] * g }; }
  if ($('#dishTot')) { const x = DISHES[+$('[data-act="dishSave"]')?.dataset.i], n = q('#dishN'); return x && { kcal: x[3] * n, p: x[4] * n }; }
  if ($('#mealTot') && mealDraft) return { kcal: sumOf(mealDraft.items, 'kcal'), p: sumOf(mealDraft.items, 'protein') };
  if ($('#famTot') && famDraft) return famTotals();
  if ($('#repTot') && repeatDraft) return sum(repeatDraft.items.filter(i => i.on));
  if ($('#pdTot') && prodDraft) { const d = prodDraft; return { kcal: d.per.kcal * d.g / 100, p: d.per.p * d.g / 100 }; }
  return null;
}
function aftPaint() {
  const el = $('#aft'); if (!el) return; const x = S.profile && aftFood();
  if (!x || !(x.kcal > 0)) { el.textContent = ''; return; }
  const k = x.k || slot?.k || foodDay, t = targets(S.profile), d = dayTotals(k), o = x.old && x.old.k === k ? x.old.f : { kcal: 0, p: 0 };
  const K = Math.round(t.kcal - d.kcal + o.kcal - x.kcal), P = Math.round(t.protein - d.p + (o.p || 0) - (x.p || 0));
  el.classList.toggle('over', K < 0);
  el.innerHTML = `${k === dayKey() ? 'Hôm nay' : esc(capFirst(dayLabel(k)))} ${K < 0 ? 'vượt' : 'còn'} <b>${fmtNum(Math.abs(K))} kcal</b>, ${P > 0 ? `thiếu <b>${fmtNum(P)} g đạm</b>` : 'đủ đạm'}`;
}
// "2×" in the edit sheet: every number of the food times k, from what was saved
function foodScale(k) {
  const b = foodEditing?.base; if (!b) return; const put = (id, v) => { $(id).value = fmtIn(v); }, r = v => Math.round(v * k * 10) / 10;
  if (b.g) put('#feG', Math.round(b.g * k)); put('#feK', Math.round(b.kcal * k)); put('#feP', r(b.p)); put('#feC', r(b.c)); put('#feF', r(b.f));
  const m = (foodEditing.name || '').match(/^(.*) \(([\d,]+) ([^()]+)\)$/); if (m) $('#feName').value = `${m[1]} (${fmtNum(num(m[2]) * k)} ${m[3]})`;
  document.querySelectorAll('[data-act="feScale"]').forEach(e => e.classList.toggle('on', +e.dataset.k === k));
}
function foodDrop(k, id) {
  const i = (S.food[k] || []).findIndex(x => x.id === id), f = S.food[k]?.[i]; if (!f) return;
  S.food[k] = S.food[k].filter(x => x !== f); if (!S.food[k].length) delete S.food[k]; save(); render();
  toast(`Đã xóa ${f.name}`, 6000, () => { (S.food[k] = S.food[k] || []).splice(i, 0, f); save(); render(); });
}
function findFood(id) { for (const [k, l] of Object.entries(S.food)) { const f = l.find(x => x.id === id); if (f) return { k, f }; } return null; }
function openFoodEdit(id) {
  const x = findFood(id); if (!x) return; const f = x.f;
  foodEditing = { id, origK: x.k, name: f.name, base: { g: f.g || 0, kcal: f.kcal, p: f.p || 0, c: f.c || 0, f: f.f || 0 } };
  const v = n => fmtIn(Math.round((n || 0) * 10) / 10);
  const days = Array.from({ length: 14 }, (_, i) => addDays(dayKey(), -i));
  if (!days.includes(x.k)) days.push(x.k);
  openSheet(`<div class="sheet-h"><h3>Sửa món</h3><button class="link" data-act="closeSheet">Đóng</button></div>${f.dish ? dishBig(f.dish) : ''}
    <input id="feName" list="dishNames2" value="${esc(f.name)}" placeholder="Tên món"><datalist id="dishNames2">${DISHES.map(d => `<option value="${esc(d[0])}">`).join('')}</datalist>
    <div class="slot mt"><select id="feDay" aria-label="Ngày">${days.map(k => `<option value="${k}" ${k === x.k ? 'selected' : ''}>${esc(dayLabel(k).charAt(0).toUpperCase() + dayLabel(k).slice(1))}</option>`).join('')}</select>
      <label class="slot-time">${ic('clock')}<input type="time" id="feTime" value="${hhmm(f.t)}"></label></div>
    <div class="seg fpor" role="group" aria-label="Phần đã ăn">${[[.5, '½'], [.75, '¾'], [1, '1 phần'], [1.5, '1½'], [2, '2']].map(([k, l]) => `<button class="${k === 1 ? 'on' : ''}" data-act="feScale" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="mi-row mt"><label>Gram<input id="feG" inputmode="decimal" value="${v(f.g)}"></label><label>Kcal<input id="feK" inputmode="decimal" value="${v(f.kcal)}"></label><label>Đạm g<input id="feP" inputmode="decimal" value="${v(f.p)}"></label></div>
    <div class="mi-row mt"><label>Tinh bột g<input id="feC" inputmode="decimal" value="${v(f.c)}"></label><label>Béo g<input id="feF" inputmode="decimal" value="${v(f.f)}"></label></div>
    ${aftBox}<button class="btn primary big mt" data-act="foodEditSave">Lưu</button>
    <button class="text-btn" data-act="foodEditDel" style="color:var(--danger)">Xóa món này</button>`, () => { foodEditing = null; });
}
function foodHeader() {
  const d = new Date(foodDay + 'T12:00'), isToday = foodDay === dayKey();
  return dialHead('Thực đơn', `<div class="dh-nav"><button data-act="foodDay" data-d="-1" aria-label="Ngày trước">${ic('back')}</button><span>${isToday ? 'Hôm nay' : foodDay === logDay() ? 'Hôm qua' : `${d.getDate()}/${d.getMonth() + 1}`}</span><button data-act="foodDay" data-d="1" ${isToday ? 'disabled' : ''} aria-label="Ngày sau">${ic('chev')}</button></div>`);
}
// the kcal of the days around the one on screen; a column opens its day
function foodWeek(t) {
  const td = dayKey(), end = foodDay > addDays(td, -7) ? td : addDays(foodDay, 3), ks = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6)), v = ks.map(k => Math.round(dayTotals(k).kcal));
  if (!ks.some((k, i) => k !== td && v[i])) return '';
  const top = Math.max(t.kcal * 1.25, ...v), full = ks.map((k, i) => k < logDay() ? v[i] : 0).filter(Boolean), near = full.filter(x => Math.abs(x - t.kcal) <= t.kcal * .1).length;
  return `<div class="fd7"><p><b>${end === td ? '7 ngày qua' : dMon(dayStart(ks[0])) + ' – ' + dMon(dayStart(end))}</b>${full.length ? `<span>${near ? `${near}/${full.length} ngày sát mục tiêu` : `Trung bình ${fmtNum(Math.round(full.reduce((a, x) => a + x, 0) / full.length))} kcal`}</span>` : ''}</p>
    <div class="sl-w" style="--g:${(t.kcal / top * 100).toFixed(1)}">${ks.map((k, i) => { const w = dowOf(dayStart(k) + 432e5), c = v[i] > t.kcal * 1.1 ? 'lo' : k < logDay() && v[i] < t.kcal * .7 ? 'dim' : ''; return `<button class="${k === foodDay ? 'on' : ''}" data-act="foodPick" data-k="${k}" aria-label="${esc(dayLabel(k))}, ${v[i] ? fmtNum(v[i]) + ' kcal' : 'chưa ghi'}"${k === foodDay ? ' aria-current="date"' : ''}><span><i class="${c}" style="height:${(v[i] / top * 100).toFixed(1)}%"></i></span>${w === 7 ? 'CN' : 'T' + (w + 1)}</button>`; }).join('')}</div></div>`;
}
// The three nutrients as food everybody knows: eggs, sweet potato, peanuts. Used wherever a nutrient would need a word
const MAC_IMG = ['trung-luoc', 'khoai-lang-luoc', 'lac-rang'], macPic = i => `<img src="img/food/${MAC_IMG[i]}.jpg" alt="">`;
const ringArc = (r, a, b, cls) => { const C = 2 * Math.PI * r; return b > a ? `<circle cx="50" cy="50" r="${r}" class="${cls}" stroke-dasharray="${((b - a) * C).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-a * C).toFixed(2)}"/>` : ''; };
// Dishes with a photo that still fit into the day, the most protein first. Nothing is shown once the calories are used up
function fitDishes(t, tot) {
  const K = t.kcal - tot.kcal, P = t.protein - tot.p, hr = new Date().getHours(), Km = K / (hr < 10 ? 3 : hr < 15 ? 2 : 1); if (foodDay !== logDay() || K < 150) return [];
  return DISHES.map((d, i) => ({ d, i })).filter(({ d }) => dishImg(d[0]) && !noEatHit(d[0]) && d[3] <= Math.min(K, Km * 1.1) && d[3] >= Math.min(350, Km * .6) && d[4] >= (P > 15 ? 12 : 5)).sort((a, b) => b.d[4] / b.d[3] - a.d[4] / a.d[3]).slice(0, 8);
}
function fitStrip(t, tot) {
  const l = fitDishes(t, tot); return l.length ? `<div class="fs"><h2>Ăn gì tiếp</h2><div>${l.map(({ d, i }) => `<button data-act="fitPick" data-i="${i}" aria-label="${esc(`${d[0]}, ${d[3]} kcal, ${Math.round(d[4])} g đạm`)}"><img src="${dishImg(d[0])}" alt="" loading="lazy"><b>${esc(d[0])}</b><small>${macPic(0)}${Math.round(d[4])} g<em>${fmtNum(d[3])}</em></small></button>`).join('')}</div></div>` : '';
}
function foodLogCard(t) {
  const list = S.food[foodDay] || [], tot = dayTotals(foodDay);
  const left = t.kcal - tot.kcal;
  const mac = [['Đạm', tot.p, t.protein, 4], ['Tinh bột', tot.c, t.carbs, 4], ['Béo', tot.f, t.fat, 9]], all = Math.max(t.kcal, mac.reduce((a, [, v, , k]) => a + v * k, 0));
  return `${foodDay === logDay() && foodDay !== dayKey() ? '<p class="late-n">Chưa ngủ thì vẫn ghi vào hôm qua</p>' : ''}<section class="eat2"><div class="er${left < 0 ? ' over' : ''}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="bg"/>${(at => mac.map(([, v, , k], i) => { const a = at; at += v * k / all; return ringArc(44, a, Math.max(a, at - .012), 'm' + i); }).join(''))(0)}</svg><span><small>${left >= 0 ? 'Còn' : 'Vượt'}</small><b>${fmtNum(Math.abs(Math.round(left)))}</b><small>kcal</small></span></div>
    <div class="em">${mac.map(([n, v, g], i) => `<div><span class="ep">${macPic(i)}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" class="bg"/>${ringArc(46, 0, Math.min(1, v / (g || 1)), i && v > g * 1.1 ? 'mo' : 'm' + i)}</svg></span><span>${n}<b${i && v > g * 1.1 ? ' class="over"' : ''}>${Math.round(v)}<small>/${g} g</small></b></span></div>`).join('')}</div></section>
  <div class="two"><button class="cta" data-act="snapMeal">${ic('camera')}Chụp ảnh</button><button class="cta line" data-act="addFoodManual">${ic('edit')}Nhập tay</button></div>
  <div class="fa">${[['scanOpen', 'barcode', 'Quét mã'], ['quickAdd', 'bolt', 'Ghi nhanh'], ['famOpen', 'bowl', 'Mâm cơm'], ['savedFoodsOpen', 'star', 'Đã lưu'], ['nextMeal', 'bulb', 'Gợi ý'], ['ideas', 'pot', 'Nấu gì'], ['mealPlan', 'calendar', 'Cả tuần'], ['water" data-v="250', 'drop', waterOf(foodDay) ? fmtNum(waterOf(foodDay) / 1000) + ' lít' : '+1 ly']].map(([a, i, l]) => `<button data-act="${a}"${i === 'drop' ? ' aria-label="Thêm 1 ly nước"' : ''}><i>${ic(i)}</i>${l}</button>`).join('')}</div>
  ${queueCard()}${fitStrip(t, tot)}${foodWeek(t)}
  ${dayStrip(foodDay, `data-act="openDay" data-k="${foodDay}"`)}
  ${['Sáng', 'Trưa', 'Chiều', 'Tối'].map(m => { const it = list.filter(f => mealOf(f.t) === m).sort((a, b) => a.t - b.t); return it.length ? `<div class="meal-card">
    <div class="mh"><span>Bữa ${m.toLowerCase()}</span>${foodDay !== dayKey() ? `<button class="link small" data-act="copyMeal" data-m="${m}">Chép sang hôm nay</button>` : ''}${it.length > 1 ? `<span class="chip-lime">${fmtNum(Math.round(it.reduce((a, f) => a + f.kcal, 0)))} kcal</span>` : ''}</div>
    ${foodGroups(it)}</div>` : ''; }).join('')}
  ${waterCard(foodDay)}`;
}
// Downscale a photo to ≤768px JPEG so upload is fast and cheap.
function photoToJpeg(file) {
  return new Promise((ok, bad) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 768 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .78)); };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('Không đọc được ảnh')); };
    img.src = url;
  });
}
// While the AI is still answering: list the dishes it has finished so far.
function aiPartList(text, key, kcalOf) {
  const box = $('#aiPart'), p = partialJSON(text, true); if (!box || !p) return;
  const xs = (p[key] || []).filter(x => x.name && kcalOf(x) > 0);
  box.innerHTML = xs.map(x => `<div class="ai-part-i"><span class="grow">${esc(x.name)}</span><b>${fmtNum(Math.round(kcalOf(x)))} kcal</b></div>`).join('');
}
const mealPart = t => aiPartList(t, 'items', x => x.kcal);
const MEAL_SCHEMA = obj({ isFood: { type: 'boolean' }, note: { type: 'string' },
  items: { type: 'array', items: obj({ name: { type: 'string' }, grams: { type: 'number' }, kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' } }) } });
async function aiMeal(dataUrl, hint, onPartial, k) {
  return askAI({
    system: 'Bạn là chuyên gia dinh dưỡng Việt Nam khó tính, nói thẳng. Người dùng đang theo dõi calo để giảm mỡ, nên ước THẤP là lỗi nghiêm trọng hơn ước cao. ' +
      'Nhìn ảnh bữa ăn, liệt kê từng món/thành phần riêng (cơm, thịt, rau, canh, nước chấm, dầu mỡ…) với khối lượng đã nấu chín ước tính theo gram, và calo, đạm, tinh bột, chất béo (gram) của đúng khối lượng đó. ' +
      'Ước khẩu phần theo kích thước khay, bát đĩa, đũa thìa trong ảnh. Khi không chắc về khẩu phần, dầu mỡ, nước sốt hay độ béo của thịt thì chọn mức CAO hơn, không chọn mức thấp. ' +
      'Món chiên, xào, kho, rim luôn có dầu mỡ: ghi thành một dòng riêng tên "Dầu mỡ (…)" với lượng hợp lý, không bỏ qua. Cơm suất/cơm quán thường nhiều cơm hơn cơm nhà. Tên món tiếng Việt, ngắn gọn. ' +
      'Theo ghi chú của người dùng nếu có (ví dụ ăn một nửa, bỏ da). Nếu ảnh không phải đồ ăn: isFood=false, items rỗng. ' +
      'note: 1 câu dưới 30 từ, giọng thẳng, không an ủi: so bữa này với mục tiêu ngày được cung cấp (nhiều calo, ít đạm, nhiều tinh bột hay dầu mỡ thì nói rõ) và nêu 1 việc cụ thể nên đổi lần sau. Nếu có phần khó nhìn thì nói đã ước theo mức cao.',
    content: dataUrl ? [{ image: dataUrl.split(',')[1] }, { text: mealContext(k) + (hint ? '\nGhi chú của tôi: ' + hint : '\nƯớc tính bữa ăn này.') }]
      : [{ text: mealContext(k) + '\nKhông có ảnh. Món tôi ăn: ' + hint + '. Nếu tôi không nói khẩu phần, dùng khẩu phần phổ biến ở Việt Nam (theo mức cao).' }],
    schema: MEAL_SCHEMA, maxTokens: 3000, onPartial, ...(dataUrl ? { media: 'MEDIA_RESOLUTION_MEDIUM' } : {}),
  });
}
function mealContext(k = slot ? slot.k : foodDay) {
  const p = S.profile; if (!p) return 'Chưa có mục tiêu calo.';
  const t = targets(p), tot = dayTotals(k);
  return `Mục tiêu: ${GOALS[p.goal][0]}, ${t.kcal} kcal và ${t.protein} g đạm mỗi ngày. Đã ăn trước bữa này: ${Math.round(tot.kcal)} kcal, ${Math.round(tot.p)} g đạm.`;
}
function renderMealSheet() {
  const m = mealDraft, tot = m.items.reduce((a, i) => a + i.kcal, 0);
  openSheet(`<div class="sheet-h"><h3>Bữa ăn</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    ${m.img ? `<img class="meal-img" src="${m.img}" alt="Ảnh bữa ăn">` : ''}
    ${m.stage !== 'busy' ? slotPicker() : ''}
    ${m.stage === 'note' ? `<input id="mealHint" placeholder="Ghi chú (tùy chọn): VD ăn nửa bát cơm" value="${esc(m.hint)}">
      <button class="btn primary big mt" data-act="mealAnalyze">${ic('bolt')} AI tính calo</button>
      <div class="muted small" style="margin-top:6px;text-align:center">Ảnh được gửi tới ${aiProv() === 'gemini' ? 'Google (Gemini)' : 'Anthropic (Claude) · khoảng 500đ/ảnh'} để phân tích</div>`
    : m.stage === 'busy' ? `<div class="empty">${niuBusy()}${m.img ? 'AI đang xem ảnh…' : 'AI đang ước tính…'} <span class="ai-sec" data-t0="${Date.now()}"></span></div><div id="aiPart" class="ai-part"></div>`
    : `${m.note ? `<div class="muted small" style="margin:10px 0">${esc(m.note)}</div>` : ''}${aiStamp()}
      <datalist id="dishNames">${[...DISHES.map(d => d[0]), ...Object.keys(FOODS)].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${m.items.map((it, i) => `<div class="mi2"><div class="row gap"><input class="mi-name grow" list="dishNames" data-mi="${i}" data-k="name" value="${esc(it.name)}" placeholder="Tên món"><button class="del" data-act="mealDel" data-i="${i}" aria-label="Bỏ">${ic('x')}</button></div>
        <div class="mi-row"><label>Gram<input inputmode="decimal" data-mi="${i}" data-k="grams" id="mig${i}" value="${fmtIn(Math.round(it.grams))}"></label>
          <label>Kcal<input inputmode="decimal" data-mi="${i}" data-k="kcal" id="mik${i}" value="${fmtIn(Math.round(it.kcal))}"></label>
          <label>Đạm g<input inputmode="decimal" data-mi="${i}" data-k="protein" id="mip${i}" value="${fmtIn(Math.round(it.protein))}"></label></div></div>`).join('') || `<div class="empty">${niu('tired', 'n-e')}Không nhận ra món nào</div>`}
      <button class="text-btn" data-act="mealAddItem" style="margin-top:4px">${ic('plus')} Thêm món AI bỏ sót</button>
      <div class="fam-tot"><span class="grow">Tổng</span><b id="mealTot">${fmtNum(Math.round(tot))} kcal · ${Math.round(m.items.reduce((a, i) => a + (i.protein || 0), 0))} g đạm</b></div>
      ${m.img || m.hint ? `<div class="mi-fix"><input id="mealFix" placeholder="Sai món? VD: là bún chả"><button class="btn" data-act="mealFix">${ic('bolt')} Tính lại</button></div>` : ''}
      ${aftBox}<button class="btn primary big mt" data-act="mealSave" ${m.items.length ? '' : 'disabled'}>Thêm vào nhật ký</button>`}`, () => { mealDraft = null; slot = null; });
}
// Quick add: just the numbers (packaged snack, restaurant estimate). Recent values become 1-tap chips.
function openQuickAdd() {
  slot = newSlot(foodDay);
  const rec = S.quickRecent || [];
  openSheet(`<div class="sheet-h"><h3>Nhập nhanh</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${slotPicker()}
    <div class="qa-big"><label>Calo<input id="qaK" inputmode="numeric" placeholder="0" autocomplete="off"><small>kcal</small></label>
      <label>Đạm<input id="qaP" inputmode="decimal" placeholder="0" autocomplete="off"><small>gam</small></label></div>
    <details class="small" style="margin:4px 0 10px"><summary class="muted">Thêm chi tiết</summary>
      <div class="form3" style="margin-top:8px"><label>Tinh bột (g)<input id="qaC" inputmode="decimal" placeholder="0"></label><label>Béo (g)<input id="qaF" inputmode="decimal" placeholder="0"></label><label>Tên<input id="qaN" placeholder="Ăn vặt"></label></div></details>
    ${rec.length ? `<div class="muted small" style="margin:2px 0 6px">Nhập lại:</div><div class="chips wrap" style="margin-bottom:6px">${rec.map((r, i) => `<button class="chip" data-act="quickAgain" data-i="${i}">${esc(r.name)} · ${fmtNum(r.kcal)} kcal${r.p ? ` · ${fmtNum(r.p)}g đạm` : ''}</button>`).join('')}</div>` : ''}
    ${aftBox}<button class="btn primary big mt" data-act="quickSave">Thêm vào nhật ký</button>`, () => { slot = null; });
  setTimeout(() => $('#qaK')?.focus(), 250);
}
function quickLog(e) {
  addFood([{ name: e.name, g: 0, kcal: e.kcal, p: e.p, c: e.c, f: e.f, src: 'quick' }]);
  S.quickRecent = [e, ...(S.quickRecent || []).filter(r => !(r.name === e.name && r.kcal === e.kcal && r.p === e.p))].slice(0, 6);
  save(); slot = null; closeSheet(); render(); toast(`Đã thêm ${fmtNum(Math.round(e.kcal))} kcal${e.p ? ` · ${fmtNum(e.p)}g đạm` : ''}`);
}
function openManualFood() {
  slot = newSlot(foodDay); mfIds = [];
  openSheet(`<div class="sheet-h"><h3>Nhập tay</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${slotPicker()}
    <input id="mfQ" class="search" placeholder="Tìm món (VD: ức gà, cơm)…" autocomplete="off">
    <div id="mfList" class="pick-list"></div>
    <div class="muted small" style="margin:12px 0 6px">Hoặc nhập món tự do:</div>
    <div class="form3"><label>Tên món<input id="mfName" placeholder="Bánh mì"></label><label>Calo<input id="mfKcal" inputmode="numeric" placeholder="350"></label><label>Đạm (g)<input id="mfP" inputmode="decimal" placeholder="12"></label></div>
    <label class="rep-i" style="border:0;padding:8px 0 0"><input type="checkbox" id="mfKeep"><span class="small">Lưu vào danh sách món của tôi để dùng lại</span></label>
    <button class="btn primary big mt" data-act="mfSave">Thêm</button><div id="mfSum" class="mf-s" hidden></div>`);
  renderManualList('');
}
// dishes to offer before anything is typed: what the user eats at this meal, then usual ones for it
const MEAL_DISHES = {
  'Sáng': ['Xôi xéo', 'Xôi gà', 'Bánh mì trứng', 'Bánh mì pate thịt', 'Phở bò', 'Phở gà', 'Bánh cuốn', 'Bánh bao nhân thịt', 'Cháo gà', 'Trứng ốp la'],
  'Trưa': ['Cơm suất văn phòng', 'Cơm tấm sườn bì chả', 'Cơm gà', 'Cơm rang dưa bò', 'Bún chả', 'Phở bò', 'Bún bò Huế', 'Bún đậu mắm tôm', 'Mì Quảng', 'Cơm thịt kho trứng'],
  'Chiều': ['Whey protein', 'Chuối (quả)', 'Trứng luộc', 'Sữa chua có đường', 'Khoai lang luộc', 'Bánh mì trứng', 'Sữa đậu nành', 'Táo', 'Cà phê sữa đá', 'Hoa quả dầm'],
  'Tối': ['Cơm suất văn phòng', 'Cơm thịt kho trứng', 'Thịt kho tàu', 'Cá kho tộ', 'Canh chua cá', 'Trứng đúc thịt', 'Đậu phụ sốt cà chua', 'Rau muống xào tỏi', 'Gà nướng', 'Bò bít tết'],
};
function mealDishes(meal) {
  const n = {}, from = addDays(dayKey(), -60);
  for (const [k, l] of Object.entries(S.food)) if (k >= from) for (const f of l) if (f.dish && f.t && mealOf(f.t) === meal) n[f.dish] = (n[f.dish] || 0) + 1;
  const mine = Object.keys(n).sort((a, b) => n[b] - n[a]);
  return [...new Set([...mine, ...(MEAL_DISHES[meal] || MEAL_DISHES['Trưa'])])].map(x => DISHES.findIndex(d => d[0] === x)).filter(i => i >= 0).slice(0, 10);
}
let mfIds = [], mfPast = [];
function pastFoods(f) { // foods from photos, AI, quick entries: newest first, each name once
  const out = [], seen = new Set([...DISHES.map(d => fold(d[0])), ...(S.customFoods || []).map(c => fold(c.name))]);
  for (const k of Object.keys(S.food).sort().reverse()) for (const x of [...S.food[k]].reverse()) { const n = fold(x.name); if (seen.has(n) || !n.includes(f) || x.dish && x.name.startsWith(x.dish + ' (') || !(x.kcal > 0)) continue; seen.add(n); out.push(x); if (out.length >= 6) return out; }
  return out;
}
function foodQuick(src, i) {
  const c = src === 'c' && (S.customFoods || []).find(x => x.id === i), x = src === 'd' && DISHES[+i], p = src === 'p' && mfPast[+i];
  const it = x ? { name: x[0], g: x[2], kcal: x[3], p: x[4], c: x[5], f: x[6], src: 'manual', dish: x[0] } : c ? { name: c.name, g: c.g || 0, kcal: c.kcal, p: c.p || 0, c: c.c || 0, f: c.f || 0, src: 'manual' } : p ? { name: p.name, g: p.g || 0, kcal: p.kcal, p: p.p || 0, c: p.c || 0, f: p.f || 0, src: 'repeat', ...(p.dish ? { dish: p.dish } : {}), ...(p.ph ? { ph: p.ph } : {}) } : null;
  if (!it) return; const id = uid(); addFood([{ ...it, id }]); mfIds.push(id); render(); mfSum(); buzz([12]);
  toast(`Đã thêm ${it.name}`, 6000, () => { for (const k of Object.keys(S.food)) { S.food[k] = S.food[k].filter(z => z.id !== id); if (!S.food[k].length) delete S.food[k]; } mfIds = mfIds.filter(z => z !== id); save(); render(); mfSum(); });
}
function mfSum() {
  const el = $('#mfSum'); if (!el) return; const l = mfIds.map(findFood).filter(Boolean).map(x => x.f), k = slot?.k || foodDay; el.hidden = !l.length; if (!l.length) return;
  const left = S.profile ? Math.round(targets(S.profile).kcal - dayTotals(k).kcal) : null;
  el.innerHTML = `<span class="grow">Đã thêm <b>${l.length} món, ${fmtNum(Math.round(sumOf(l, 'kcal')))} kcal</b>${left == null ? '' : `<small${left < 0 ? ' class="over"' : ''}>${k === dayKey() ? 'Hôm nay' : esc(capFirst(dayLabel(k)))} ${left < 0 ? 'vượt' : 'còn'} ${fmtNum(Math.abs(left))} kcal</small>`}</span><button class="btn primary" data-act="closeSheet">Xong</button>`;
}
const pkRow = (html, src, i, name) => `<div class="pk">${html}<button class="pk-a" data-act="foodQuick" data-src="${src}" data-i="${esc(i)}" aria-label="Thêm 1 phần ${esc(name)}">${ic('plus')}</button></div>`;
function renderManualList(q) {
  const f = fold(q.trim()); mfPast = f ? pastFoods(f) : [];
  const customs = (S.customFoods || []).filter(c => !f || fold(c.name).includes(f));
  const meal = slot?.meal || mealOf(Date.now()), dishes = f ? DISHES.map((d, i) => [d, i]).filter(([d]) => fold(d[0] + ' ' + d[7]).includes(f)).slice(0, 8) : mealDishes(meal).map(i => [DISHES[i], i]);
  const foods = f ? Object.keys(FOODS).filter(n => fold(n).includes(f)).slice(0, 6) : [];
  $('#mfList').innerHTML = (customs.length ? '<div class="muted small" style="margin:2px 0 4px">Món của bạn:</div>' +
    customs.map(c => pkRow(`<button class="pick dish" data-act="cfPick" data-id="${c.id}"><span class="fthumb ph">${ic('star')}</span><span class="grow">${esc(c.name)}<br><span class="muted small">${c.p ? Math.round(c.p) + ' g đạm' : 'Món cá nhân'}</span></span><b class="small">${Math.round(c.kcal)} kcal</b></button>`, 'c', c.id, c.name)).join('') : '') +
    (mfPast.length ? '<div class="muted small" style="margin:8px 0 4px">Đã ăn trước đây:</div>' + mfPast.map((x, i) => pkRow(`<button class="pick dish" data-act="foodQuick" data-src="p" data-i="${i}">${foodThumb(x)}<span class="grow">${esc(x.name)}<br><span class="muted small">${Math.round(x.p || 0)} g đạm</span></span><b class="small">${fmtNum(Math.round(x.kcal))} kcal</b></button>`, 'p', i, x.name)).join('') + '<div class="muted small" style="margin:8px 0 4px">Món có sẵn:</div>' : '') +
    (!f ? `<div class="muted small" style="margin:2px 0 4px">Bữa ${meal.toLowerCase()}, 1 phần:</div>` : '') +
    dishes.map(([d, i]) => pkRow(`<button class="pick dish" data-act="dishPick" data-i="${i}">${foodThumb({ dish: d[0] })}<span class="grow">${esc(d[0])}<br><span class="muted small">${esc(d[1])} · ${fmtNum(d[4])} g đạm</span></span><b class="small">${d[3]} kcal</b></button>`, 'd', i, d[0])).join('') +
    foods.map(n => `<button class="pick dish" data-act="mfPick" data-name="${esc(n)}">${foodThumb({})}<span class="grow">${esc(n)}<br><span class="muted small">nguyên liệu, tính theo gram</span></span><b class="small">${FOODS[n][0]} kcal/100g</b></button>`).join('') +
    (f.length >= 2 ? `<button class="pick new" data-act="askDishAI">${ic('bolt')} Hỏi AI: "${esc(q.trim())}" bao nhiêu calo?</button>` : '');
}
let groceryDays = 3;
// The menu counts cooked food, the shop sells it raw: [name in the shop, shelf, raw grams for 1 g cooked]. Usual kitchen averages.
const BUY = {
  'Cơm trắng': ['Gạo', 2, .4], 'Cơm gạo lứt': ['Gạo lứt', 2, .43], 'Bún': ['Bún tươi', 2, 1], 'Bánh mì': ['Bánh mì', 2, 1], 'Yến mạch': ['Yến mạch', 2, 1], 'Khoai lang luộc': ['Khoai lang', 2, 1.15],
  'Ức gà': ['Ức gà', 0, 1.35], 'Thịt bò nạc': ['Thịt bò nạc', 0, 1.35], 'Thịt heo nạc': ['Thịt heo nạc', 0, 1.35], 'Cá hồi': ['Cá hồi', 0, 1.25], 'Cá basa': ['Cá basa', 0, 1.25],
  'Trứng gà': ['Trứng gà', 0, 1], 'Lòng trắng trứng': ['Trứng gà', 0, 1], 'Đậu phụ': ['Đậu phụ', 0, 1], 'Rau xanh luộc': ['Rau xanh', 1, 1.2], 'Chuối': ['Chuối', 1, 1], 'Táo': ['Táo', 1, 1],
  'Sữa tươi không đường': ['Sữa tươi không đường', 3, 1], 'Sữa chua không đường': ['Sữa chua không đường', 3, 1], 'Đậu phộng rang': ['Đậu phộng', 3, 1], 'Dầu ăn': ['Dầu ăn', 3, 1],
};
const SHELF = ['Thịt, cá, trứng', 'Rau, trái cây', 'Tinh bột', 'Sữa và đồ khô'];
const gTxt = g => g >= 1000 ? `${fmtNum(Math.round(g / 100) / 10)} kg` : `${Math.round(g)} g`;
function groceryItems(days = groceryDays) {
  const p = S.profile; if (!p) return [];
  const t = targets(p), menu = MENUS[S.menuIdx % MENUS.length], plan = planMenu(menu, t, p.goal), sum = {};
  for (const [, items] of plan) for (const [f, g] of items) {
    const [name, shelf, k] = BUY[f] || [f, 3, 1], u = FOODS[f]?.[4], pc = u && k === 1 && u[0] !== 'chén' ? u : null;
    const x = sum[name] = sum[name] || { name, shelf, g: 0, cooked: 0, n: 0, unit: pc?.[0], white: false };
    x.g += g * days * k; if (k !== 1) x.cooked += g * days; if (pc) x.n += g * days / pc[1]; if (f === 'Lòng trắng trứng') x.white = true;
  }
  return Object.values(sum).map(x => {
    const g = x.g < 100 ? Math.ceil(x.g / 10) * 10 : Math.ceil(x.g / 50) * 50; // never short: rounded up to what a scale at the market shows
    return { ...x, g, qty: x.unit ? `${Math.ceil(x.n - .05)} ${x.unit}` : gTxt(g), sub: x.white ? 'gồm trứng chỉ lấy lòng trắng' : x.cooked && Math.abs(x.g / x.cooked - 1) > .1 ? `chín được ${gTxt(x.cooked)}` : '' };
  }).sort((a, b) => a.shelf - b.shelf || b.g - a.g);
}
const groceryLeft = (l, done) => { const n = l.filter(x => !done.has(x.name)).length; return n ? `Còn ${n} món` : 'Đã mua đủ'; };
function openGrocery() {
  if (S.groceryDone?.length && Date.now() - (S.groceryAt || 0) > 4 * 864e5) S.groceryDone = []; // last week's ticks
  const items = groceryItems(groceryDays), done = new Set(S.groceryDone || []);
  openSheet(`<div class="sheet-h"><h3>Danh sách đi chợ</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="seg" style="margin-bottom:10px">${[1, 3, 5, 7].map(d => `<button class="${groceryDays === d ? 'on' : ''}" data-act="groceryDays" data-v="${d}">${d} ngày</button>`).join('')}</div>
    <div class="row gap muted small"><span class="grow">${esc(MENUS[S.menuIdx % MENUS.length].name)}, khối lượng khi mua</span><span id="grLeft">${groceryLeft(items, done)}</span></div>
    ${SHELF.map((h, k) => { const l = items.filter(x => x.shelf === k); return l.length ? `<h4 class="sw-h">${h}</h4>${l.map(it => `<label class="rep-i gr-i"><input type="checkbox" data-groc="${esc(it.name)}" ${done.has(it.name) ? 'checked' : ''}><span class="grow">${esc(it.name)}${it.sub ? `<small>${it.sub}</small>` : ''}</span><b>${esc(it.qty)}</b></label>`).join('')}` : ''; }).join('')}
    <button class="btn big mt" data-act="groceryShare">Gửi danh sách</button><button class="text-btn" data-act="groceryClear">Bỏ tick tất cả</button>`);
}
async function groceryShare() {
  const done = new Set(S.groceryDone || []), l = groceryItems().filter(x => !done.has(x.name)); if (!l.length) { toast('Đã mua đủ rồi'); return; }
  const text = `Đi chợ ${groceryDays} ngày\n` + SHELF.map((h, k) => { const q = l.filter(x => x.shelf === k); return q.length ? `\n${h}\n${q.map(x => `- ${x.name}: ${x.qty}`).join('\n')}\n` : ''; }).join('');
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Đã chép danh sách'); } catch (e) { toast('Máy này không cho chép'); }
}
function openSavedFoods() {
  const cf = S.customFoods || [], bc = Object.entries(S.barcodes || {}), fm = S.famRecent || [];
  openSheet(`<div class="sheet-h"><h3>Món & mã vạch đã lưu</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <h4>Món của bạn (${cf.length})</h4>
    ${cf.length ? cf.map(c => `<div class="food"><span class="grow">${esc(c.name)}<div class="muted small">${Math.round(c.kcal)} kcal · ${Math.round(c.p || 0)}g đạm</div></span><button class="del" data-act="delCustomFood" data-id="${c.id}" aria-label="Xóa">${ic('x')}</button></div>`).join('') : '<div class="muted small">Chưa có món cá nhân nào.</div>'}
    <h4>Mã vạch đã quét (${bc.length})</h4>
    ${bc.length ? bc.map(([code, p]) => `<div class="food"><span class="grow">${esc(p.name)}<div class="muted small">Mã ${esc(code)} · ${Math.round(p.per?.kcal || 0)} kcal/100${esc(p.unit || 'g')}</div></span><button class="del" data-act="delBarcode" data-code="${esc(code)}" aria-label="Xóa">${ic('x')}</button></div>`).join('') : '<div class="muted small">Chưa lưu mã vạch nào.</div>'}
    <h4>Món mâm cơm AI đã học (${fm.length})</h4>
    ${fm.length ? fm.map((m, i) => `<div class="food"><span class="grow">${esc(m.name)} (${esc(m.unit)})<div class="muted small">${Math.round(m.kcal)} kcal · ${Math.round(m.p || 0)}g đạm</div></span><button class="del" data-act="delFamRecent" data-i="${i}" aria-label="Xóa">${ic('x')}</button></div>`).join('') : '<div class="muted small">Chưa có món nào.</div>'}`);
}
// name, unit, grams per unit, kcal, protein, carbs, fat (per unit, home cooking, oil included)
const FAM = [
  ['Thịt kho', 'miếng', 35, 130, 6, 2, 11], ['Trứng kho', 'quả', 50, 90, 7, 1, 6], ['Cá kho', 'khúc', 80, 150, 15, 4, 8], ['Cá rán', 'khúc', 80, 170, 16, 2, 11],
  ['Thịt luộc', 'miếng', 25, 75, 5, 0, 6], ['Thịt rang cháy cạnh', 'gắp', 30, 110, 6, 3, 8], ['Sườn xào chua ngọt', 'miếng', 50, 150, 8, 8, 10],
  ['Gà luộc', 'miếng', 50, 105, 12, 0, 6], ['Gà rang gừng', 'miếng', 50, 130, 11, 3, 8], ['Bò xào', 'gắp', 30, 70, 6, 2, 4],
  ['Trứng rán', 'quả', 60, 115, 7, 1, 9], ['Trứng luộc', 'quả', 50, 75, 6, 1, 5], ['Đậu phụ rán', 'miếng', 40, 80, 5, 1, 6], ['Đậu sốt cà chua', 'miếng', 50, 65, 4, 3, 4],
  ['Tôm rang', 'con', 12, 25, 3, 0, 1.2], ['Chả lá lốt', 'cái', 35, 80, 5, 1, 6], ['Nem rán', 'cái', 40, 115, 4, 9, 7], ['Chả lợn / chả trứng', 'miếng', 40, 90, 6, 2, 6],
  ['Rau luộc', 'gắp', 40, 10, 1, 2, 0], ['Rau xào', 'gắp', 40, 35, 1, 2, 3], ['Canh rau', 'bát', 250, 30, 2, 4, 1], ['Canh xương / sườn', 'bát', 250, 90, 6, 4, 5],
  ['Canh chua cá', 'bát', 250, 80, 7, 6, 3], ['Canh cua / riêu', 'bát', 250, 90, 6, 6, 4], ['Dưa / cà muối', 'gắp', 25, 6, 0, 1, 0],
  ['Lạc rang', 'thìa', 15, 85, 4, 2, 7], ['Nước kho chan cơm', 'thìa', 15, 25, 1, 1, 2], ['Nước mắm / chấm', 'thìa', 15, 10, 1, 1, 0],
];
const RICE = { kcal: 1.3, p: .027, c: .286, f: .003 }; // per gram, cooked white rice
const bowlG = () => S.settings.bowlG || 150;
const famPreset = x => ({ name: x[0], unit: x[1], g: x[2], kcal: x[3], p: x[4], c: x[5], f: x[6], n: 0 });
let famDraft = null;
const famStepOf = it => it.rice || it.unit === 'bát' ? .5 : 1;
const famRowK = it => it.rice ? it.n * bowlG() * RICE.kcal : it.n * it.kcal;
function famTotals() {
  return famDraft.items.reduce((a, it) => it.rice ? { kcal: a.kcal + it.n * bowlG() * RICE.kcal, p: a.p + it.n * bowlG() * RICE.p }
    : { kcal: a.kcal + it.n * it.kcal, p: a.p + it.n * it.p }, { kcal: 0, p: 0 });
}
function openFamily() {
  slot = newSlot(foodDay); slot.meal = slot.k === dayKey() ? mealOf(Date.now()) : 'Tối'; if (slot.k < logDay()) slot.time = mealDefaultTime('Tối');
  famDraft = { img: null, stage: 'edit', note: '', items: [{ name: 'Cơm trắng', unit: 'bát', rice: true, n: 0 }] };
  renderFamily();
}
function renderFamily() {
  const m = famDraft, t = famTotals(), have = new Set(m.items.map(i => fold(i.name)));
  const cnt = {}; for (const f of Object.values(S.food).flat()) if (f.src === 'family') { const n = fold(f.name.replace(/ \([^()]*\)$/, '')); cnt[n] = (cnt[n] || 0) + 1; }
  const extra = [...(S.famRecent || []), ...FAM.map(famPreset)].sort((a, b) => (cnt[fold(b.name)] || 0) - (cnt[fold(a.name)] || 0)).filter((x, i, a) => !have.has(fold(x.name)) && a.findIndex(y => fold(y.name) === fold(x.name)) === i);
  const row = (it, i) => `<div class="fam-row">
      ${it.rice ? `<span class="fthumb ph">${ic('apple')}</span>` : foodThumb({ dish: DISH_SRC[it.name] ? it.name : null })}
      <div class="grow"><b>${esc(it.name)}</b><small>${it.rice ? `bát ${bowlG()} g ≈ ${fmtNum(Math.round(bowlG() * RICE.kcal))} kcal <button class="link" data-act="famBowl">Đổi cỡ bát</button>`
        : `1 ${esc(it.unit)} ≈ ${fmtNum(Math.round(it.kcal))} kcal · ${fmtNum(Math.round(it.p * 10) / 10)} g đạm`}${it.ai ? ' · AI' : ''}</small></div>
      <div class="stepper"><button data-act="famStep" data-i="${i}" data-d="-1" aria-label="Bớt">${ic('minus')}</button><b id="famN${i}">${fmtNum(it.n)}</b><button data-act="famStep" data-i="${i}" data-d="1" aria-label="Thêm">${ic('plus')}</button></div>
      <span class="fam-k" id="famK${i}">${it.n ? fmtNum(Math.round(famRowK(it))) : ''}</span></div>`;
  openSheet(`<div class="sheet-h"><h3>Mâm cơm gia đình</h3><button class="link" data-act="closeSheet">Hủy</button></div>
    ${m.img ? `<img class="meal-img" src="${m.img}" alt="Ảnh mâm cơm">` : ''}
    ${slotPicker()}
    ${m.stage === 'busy' ? `<div class="empty">${niuBusy()}AI đang nhận các món trên mâm… <span class="ai-sec" data-t0="${Date.now()}"></span></div><div id="aiPart" class="ai-part"></div>` : `
      ${m.img ? (m.note ? `<div class="muted small" style="margin:8px 0">${esc(m.note)}</div>` : '') : `<button class="btn big mt" data-act="famSnap">${ic('camera')} Chụp mâm để AI nhận món</button>`}
      <div class="muted small" style="margin:12px 0 2px">Phần bạn đã ăn:</div>
      ${m.items.map(row).join('')}
      <div class="muted small" style="margin:14px 0 6px">Thêm món (kcal mỗi phần):</div>
      <div class="chips wrap">${extra.slice(0, 40).map((x, i) => `<button class="chip" data-act="famAdd" data-i="${i}">${esc(x.name)} <small>${fmtNum(Math.round(x.kcal))}</small></button>`).join('')}</div>
      <div class="fam-tot"><span class="grow">Phần của bạn</span><b id="famTot">${fmtNum(Math.round(t.kcal))} kcal · ${Math.round(t.p)} g đạm</b></div>
      ${aftBox}<button class="btn primary big mt" data-act="famSave">Thêm vào nhật ký</button>`}`, () => { famDraft = null; slot = null; });
  famDraft._extra = extra;
}
function famStep(i, d) {
  const it = famDraft.items[i], s = famStepOf(it); it.n = Math.max(0, Math.round((it.n + d * s) * 2) / 2);
  $('#famN' + i).textContent = fmtNum(it.n); $('#famK' + i).textContent = it.n ? fmtNum(Math.round(famRowK(it))) : '';
  const t = famTotals(); $('#famTot').textContent = `${fmtNum(Math.round(t.kcal))} kcal · ${Math.round(t.p)} g đạm`;
}
const FAM_SCHEMA = obj({ isFood: { type: 'boolean' }, note: { type: 'string' },
  dishes: { type: 'array', items: obj({ name: { type: 'string' }, unit: { type: 'string' }, unitGrams: { type: 'number' }, kcalPerUnit: { type: 'number' }, proteinPerUnit: { type: 'number' }, carbsPerUnit: { type: 'number' }, fatPerUnit: { type: 'number' } }) } });
async function famAI(dataUrl, onPartial) {
  return askAI({
    system: 'Bạn là chuyên gia dinh dưỡng Việt Nam. Ảnh là MÂM CƠM GIA ĐÌNH nhiều người ăn chung; người dùng sẽ tự đếm phần mình ăn, nên bạn KHÔNG ước tổng cả mâm. ' +
      'Nhiệm vụ: nhận ra từng món trên mâm (bỏ qua cơm trắng vì app tính riêng theo bát). Với mỗi món chọn một đơn vị đếm tự nhiên khi gắp ăn: miếng, khúc, quả, con, cái, gắp (rau, món thái nhỏ), bát (canh), thìa (nước chấm, nước kho, lạc). ' +
      'Ước khối lượng 1 đơn vị (gram) và calo, đạm, tinh bột, chất béo của 1 đơn vị đúng theo cách nấu thấy trong ảnh, đã tính dầu mỡ thấm vào món; khi không chắc thì chọn mức cao hơn. ' +
      'Nếu trên mâm có bát nước chấm hoặc món kho có nước thì thêm một dòng "Nước kho chan cơm" hoặc "Nước mắm / chấm" đơn vị thìa. Tên món tiếng Việt ngắn gọn, ưu tiên dùng đúng tên trong danh sách sau nếu khớp: ' + FAM.map(x => x[0]).join(', ') + '. ' +
      'Nếu ảnh không phải đồ ăn: isFood=false, dishes rỗng. note: 1 câu nhận xét thẳng về mâm (món nhiều dầu mỡ nên gắp ít, món nào nhiều đạm nên ưu tiên).',
    content: [{ image: dataUrl.split(',')[1] }, { text: mealContext() + '\nNhận các món trên mâm này.' }], schema: FAM_SCHEMA, maxTokens: 3000, onPartial, media: 'MEDIA_RESOLUTION_MEDIUM',
  });
}
async function famPhoto(f) {
  const img = await photoToJpeg(f), lm = f.lastModified, age = Date.now() - lm;
  if (age > 15 * 6e4 && age < 7 * 864e5) slot = { k: dayKey(lm), meal: mealOf(lm), time: hhmm(lm), guessed: true };
  const m = famDraft; m.img = img; m.stage = 'busy'; renderFamily();
  try {
    const r = await famAI(img, t => aiPartList(t, 'dishes', x => x.kcalPerUnit));
    const ai = (r.isFood ? r.dishes : []).filter(x => x.kcalPerUnit > 0 && x.unitGrams > 0)
      .map(x => ({ name: x.name.trim(), unit: x.unit.trim() || 'miếng', g: x.unitGrams, kcal: x.kcalPerUnit, p: x.proteinPerUnit || 0, c: x.carbsPerUnit || 0, f: x.fatPerUnit || 0, n: 0, ai: true }));
    m.items = [m.items[0], ...ai, ...m.items.slice(1).filter(it => !ai.some(a => fold(a.name) === fold(it.name)))];
    m.note = r.isFood ? r.note : 'Ảnh này không giống mâm cơm, hãy chọn món bằng tay.';
  } catch (e) { m.note = 'AI lỗi: ' + e.message + ' · Vẫn chọn món bằng tay được.'; }
  m.stage = 'edit'; if (famDraft === m) renderFamily();
}
async function famSave() {
  const m = famDraft, eaten = m.items.filter(it => it.n > 0);
  if (!eaten.length) { toast('Bấm + để đếm phần bạn đã ăn'); return; }
  let ph = null;
  if (m.img) { const src = await thumbOf(m.img); if (src) { ph = uid(); S.photos = { ...(S.photos || {}), [ph]: { t: Date.now(), src } }; } }
  addFood(eaten.map(it => {
    const g = it.rice ? it.n * bowlG() : it.n * it.g, k = it.rice ? g * RICE.kcal : it.n * it.kcal;
    return { name: `${it.name} (${fmtNum(it.n)} ${it.unit})`, g: Math.round(g), kcal: k, p: it.rice ? g * RICE.p : it.n * it.p, c: it.rice ? g * RICE.c : it.n * it.c, f: it.rice ? g * RICE.f : it.n * it.f,
      src: 'family', ...(DISH_SRC[it.name] ? { dish: it.name } : {}), ...(ph ? { ph } : {}) };
  }));
  // remember dishes the AI found (with their per-unit values) for next time
  const learned = m.items.filter(it => it.ai).map(({ name, unit, g, kcal, p, c, f }) => ({ name, unit, g, kcal, p, c, f, n: 0 }));
  if (learned.length) S.famRecent = [...learned, ...(S.famRecent || []).filter(x => !learned.some(y => fold(y.name) === fold(x.name)))].slice(0, 24);
  const t = famTotals(), lbl = `${slot.meal.toLowerCase()} ${dayLabel(slot.k).toLowerCase()}`;
  save(); famDraft = null; slot = null; sheetOnClose = null; closeSheet(); render(); toast(`Đã thêm ${fmtNum(Math.round(t.kcal))} kcal vào bữa ${lbl}`);
}
// Sample-menu meal -> today's log, at that meal's usual hour (or now if that hour has passed less than 2h ago).
const MENU_HOUR = m => /sáng/i.test(m) ? 7.5 : /trưa/i.test(m) ? 12 : /phụ/i.test(m) ? 16 : 19;
function menuEat(mi) {
  const p = S.profile; if (!p) return;
  const plan = planMenu(MENUS[S.menuIdx % MENUS.length], targets(p), p.goal), meal = plan[mi]; if (!meal) return;
  const k = logDay(), t = dayStart(k) + MENU_HOUR(meal[0]) * 36e5;
  (S.food[k] = S.food[k] || []).push(...meal[1].map(([f, g, m]) => ({ id: uid(), t, name: f, g: Math.round(g), kcal: m[0], p: m[1], c: m[2], f: m[3], src: 'menu' })));
  foodDay = k; save(); render(); toast(`Đã ghi ${meal[0].toLowerCase()}: ${fmtNum(Math.round(meal[1].reduce((a, [, , m]) => a + m[0], 0)))} kcal`);
}
function copyMeal(m) {
  const from = foodDay, k = dayKey(), it = (S.food[from] || []).filter(f => mealOf(f.t) === m); if (!it.length || from === k) return;
  const shift = dayStart(k) - dayStart(from);
  (S.food[k] = S.food[k] || []).push(...it.map(({ ph, ...f }) => ({ ...f, id: uid(), t: f.t + shift, src: 'copy' })));
  foodDay = k; save(); render(); window.scrollTo(0, 0); toast(`Đã chép bữa ${m.toLowerCase()} (${it.length} món) sang hôm nay`);
}
function addFood(items) {
  const s = slot || newSlot(foodDay), t = slot ? slotTime() : logTime(foodDay);
  (S.food[s.k] = S.food[s.k] || []).push(...items.map(i => foodClean({ id: uid(), t, ...i })));
  foodDay = s.k; save();
}

