// Reading a barcode with the camera or from a photo, and what to do when no database knows the product.
// ZXing (MIT, lib/zxing.min.js) is loaded only when the scanner opens; phones with a built-in reader use that one as well.
// Classic script: shares the global scope with the other js/*.js files (see the load order in index.html).

const loadZXing = () => window.ZXing ? Promise.resolve() : new Promise((ok, bad) => {
  const s = document.createElement('script'); s.src = 'lib/zxing.min.js'; s.onload = ok; s.onerror = () => bad(new Error('Không tải được bộ quét mã vạch')); document.head.append(s);
});
// The last digit of every retail barcode checks the others, so a misread is caught here.
function eanOk(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = [...c].map(Number), last = d.pop(); return (10 - d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10) % 10 === last;
}
const eanFull = c => c.length === 12 ? '0' + c : c; // a 12-digit US code is the 13-digit one without its leading 0
let zxOne = null, bdOne; // the readers, made once
function zxRead(cv, hard = true) {
  if (!window.ZXing) return '';
  if (!zxOne) { zxOne = new ZXing.MultiFormatReader(); }
  const H = ZXing.DecodeHintType, hints = new Map([[H.POSSIBLE_FORMATS, ['EAN_13', 'EAN_8', 'UPC_A'].map(f => ZXing.BarcodeFormat[f])]]); if (hard) hints.set(H.TRY_HARDER, true);
  for (const B of [ZXing.HybridBinarizer, ZXing.GlobalHistogramBinarizer]) {
    try { const t = zxOne.decode(new ZXing.BinaryBitmap(new B(new ZXing.HTMLCanvasElementLuminanceSource(cv))), hints).getText(); if (eanOk(t)) return eanFull(t); } catch (e) { /* nothing in this picture */ }
  }
  return '';
}
async function nativeRead(src) {
  if (bdOne === undefined) try { const f = await window.BarcodeDetector?.getSupportedFormats?.(); bdOne = f?.includes('ean_13') ? new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) }) : null; } catch (e) { bdOne = null; }
  if (!bdOne) return '';
  try { const c = (await bdOne.detect(src)).map(x => x.rawValue).find(eanOk); return c ? eanFull(c) : ''; } catch (e) { return ''; }
}
// Part of a picture (in shares of its size) on a canvas w pixels wide, turned a quarter when asked.
function scanCut(src, sw, sh, [x, y, cw, ch], w, turn) {
  const pw = sw * cw, ph = sh * ch, k = w / (turn ? ph : pw), c = document.createElement('canvas');
  c.width = Math.round((turn ? ph : pw) * k); c.height = Math.round((turn ? pw : ph) * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  if (turn) { g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, x * sw, y * sh, pw, ph, 0, 0, c.height, c.width); }
  else g.drawImage(src, x * sw, y * sh, pw, ph, 0, 0, c.width, c.height);
  return c;
}

// Bars out of focus run into each other. Each row is pushed away from the mean of its neighbourhood, which parts them again.
function scanSharp(c, r, k) {
  const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, im = g.getImageData(0, 0, W, H), p = im.data, row = new Float32Array(W), sum = new Float32Array(W + 1);
  for (let y = 0; y < H; y++) {
    for (let x = 0, i = y * W * 4; x < W; x++, i += 4) { row[x] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; sum[x + 1] = sum[x] + row[x]; }
    for (let x = 0, i = y * W * 4; x < W; x++, i += 4) { const a = Math.max(0, x - r), b = Math.min(W, x + r + 1), v = row[x] + k * (row[x] - (sum[b] - sum[a]) / (b - a)); p[i] = p[i + 1] = p[i + 2] = v; }
  }
  g.putImageData(im, 0, 0); return c;
}

