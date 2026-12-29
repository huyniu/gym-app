// Quick food logging: repeat a recent meal, saved favourite meals, barcode scanning (Open Food Facts),
// and meal photos queued for the AI while there is no network.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

// ---------- Repeat a meal / favourite meals ----------
const mealItems = list => list.map(f => ({ name: f.name, g: f.g || 0, kcal: f.kcal, p: f.p || 0, c: f.c || 0, f: f.f || 0, ...(f.dish ? { dish: f.dish } : {}), ...(f.code ? { code: f.code } : {}) }));
const mealSig = items => items.map(i => i.name).sort().join('|');
const sumOf = (items, key) => items.reduce((a, i) => a + (i[key] || 0), 0);
// Meals of the last 7 days, newest first, one per distinct set of dishes (favourites are left out).
function recentMeals() {
  const out = [], seen = new Set((S.favMeals || []).map(m => mealSig(m.items)));
  for (let i = 0; i < 7; i++) {
    const k = addDays(dayKey(), -i), list = S.food[k] || [];
    for (const m of ['Tối', 'Chiều', 'Trưa', 'Sáng']) {
      const it = list.filter(f => mealOf(f.t) === m); if (!it.length) continue;
      const items = mealItems(it), sig = mealSig(items); if (seen.has(sig)) continue; seen.add(sig);
      out.push({ id: k + '|' + m, k, meal: m, items, name: `${m} ${dayLabel(k).toLowerCase()}` });
    }
  }
  const now = mealOf(Date.now()); // the meal you are about to eat comes first
  return out.sort((a, b) => (b.meal === now) - (a.meal === now)).slice(0, 6);
}
function quickMealsRow() {
  const fav = S.favMeals || [], rec = recentMeals();
  const row = (id, title, items, star) => `<button data-act="repeatOpen" data-id="${esc(id)}"><span class="grow">${star ? ic('star') : ''}${esc(title)}<small>${esc(items.map(i => i.name).join(', '))}</small></span><b>${fmtNum(Math.round(sumOf(items, 'kcal')))} kcal</b></button>`;
  const n = fav.length + rec.length; if (!n) return '';
  return foldCard('again', li('refresh') + 'Ăn lại', n + ' bữa', `<div class="kv rows">${fav.map(m => row('fav:' + m.id, m.name, m.items, true)).join('')}${rec.map(m => `<button data-act="repeatOpen" data-id="${esc('rec:' + m.id)}"><span class="grow">${esc(m.items.map(i => i.name).join(', '))}<small>${esc(m.name)}, ${Math.round(sumOf(m.items, 'p'))} g đạm</small></span><b>${fmtNum(Math.round(sumOf(m.items, 'kcal')))} kcal</b></button>`).join('')}</div>`);
}
let repeatDraft = null;
function openRepeat(id) {
  const [kind, key] = [id.slice(0, 3), id.slice(4)];
  const m = kind === 'fav' ? (S.favMeals || []).find(x => x.id === key) : recentMeals().find(x => x.id === key); if (!m) return;
  repeatDraft = { kind, id: key, name: m.name, items: m.items.map(i => ({ ...i, on: true })) };
  slot = newSlot(foodDay); renderRepeat();
}
function repeatTotText() { const on = repeatDraft.items.filter(i => i.on); return `${fmtNum(Math.round(sumOf(on, 'kcal')))} kcal · ${Math.round(sumOf(on, 'p'))} g đạm`; }
function renderRepeat() {
  const r = repeatDraft;
  openSheet(`<div class="sheet-h"><h3>${r.kind === 'fav' ? esc(r.name) : 'Ăn lại ' + esc(r.name[0].toLowerCase() + r.name.slice(1))}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    ${slotPicker()}
    <div class="mt">${r.items.map((i, n) => `<label class="rep-i"><input type="checkbox" data-rep="${n}" ${i.on ? 'checked' : ''}>${foodThumb(i)}<span class="grow">${esc(i.name)}<small>${i.g ? fmtNum(i.g) + ' g · ' : ''}${fmtNum(Math.round(i.kcal))} kcal · ${Math.round(i.p)} g đạm</small></span></label>`).join('')}</div>
    <div class="fam-tot"><span class="grow">Tổng</span><b id="repTot">${repeatTotText()}</b></div>
    ${aftBox}<button class="btn primary big mt" data-act="repeatSave">Thêm vào nhật ký</button>
    ${r.kind === 'fav' ? `<button class="text-btn" data-act="favDel" style="color:var(--danger)">Xóa khỏi bữa quen</button>`
      : `<input id="favName" class="mt" placeholder="Đặt tên bữa quen (tùy chọn)" value="">
         <button class="text-btn" data-act="favAdd">${ic('star')} Lưu thành bữa quen</button>`}`, () => { repeatDraft = null; slot = null; });
}
function repeatSave() {
  const on = repeatDraft.items.filter(i => i.on); if (!on.length) { toast('Chọn ít nhất 1 món'); return; }
  addFood(on.map(({ on: _, ...i }) => ({ ...i, src: 'repeat' })));
  const lbl = `${slot.meal.toLowerCase()} ${dayLabel(slot.k).toLowerCase()}`;
  repeatDraft = null; slot = null; sheetOnClose = null; closeSheet(); render(); toast(`Đã thêm ${fmtNum(Math.round(sumOf(on, 'kcal')))} kcal vào bữa ${lbl}`);
}
function favAdd() {
  const on = repeatDraft.items.filter(i => i.on); if (!on.length) { toast('Chọn ít nhất 1 món'); return; }
  const typed = $('#favName')?.value.trim();
  const name = typed || (prompt('Đặt tên bữa quen', 'Bữa ' + repeatDraft.name.split(' ')[0].toLowerCase() + ' quen') || '').trim(); if (!name) return;
  const fav = { id: uid(), name, items: on.map(({ on: _, ...i }) => i) };
  S.favMeals = [...(S.favMeals || []), fav]; save(); render();
  repeatDraft = { ...repeatDraft, kind: 'fav', id: fav.id, name }; renderRepeat(); toast('Đã lưu bữa quen, lần sau chạm một cái là ghi');
}
function favDel() {
  if (!confirm(`Xóa "${repeatDraft.name}" khỏi bữa quen?`)) return;
  S.favMeals = (S.favMeals || []).filter(m => m.id !== repeatDraft.id); save();
  repeatDraft = null; slot = null; sheetOnClose = null; closeSheet(); render();
}

