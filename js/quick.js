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
  return foldCard('again', 'Ăn lại', n + ' bữa', `<div class="kv rows">${fav.map(m => row('fav:' + m.id, m.name, m.items, true)).join('')}${rec.map(m => `<button data-act="repeatOpen" data-id="${esc('rec:' + m.id)}"><span class="grow">${esc(m.items.map(i => i.name).join(', '))}<small>${esc(m.name)}, ${Math.round(sumOf(m.items, 'p'))} g đạm</small></span><b>${fmtNum(Math.round(sumOf(m.items, 'kcal')))} kcal</b></button>`).join('')}</div>`);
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

// ---------- Barcode scanning ----------
// ZXing (MIT, lib/zxing.min.js) is loaded only when the scanner opens. Product data: Open Food Facts (only the barcode is sent).
const loadZXing = () => window.ZXing ? Promise.resolve() : new Promise((ok, bad) => {
  const s = document.createElement('script'); s.src = 'lib/zxing.min.js'; s.onload = ok; s.onerror = () => bad(new Error('Không tải được bộ quét mã vạch')); document.head.append(s);
});
const zxNew = () => new ZXing.BrowserMultiFormatReader(new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS,
  ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128'].map(f => ZXing.BarcodeFormat[f])]]));
let zxReader = null;
function scanStop() { if (zxReader) { try { zxReader.reset(); } catch (e) { /* already stopped */ } zxReader = null; } }
async function openScan() {
  slot = newSlot(foodDay);
  openSheet(`<div class="sheet-h"><h3>Quét mã vạch</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="scan-box"><video id="scanVid" playsinline muted autoplay></video><i class="scan-line"></i></div>
    <div class="muted small" id="scanMsg" style="text-align:center;margin:8px 0">Đưa mã vạch trên bao bì vào khung</div>
    <div class="row gap"><input id="scanCode" class="grow" inputmode="numeric" placeholder="Hoặc gõ số dưới mã vạch"><button class="btn" data-act="scanType">Tìm</button></div>
    <button class="text-btn" data-act="scanPhoto">${ic('camera')} Chụp ảnh mã vạch thay vì quét</button>`, () => { scanStop(); slot = null; });
  try {
    await loadZXing(); if (!$('#scanVid')) return;
    zxReader = zxNew();
    await zxReader.decodeFromConstraints({ video: { facingMode: 'environment' } }, $('#scanVid'), res => {
      if (!res || !zxReader) return;
      scanStop(); try { navigator.vibrate?.(60); } catch (e) { /* not on iPhone */ }
      lookupBarcode(res.getText());
    });
  } catch (e) {
    scanStop(); const m = $('#scanMsg');
    if (m) m.textContent = `Không mở được camera${e.name === 'NotAllowedError' ? ' (chưa cho phép)' : ''}. Dùng nút chụp ảnh hoặc gõ số.`;
  }
}
async function scanFromPhoto(file) {
  try {
    await loadZXing(); const url = URL.createObjectURL(file);
    try { const res = await zxNew().decodeFromImageUrl(url); lookupBarcode(res.getText()); }
    finally { URL.revokeObjectURL(url); }
  } catch (e) { toast('Không đọc được mã vạch. Chụp gần, thẳng và đủ sáng hơn, hoặc gõ số.', 4000); }
}
function offProduct(x) {
  const n = x.nutriments || {}, kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null);
  const name = [x.product_name_vi || x.product_name || x.product_name_en, (x.brands || '').split(',')[0].trim()].filter(Boolean).join(' · ');
  return { name, per: kcal != null ? { kcal, p: n.proteins_100g || 0, c: n.carbohydrates_100g || 0, f: n.fat_100g || 0 } : null,
    serving: +x.serving_quantity || 0, unit: /ml|\bl\b/i.test(x.quantity || '') ? 'ml' : 'g', src: 'off' };
}
async function lookupBarcode(code) {
  scanStop(); code = String(code || '').replace(/\D/g, '');
  if (code.length < 6) { toast('Mã vạch phải có ít nhất 6 số'); return; }
  const have = S.barcodes?.[code]; if (have) { openProduct(code, have); return; }
  if (!slot) slot = newSlot(foodDay);
  const keep = slot;
  openSheet(`<div class="sheet-h"><h3>Mã ${esc(code)}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${niuBusy()}Đang tìm sản phẩm…</div>`);
  let p = null;
  if (navigator.onLine) {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_vi,product_name_en,brands,nutriments,serving_quantity,quantity`, { signal: ctl.signal });
      clearTimeout(timer); const d = await r.json().catch(() => ({}));
      if (d.status === 1 && d.product) p = offProduct(d.product);
    } catch (e) { /* not found or no network: fill in by hand */ }
  }
  slot = keep; openProduct(code, p || { name: '', per: null, src: 'manual' });
}
let prodDraft = null;
function openProduct(code, p) {
  prodDraft = { code, name: p.name || '', per: p.per ? { ...p.per } : { kcal: 0, p: 0, c: 0, f: 0 }, serving: p.serving || 0, unit: p.unit || 'g',
    g: p.lastG || p.serving || 100, manual: !p.per, src: p.src || 'manual', known: !!S.barcodes?.[code] };
  if (!slot) slot = newSlot(foodDay);
  renderProduct();
}
function renderProduct() {
  const d = prodDraft, u = d.unit, v = n => n ? fmtIn(Math.round(n * 10) / 10) : '';
  const sizes = [...new Set([d.serving, 100, ...(u === 'ml' ? [180, 250, 330] : [30, 50])].filter(x => x > 0))];
  openSheet(`<div class="sheet-h"><h3>${d.manual ? 'Sản phẩm chưa có dữ liệu' : 'Sản phẩm'}</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="muted small">Mã ${esc(d.code)}${d.known ? ' · đã lưu trên máy' : d.src === 'off' ? ' · dữ liệu Open Food Facts' : ''}</div>
    ${d.manual ? `<div class="small mt" style="color:var(--warn)">Chưa có sản phẩm này. Nhập theo cột 100 ${u} trên bao bì.</div>` : ''}
    <input id="pdName" class="mt" value="${esc(d.name)}" placeholder="Tên sản phẩm">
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
  const d = prodDraft; d.name = $('#pdName').value.trim(); d.g = num($('#pdG').value);
  d.per = { kcal: num($('#pdK').value), p: num($('#pdP').value), c: num($('#pdC').value), f: num($('#pdF').value) };
}
function prodTot() {
  if (!prodDraft || !$('#pdTot')) return; prodRead();
  const d = prodDraft, k = d.g / 100;
  $('#pdTot').textContent = `${fmtNum(Math.round(d.per.kcal * k))} kcal · ${Math.round(d.per.p * k)} g đạm`;
  document.querySelectorAll('[data-act="prodG"]').forEach(b => b.classList.toggle('on', +b.dataset.v === d.g));
}
function prodSave() {
  prodRead(); const d = prodDraft, k = d.g / 100;
  if (!d.name) { toast('Nhập tên sản phẩm'); return; }
  if (!(d.per.kcal > 0) || !(d.g > 0)) { toast('Cần kcal trong 100 ' + d.unit + ' và lượng đã ăn'); return; }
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