/* ---------- live camera ---------- */
let scanCam = null; // { stream, on, torch }
function scanStop() { const s = scanCam; scanCam = null; if (s) { s.on = false; s.stream?.getTracks().forEach(t => t.stop()); } }
async function openScan() {
  scanStop(); slot = newSlot(foodDay);
  openSheet(`<div class="sheet-h"><h3>Quét mã vạch</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="scan-box"><video id="scanVid" playsinline muted autoplay></video><i class="scan-fr"></i><button id="scanTorch" class="scan-t" data-act="scanTorch" aria-pressed="false" hidden>${ic('bulb')} Đèn</button></div>
    <div class="muted small" id="scanMsg" role="status" style="text-align:center;margin:8px 0">Để mã vạch nằm trong khung, cách máy khoảng 20 cm</div>
    <div class="row gap"><input id="scanCode" class="grow" inputmode="numeric" autocomplete="off" aria-label="Số dưới mã vạch" placeholder="Hoặc gõ số dưới mã vạch"><button class="btn" data-act="scanType">Tìm</button></div>
    ${scanBtns}`, () => { scanStop(); slot = null; });
  const me = scanCam = { on: true };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
    // Without a size the phone may hand over 640×480, too coarse for the thin bars of a small pack.
    const [st] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }), loadZXing()]);
    const v = $('#scanVid'); if (!me.on || !v) { st.getTracks().forEach(t => t.stop()); return; }
    me.stream = st; v.srcObject = st; await v.play().catch(() => {});
    const tr = st.getVideoTracks()[0], cap = tr.getCapabilities?.() || {}, set = o => tr.applyConstraints({ advanced: [o] }).catch(() => {});
    if (cap.focusMode?.includes?.('continuous')) await set({ focusMode: 'continuous' });
    if (cap.zoom?.max >= 2) await set({ zoom: Math.max(cap.zoom.min || 1, 2) }); // recent iPhones cannot focus closer than about 20 cm: come nearer with the zoom instead
    if (cap.torch && $('#scanTorch')) $('#scanTorch').hidden = false;
    scanLoop(me, v);
  } catch (e) {
    if (scanCam === me) scanStop(); const m = $('#scanMsg');
    if (m) m.textContent = `Không mở được camera${e.name === 'NotAllowedError' ? ' (chưa cho phép)' : ''}. Dùng nút chụp ảnh hoặc gõ số.`;
  }
}
// Each pass looks at another cut of the picture: the frame, closer in, then turned for bars lying sideways.
const SCAN_CUTS = [[[.08, .25, .84, .5], 1280], [[.25, .35, .5, .3], 1000], [[.04, .1, .92, .8], 900], [[.2, .1, .6, .8], 900, true]];
// A blurred code can come out as another number that still passes its own check, so a code is taken
// only once it is two readings ahead of every other.
const SCAN_SHARP = [null, [4, 3], [7, 6]];
function scanVote(seen, code) { const k = (seen.get(code) || 0) + 1; seen.set(code, k); return [...seen].every(([c, x]) => c === code ? k > 1 : k - x > 1); }
async function scanLoop(me, v) {
  const seen = new Map(); let n = 0, t0 = Date.now(), told = false;
  while (me.on) {
    if (v.readyState >= 2 && v.videoWidth) {
      // only what the box shows (the video fills it and is cut at the edges)
      const W = v.videoWidth, H = v.videoHeight, box = (v.clientWidth || 4) / (v.clientHeight || 3), fw = Math.min(1, H * box / W), fh = Math.min(1, W / box / H), [r, w, turn] = SCAN_CUTS[n++ % SCAN_CUTS.length];
      const sh = SCAN_SHARP[Math.floor((n - 1) / SCAN_CUTS.length) % SCAN_SHARP.length], cv = scanCut(v, W, H, [(1 - fw) / 2 + r[0] * fw, (1 - fh) / 2 + r[1] * fh, r[2] * fw, r[3] * fh], w, turn), code = await nativeRead(cv) || zxRead(sh ? scanSharp(cv, ...sh) : cv);
      if (!me.on) return;
      if (code && scanVote(seen, code)) { scanStop(); try { navigator.vibrate?.(60); } catch (e) { /* not on iPhone */ } lookupBarcode(code); return; }
    }
    if (!told && Date.now() - t0 > 9000) { told = true; const m = $('#scanMsg'); if (m) m.textContent = 'Chưa đọc được. Lùi máy ra một chút, tránh bóng loáng, hoặc chụp ảnh mã.'; }
    await new Promise(r => setTimeout(r, 60));
  }
}
function scanTorch() {
  const tr = scanCam?.stream?.getVideoTracks()[0]; if (!tr) return; const on = !scanCam.torch;
  tr.applyConstraints({ advanced: [{ torch: on }] }).then(() => { if (scanCam) scanCam.torch = on; $('#scanTorch')?.setAttribute('aria-pressed', on); }).catch(() => toast('Máy này không bật đèn được khi quét'));
}