// ---------- A scanned product (reading the code and looking it up: js/scan.js) ----------
let prodDraft = null;
function openProduct(code, p) {
  prodDraft = { code, name: p.name || '', per: p.per ? { ...p.per } : { kcal: 0, p: 0, c: 0, f: 0 }, serving: p.serving || 0, unit: p.unit || 'g',
    g: p.lastG || p.serving || 100, manual: !p.per, src: p.src || 'manual', why: p.why, named: !!p.name, known: !!S.barcodes?.[code] };
  if (!slot) slot = newSlot(foodDay);
  renderProduct();
}
function renderProduct() {
  const d = prodDraft, u = d.unit, v = n => n ? fmtIn(Math.round(n * 10) / 10) : '';
  const sizes = [...new Set([d.serving, 100, ...(u === 'ml' ? [180, 250, 330] : [30, 50])].filter(x => x > 0))];
  openSheet(`<div class="sheet-h"><h3>${d.manual ? 'Thêm sản phẩm mới' : 'Sản phẩm'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small">Mã ${esc(d.code)}${d.known ? ' · đã lưu trên máy' : d.src === 'off' ? ' · dữ liệu Open Food Facts' : ''}</div>
    ${d.manual ? `<p class="small mt pd-why">${d.why === 'net' ? 'Đọc được mã nhưng chưa hỏi được kho sản phẩm vì mạng lỗi.' : d.named ? 'Kho có tên sản phẩm này nhưng thiếu số calo.' : 'Đọc được mã, nhưng kho chưa có sản phẩm này.'} Thêm một lần, lần sau quét là ra ngay.</p>
    <button class="btn primary big" data-act="prodLabel" ${d.busy ? 'disabled' : ''}>${ic('camera')} ${d.busy ? 'Đang đọc bao bì…' : 'Chụp bảng dinh dưỡng'}</button>` : ''}
    <div class="row gap mt"><input id="pdName" class="grow" value="${esc(d.name)}" aria-label="Tên sản phẩm" placeholder="Tên sản phẩm">${d.manual ? '<button class="btn" data-act="prodFind">Tìm tên</button>' : ''}</div>
    ${d.found === 'wait' ? '<div class="muted small mt">Đang tìm…</div>' : d.found === null || !d.manual ? '' : d.found?.length ? `<div class="kv mt pd-f">${d.found.map((p, i) => `<button data-act="prodTake" data-i="${i}"><span class="grow">${esc(p.name)}</span><b>${fmtNum(Math.round(p.per.kcal))} <small>kcal</small></b></button>`).join('')}</div>` : d.found ? '<div class="muted small mt">Không thấy tên này trong kho.</div>' : ''}
    <div class="muted small mt">Trong 100 ${u}:</div>
    <div class="mi-row mi4"><label>Kcal<input id="pdK" inputmode="decimal" value="${v(d.per.kcal)}"></label><label>Đạm g<input id="pdP" inputmode="decimal" value="${v(d.per.p)}"></label>
      <label>Tinh bột g<input id="pdC" inputmode="decimal" value="${v(d.per.c)}"></label><label>Béo g<input id="pdF" inputmode="decimal" value="${v(d.per.f)}"></label></div>
    <div class="muted small mt">Bạn ${u === 'ml' ? 'uống' : 'ăn'} bao nhiêu ${u}?</div>
    <div class="chips wrap" style="margin-top:6px">${sizes.map(x => `<button class="chip ${x === d.g ? 'on' : ''}" data-act="prodG" data-v="${x}">${x === d.serving ? `1 phần · ` : ''}${fmtNum(x)} ${u}</button>`).join('')}</div>
    <div class="mi-row mt"><label>Lượng (${u})<input id="pdG" inputmode="decimal" value="${fmtIn(d.g)}"></label></div>
    <div class="mt">${slotPicker()}</div>
    <div class="fam-tot"><span class="grow">Tổng</span><b id="pdTot"></b></div>
    ${aftBox}<button class="btn primary big mt" data-act="prodSave">Thêm vào nhật ký</button>
    ${d.known ? `<button class="text-btn" data-act="prodForget" style="color:var(--danger)">Xóa sản phẩm đã lưu</button>` : ''}`, () => { prodDraft = null; slot = null; });
  prodTot();
}
function prodRead() {
  const d = prodDraft; d.name = $('#pdName').value.trim(); d.g = numK($('#pdG').value);
  d.per = { kcal: num($('#pdK').value), p: num($('#pdP').value), c: num($('#pdC').value), f: num($('#pdF').value) };
}
function prodTot() {
  if (!prodDraft || !$('#pdTot')) return; prodRead();
  const d = prodDraft, k = d.g / 100;
  $('#pdTot').textContent = `${fmtNum(Math.round(d.per.kcal * k))} kcal · ${Math.round(d.per.p * k)} g đạm`;
  document.querySelectorAll('[data-act="prodG"]').forEach(b => b.classList.toggle('on', +b.dataset.v === d.g));
}
// numbers no food can have: pure fat is 900 kcal in 100 g, so more than that is nearly always the kJ of the label
function prodBad(d) {
  const { kcal, p, c, f } = d.per;
  if (kcal > 910) return `${fmtNum(kcal)} kcal trong 100 ${d.unit} là quá cao. Nếu số này là kJ thì nhập ${fmtNum(Math.round(kcal / 4.184))}`;
  if (Math.min(kcal, p, c, f) < 0 || p + c + f > 105) return `Đạm, tinh bột và béo cộng lại không thể quá 100 g`;
  return d.g > 5000 ? 'Kiểm tra lại lượng đã ăn' : '';
}
function prodSave() {
  prodRead(); const d = prodDraft, k = d.g / 100;
  if (!d.name) { toast('Nhập tên sản phẩm'); return; }
  if (!(d.per.kcal > 0 || (d.src === 'off' && !d.manual)) || !(d.g > 0)) { toast('Cần kcal trong 100 ' + d.unit + ' và lượng đã ăn'); return; }
  const bad = prodBad(d); if (bad) { toast(bad, 5000); return; }
  S.barcodes = { ...(S.barcodes || {}), [d.code]: { name: d.name, per: d.per, serving: d.serving, unit: d.unit, lastG: d.g, src: d.src } };
  addFood([{ name: `${d.name} ${fmtNum(d.g)} ${d.unit}`, g: d.g, kcal: d.per.kcal * k, p: d.per.p * k, c: d.per.c * k, f: d.per.f * k, src: 'barcode', code: d.code }]);
  const kc = Math.round(d.per.kcal * k); prodDraft = null; slot = null; sheetOnClose = null; closeSheet(); render(); toast(`Đã thêm ${fmtNum(kc)} kcal`);
}
function prodForget() {
  if (!confirm('Xóa sản phẩm đã lưu? Lần sau quét sẽ tìm lại trên mạng.')) return;
  delete S.barcodes[prodDraft.code]; save(); prodDraft = null; slot = null; sheetOnClose = null; closeSheet(); render();
}