/* ---------- from a photo ---------- */
const fileImg = file => new Promise((ok, bad) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); bad(new Error('Không đọc được ảnh')); }; i.src = u; });
let scanSeq = 0;
const scanBtns = `<div class="scan-2"><button class="btn" data-act="scanPhoto">${ic('camera')}Chụp</button><button class="btn" data-act="scanPick">${ic('image')}Chọn ảnh</button></div>`;
function scanShow(img) { // the picture being read, in the place of the camera
  if (!slot) slot = newSlot(foodDay);
  openSheet(`<div class="sheet-h"><h3>Quét mã vạch</h3><button class="link" data-act="closeSheet">Đóng</button></div>
    <div class="scan-box scan-pic"><img src="${imgJpeg(img, 1000)}" alt="Ảnh đang đọc"><i class="scan-line"></i></div>
    <div class="muted small" id="scanMsg" role="status" style="text-align:center;margin:8px 0">Đang đọc mã</div>
    <div class="row gap"><input id="scanCode" class="grow" inputmode="numeric" autocomplete="off" aria-label="Số dưới mã vạch" placeholder="Hoặc gõ số dưới mã vạch"><button class="btn" data-act="scanType">Tìm</button></div>${scanBtns}`, () => { scanSeq++; slot = null; });
}
async function readImage(img) { // whole picture at several sizes, then closer in, both ways up, then sharpened
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, seen = new Map();
  for (const sh of SCAN_SHARP) for (const turn of [false, true]) for (const [r, w] of [[[0, 0, 1, 1], 1000], [[0, 0, 1, 1], 1800], [[.15, .15, .7, .7], 1400], [[.3, .3, .4, .4], 1000], [[0, 0, 1, .55], 1400], [[0, .45, 1, .55], 1400]]) {
    const cv = scanCut(img, W, H, r, Math.min(w, Math.max(600, Math.round((turn ? H * r[3] : W * r[2]) * 1.5))), turn), c = await nativeRead(cv) || zxRead(sh ? scanSharp(cv, ...sh) : cv); if (c && scanVote(seen, c)) return c;
    await new Promise(r => setTimeout(r)); // let the screen breathe
  }
  return seen.size === 1 ? [...seen.keys()][0] : ''; // read once and never contradicted
}
const imgJpeg = (img, max) => { const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height; return scanCut(img, W, H, [0, 0, 1, 1], Math.round(W * Math.min(1, max / Math.max(W, H)))).toDataURL('image/jpeg', .85); };
async function scanFromPhoto(file) {
  scanStop(); let img, code; const seq = ++scanSeq;
  try {
    img = await fileImg(file); scanShow(img); await loadZXing(); code = await readImage(img);
    if (!code && hasKey() && navigator.onLine) { // the digits under the bars, checked by their last one
      const r = await askAI({ system: 'Đọc dãy số in ngay dưới mã vạch trong ảnh. Trả về đúng các chữ số, không có dấu cách. Không thấy rõ thì để rỗng, không đoán.', content: [{ image: imgJpeg(img, 1280).split(',')[1] }, { text: 'Dãy số dưới mã vạch là gì?' }], schema: obj({ digits: { type: 'string' } }), maxTokens: 300 }).catch(() => null);
      const d = String(r?.digits || '').replace(/\D/g, ''); if (eanOk(d)) code = eanFull(d);
    }
    if (seq !== scanSeq || !$('.scan-pic')) return; // closed, or another picture was taken in the meantime
    if (!code) throw new Error('none'); lookupBarcode(code);
  } catch (e) { if (seq !== scanSeq) return; const box = $('.scan-pic'); if (!box) { if (!img) toast('Không mở được ảnh này'); return; } box.classList.add('bad'); $('#scanMsg').textContent = 'Không thấy mã. Thử ảnh gần và rõ hơn.'; }
}

/* ---------- the product ---------- */
function offProduct(x) {
  const n = x.nutriments || {}, kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null), brand = Array.isArray(x.brands) ? x.brands[0] || '' : (x.brands || '').split(',')[0];
  const base = (x.product_name_vi || x.product_name || x.product_name_en || '').trim(), by = brand.replace(/^\w\w:/, '').trim(), name = [base, base && fold(base).includes(fold(by)) ? '' : by].filter(Boolean).join(' · ');
  return { name, per: kcal != null ? { kcal, p: n.proteins_100g || 0, c: n.carbohydrates_100g || 0, f: n.fat_100g || 0 } : null,
    serving: +x.serving_quantity || 0, unit: /ml|\bl\b/i.test(x.quantity || '') ? 'ml' : 'g', src: 'off' };
}
const OFF_FIELDS = 'code,product_name,product_name_vi,product_name_en,brands,nutriments,serving_quantity,quantity';
async function offGet(url) { // null = the database has no such thing; throws when it could not be asked
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 12000);
  try { const r = await fetch(url, { signal: ctl.signal }); if (r.status === 404) return null; if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(timer); }
}
async function lookupBarcode(raw) {
  scanStop(); const typed = String(raw || '').replace(/\D/g, ''), code = eanOk(typed) ? eanFull(typed) : typed;
  if (code.length < 6) { toast('Mã vạch phải có ít nhất 6 số'); return; }
  const have = S.barcodes?.[code] || S.barcodes?.[typed]; if (have) { openProduct(S.barcodes[code] ? code : typed, have); return; }
  if (!slot) slot = newSlot(foodDay);
  const keep = slot;
  openSheet(`<div class="sheet-h"><h3>Mã ${esc(code)}</h3><button class="link" data-act="closeSheet">Đóng</button></div><div class="empty">${niuBusy()}Đang tìm sản phẩm…</div>`);
  const wait = $('#sheetPanel').firstElementChild; let p = null, why = 'none';
  try { const d = navigator.onLine ? await offGet(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`) : null; if (!navigator.onLine) why = 'net'; else if (d?.product && d.status !== 0) p = offProduct(d.product); }
  catch (e) { why = 'net'; }
  if (!wait.isConnected || $('#sheet').hidden) return; // closed while waiting
  slot = keep; openProduct(code, p || { name: '', per: null, src: 'manual', why });
}
// Products of this name, for when the barcode is unknown but a sister pack is listed. Only the name is sent.
async function prodFind() {
  prodRead(); const q = prodDraft.name; if (q.length < 3) { toast('Gõ tên sản phẩm trước'); $('#pdName')?.focus(); return; }
  if (!navigator.onLine) { toast('Cần có mạng để tìm'); return; }
  const d0 = prodDraft; d0.found = 'wait'; renderProduct();
  let l = []; try { const d = await offGet(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&fields=${OFF_FIELDS}`); l = (d?.hits || []).map(offProduct).filter(p => p.name && p.per?.kcal > 0).slice(0, 6); } catch (e) { l = null; }
  if (prodDraft !== d0) return; prodRead(); d0.found = l; renderProduct();
}
function prodTake(i) { const d = prodDraft, p = d.found?.[i]; if (!p) return; prodRead(); Object.assign(d, { name: p.name, per: { ...p.per }, serving: p.serving, unit: p.unit, g: p.serving || d.g, manual: false, src: 'off', found: null }); renderProduct(); }
// The nutrition table on the pack, read by the AI and turned into numbers for 100 g or 100 ml.
const LABEL_SCHEMA = obj({ ok: { type: 'boolean' }, name: { type: 'string' }, unit: { type: 'string', enum: ['g', 'ml'] }, serving: { type: 'number' }, kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' } });
async function labelFromPhoto(file) {
  const d0 = prodDraft; if (!d0) return; prodRead(); d0.busy = true; renderProduct();
  try {
    const img = await fileImg(file), r = await askAI({ system: 'Bạn đọc bảng thành phần dinh dưỡng trên bao bì thực phẩm Việt Nam. Chép đúng số in trên bao, không tự ước. Đổi mọi số về 100 g (hoặc 100 ml nếu là đồ uống): bảng ghi theo khẩu phần thì chia theo khối lượng khẩu phần. Chỉ có kJ thì chia 4,184 ra kcal. serving là khối lượng một khẩu phần hoặc một gói nếu có in, không có thì 0. name là tên sản phẩm nếu thấy, không thấy thì để rỗng. Không đọc được bảng thì ok=false và các số bằng 0.',
      content: [{ image: imgJpeg(img, 1400).split(',')[1] }, { text: 'Đọc bảng dinh dưỡng này.' }], schema: LABEL_SCHEMA, maxTokens: 600 });
    if (prodDraft !== d0) return; prodRead(); d0.busy = false;
    if (!r.ok || !(r.kcal >= 0 && r.kcal <= 900) || !(r.kcal + r.protein + r.carbs + r.fat > 0)) { renderProduct(); toast('Không thấy rõ bảng dinh dưỡng. Chụp gần và thẳng hơn.', 4000); return; }
    Object.assign(d0, { name: d0.name || (r.name || '').trim(), unit: r.unit === 'ml' ? 'ml' : 'g', per: { kcal: r.kcal, p: r.protein || 0, c: r.carbs || 0, f: r.fat || 0 }, serving: r.serving > 0 && r.serving <= 2000 ? r.serving : d0.serving, label: true });
    if (d0.serving) d0.g = d0.serving; renderProduct(); toast('Đã đọc xong, so lại với bao bì rồi lưu', 3500);
  } catch (e) { if (prodDraft === d0) { prodRead(); d0.busy = false; renderProduct(); } toast(e.message, 5000); }
}
const scanActs = { scanTorch, prodFind, prodTake: d => prodTake(+d.i), prodLabel: () => { if (!hasKey()) { toast('Cần khóa AI để đọc bao bì. Vào Thêm, Cài đặt để nhập.', 4000); return; } $('#labelFile').click(); } };