// ---------- Meal photos waiting for the AI ----------
// No network (e.g. in the gym): the photo is kept and sent by itself when the phone is back online.
const QUEUE_MAX = 8;
function queueMeal(img, hint, s) {
  S.mealQueue = [...(S.mealQueue || []), { id: uid(), img, hint: hint || '', slot: { k: s.k, meal: s.meal, time: s.time }, t: Date.now() }].slice(-QUEUE_MAX);
  save();
}
let queueBusy = false;
async function runMealQueue() {
  if (queueBusy || !S.mealQueue?.length || !navigator.onLine || !hasKey()) return;
  queueBusy = true;
  try {
    while (S.mealQueue?.length) {
      const q = S.mealQueue[0];
      let r;
      try { r = await aiMeal(q.img, q.hint, null, q.slot.k); }
      catch (e) { q.err = e.message; save(); render(); break; } // offline again, quota…: try again later
      delete q.err; S.mealQueue = S.mealQueue.filter(x => x.id !== q.id);
      const items = (r.isFood ? r.items : []).filter(i => i.grams > 0 || i.kcal > 0);
      if (items.length) {
        const src = await thumbOf(q.img), ph = src ? uid() : null;
        if (ph) S.photos = { ...(S.photos || {}), [ph]: { t: Date.now(), src } };
        const [hh, mm] = q.slot.time.split(':').map(Number), t = dayStart(q.slot.k) + hh * 36e5 + mm * 6e4;
        (S.food[q.slot.k] = S.food[q.slot.k] || []).push(...items.map(i => ({ id: uid(), t, name: (i.name || '').trim() || 'Món ăn', g: Math.round(i.grams), kcal: i.kcal, p: i.protein, c: i.carbs, f: i.fat, src: 'ai', ...(ph ? { ph } : {}) })));
        toast(`AI đã tính bữa ${q.slot.meal.toLowerCase()} ${dayLabel(q.slot.k).toLowerCase()}: ${fmtNum(Math.round(sumOf(items, 'kcal')))} kcal. Chạm từng món để sửa nếu sai.`, 6000);
      } else toast('Một ảnh trong hàng chờ không giống đồ ăn, đã bỏ qua.', 4000);
      save(); render();
    }
  } finally { queueBusy = false; }
}
function queueCard() {
  const q = S.mealQueue || []; if (!q.length) return '';
  const err = q[0].err && navigator.onLine ? q[0].err : '';
  return `<div class="card queue-card"><div class="row gap"><span class="qt-ic">${niuHead('', navigator.onLine ? 'idle' : 'tired') || ic('clock')}</span><span class="grow"><b>${q.length} bữa chờ AI tính</b>
      <small class="${err ? 'err' : ''}">${err ? esc(err) : 'Có mạng là app tự gửi và thêm vào nhật ký.'}</small></span>
      <button class="btn" data-act="queueRun" ${navigator.onLine ? '' : 'disabled'}>Gửi</button></div>
    <div class="qthumbs">${q.map(x => `<div class="qthumb"><img src="${x.img}" alt="Ảnh chờ tính"><span>${esc(x.slot.meal)} ${esc(x.slot.time)}</span>
      <button class="del" data-act="queueDel" data-id="${x.id}" aria-label="Bỏ ảnh này">${ic('x')}</button></div>`).join('')}</div></div>`;
}
