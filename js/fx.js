// Effects: the body lights up and breathes, set completion, number wheels, page direction, photo to sheet, small touch feedback.
// Classic script loaded last; everything here is decoration and the app works the same without it.
// Only transform and opacity run for long, and nothing loops during a workout (the phone stays cool).
(() => {
  if (WOW_OFF || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const OUT = 'cubic-bezier(.2,.8,.2,1)', SPRING = 'cubic-bezier(.2,1.7,.35,1)', main = $('#main');
  let tapX = innerWidth / 2, tapY = innerHeight * .8, tapImg = null;
  document.addEventListener('pointerdown', e => { tapX = e.clientX; tapY = e.clientY; }, true);

  /* ---------- the 3D body ---------- */
  // Two extra pictures cut from the body: its lit muscles brighter, and the same muscles switched off.
  const cut = new Map();
  function layers(key, img) {
    if (cut.has(key)) return cut.get(key);
    const W = 390, H = Math.round(W * img.naturalHeight / img.naturalWidth), make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const on = make(), off = make(), g = on.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
    const a = g.getImageData(0, 0, W, H), b = new ImageData(W, H), p = a.data, q = b.data;
    for (let i = 0; i < p.length; i += 4) {
      const k = Math.max(0, Math.min(1, (p[i + 2] - p[i] - 75) / 55)) * p[i + 3] / 255, l = (p[i] + p[i + 1] + p[i + 2]) / 3;
      q[i] = l * .42; q[i + 1] = l * .46; q[i + 2] = l * .54; q[i + 3] = Math.min(1, k * 2) * 255;
      p[i] = p[i] * .7 + 78; p[i + 1] = p[i + 1] * .7 + 78; p[i + 2] = 255; p[i + 3] = k * 255;
    }
    g.putImageData(a, 0, 0); off.getContext('2d').putImageData(b, 0, 0);
    if (cut.size > 11) cut.delete(cut.keys().next().value);
    const r = { on, off }; cut.set(key, r); return r;
  }
  const copy = (c, cls) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.className = 'hx ' + cls; n.getContext('2d').drawImage(c, 0, 0); return n; };
  const lit = {}; // what was last lit up on home and on the workout screen
  async function dress(el) {
    const img = el.querySelector('img'), place = el.closest('.hm') ? 'hm' : el.closest('.abot') ? 'rest' : 'sg', key = el.dataset.hero; if (!img || el._fx === img) return;
    el._fx = img;
    try { if (!img.complete || !img.naturalWidth) await img.decode(); } catch (e) { return; }
    if (!img.isConnected) return;
    const L = layers(key, img), glow = copy(L.on, 'on'); img.after(glow);
    const fresh = place !== 'rest' && lit[place] !== key; if (place !== 'rest') lit[place] = key;
    const breathe = () => { if (place === 'hm') { glow.style.animationDelay = -(performance.now() % 3600) + 'ms'; glow.classList.add('hx-live'); } };
    if (!fresh) return breathe();
    // a line of light runs down the body and switches the muscles on as it passes
    const D = place === 'hm' ? 1250 : 620, wait = place === 'hm' ? 260 : 40, o = { duration: D, delay: wait, easing: 'cubic-bezier(.45,.1,.4,1)', fill: 'both' };
    const off = copy(L.off, 'off'), scan = document.createElement('i'); scan.className = 'hx scan'; scan.innerHTML = '<u></u>';
    scan.style.webkitMaskImage = scan.style.maskImage = `url(${img.src})`; glow.after(off, scan);
    scan.firstChild.animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], o);
    off.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], o).onfinish = () => {
      off.remove(); scan.remove(); glow.animate([{ opacity: 0 }, { opacity: .85 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' }).onfinish = breathe;
    };
  }
  const dressAll = () => document.querySelectorAll('.hm>.hero,.sg>.hero,.abot.full>.hero').forEach(dress);
  window.fxHero = dressAll; // js/hero.js calls it whenever pictures were put in
  let raf = 0;
  function sink() { // scrolling down: the body moves back into the page
    const h = tab === 'workout' && !S.active && document.querySelector('.hm>.hero'); if (!h || innerWidth > innerHeight) return;
    const y = Math.max(0, Math.min(500, scrollY)); if (!y && !h.style.translate) return;
    h.style.translate = `0 ${(y * .38).toFixed(1)}px`; h.style.scale = (1 - y / 4200).toFixed(4); h.style.opacity = Math.max(.25, 1 - y / 620).toFixed(3);
  }
  addEventListener('scroll', () => { raf = raf || requestAnimationFrame(() => { raf = 0; sink(); }); }, { passive: true });

  /* ---------- during a workout ---------- */
  function ring(x, y) {
    for (let k = 0; k < 2; k++) { const r = document.createElement('i'); r.className = 'fx-ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.append(r);
      r.animate([{ transform: 'translate(-50%,-50%) scale(.1)', opacity: k ? .5 : .9 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 700 + k * 160, delay: k * 90, easing: OUT, fill: 'both' }).onfinish = () => r.remove(); }
  }
  const draw = path => path?.animate([{ strokeDasharray: '30', strokeDashoffset: 30 }, { strokeDasharray: '30', strokeDashoffset: 0 }], { duration: 340, delay: 60, easing: 'ease-out', fill: 'backwards' });
  const toggle = A.toggleSet;
  A.toggleSet = function (d, b, e) {
    const s = S.active?.exercises[+d.i]?.sets[+d.j], was = s?.done, r = toggle.apply(this, arguments);
    if (s && s.done && !was) {
      ring(tapX, tapY);
      const h = document.querySelector('.abot.full>.hero') || document.querySelector('.sg>.hero');
      h?.animate([{ filter: 'brightness(1)', scale: 1 }, { filter: 'brightness(1.55)', scale: 1.035, offset: .22 }, { filter: 'brightness(1)', scale: 1 }], { duration: 760, easing: OUT });
      h?.querySelector('.hx.on')?.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
      const t = document.querySelector(`[data-act="toggleSet"][data-i="${+d.i}"][data-j="${+d.j}"]`);
      t?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1)' }], { duration: 420, easing: SPRING }); draw(t?.querySelector('path'));
    }
    return r;
  };
  window.fxBeat = () => { $('.br')?.remove(); niuMood($('.n-rest'), 'go', 'up', 5e3); const n = $('#abRest'); n?.animate([{ transform: 'scale(1.16)', color: '#7fb0ff' }, { transform: 'scale(1)', color: getComputedStyle(n).color }], { duration: 620, easing: OUT });
    document.querySelector('.abot.full>.hero .hx.on')?.animate([{ opacity: .8 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }); };
  // number wheels: every digit that changed rolls to its new value
  function wheel(inp, from, to) {
    const lb = inp.parentElement, cs = getComputedStyle(inp), up = num(to) > num(from), n = Math.max(from.length, to.length), a = from.padStart(n), b = to.padStart(n), o = document.createElement('div');
    lb.style.position = 'relative'; o.className = 'odo'; o.setAttribute('aria-hidden', 'true');
    Object.assign(o.style, { left: inp.offsetLeft + 'px', top: inp.offsetTop + 'px', width: inp.offsetWidth + 'px', height: inp.offsetHeight + 'px', fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, lineHeight: inp.offsetHeight + 'px' });
    o.innerHTML = [...b].map((c, i) => c === a[i] ? `<span>${c}</span>` : `<span class="ro">${c === ' ' ? '' : c}<i>${a[i] === ' ' ? '' : a[i]}</i></span>`).join('');
    lb.append(o); inp.style.color = 'transparent'; const H = inp.offsetHeight * .62 * (up ? 1 : -1), D = 300;
    o.querySelectorAll('.ro').forEach((s, i) => { const t = { duration: D, delay: i * 25, easing: OUT, fill: 'both' };
      s.animate([{ transform: `translateY(${H}px)` }, { transform: 'none' }], t); s.animate([{ color: 'transparent' }, { color: '#f4f5f7' }], t);
      s.firstElementChild?.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-2 * H}px)`, opacity: 0 }], t); });
    setTimeout(() => { o.remove(); inp.style.color = ''; }, D + n * 25 + 40);
  }

  /* ---------- every page ---------- */
  const seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target); e.target.animate([{ opacity: 0, transform: 'translateY(26px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: OUT }); }), { rootMargin: '0px 0px -24px' });
  const numOf = t => { const m = /^-?[\d.]+(,\d+)?/.exec(t || ''); return m ? parseFloat(m[0].replace(/\./g, '').replace(',', '.')) : null; };
  function count(el, from, D = 700) {
    const n = el.firstChild, to = numOf(n?.textContent), end = n?.textContent; if (to == null || from == null || from === to) return;
    const t0 = performance.now(), step = now => { if (!n.isConnected) return; const k = Math.min(1, (now - t0) / D); n.textContent = k < 1 ? fmtNum(Math.round(from + (to - from) * (1 - (1 - k) ** 3))) : end; if (k < 1) requestAnimationFrame(step); };
    step(t0);
  }
  const NUMS = '.eatn>b,.eatn-m b', viewNow = () => tab + (S.active ? 1 : 0);
  let view = viewNow();
  const base = render;
  render = function () {
    const same = viewNow() === view; view = viewNow();
    const wheels = {}, bars = {}, rows = new Set(), nums = same ? [...main.querySelectorAll(NUMS)].map(e => numOf(e.textContent)) : [];
    if (same) { main.querySelectorAll('.sg-n').forEach(n => { wheels[n.dataset.i + n.dataset.f + n.dataset.j] = n.value; }); main.querySelectorAll('.eatn-b i').forEach(i => { bars[i.className] = i.style.width; }); main.querySelectorAll('.fitem[data-id]').forEach(r => rows.add(r.dataset.id)); }
    const day = foodDay, gap = same && tab === 'nutrition' && S.profile ? rows.size : -1, oks = same ? main.querySelectorAll('.sg-s .ok').length : 99, tabOn = $('#tabs .on'), from = tabOn && [tabOn.dataset.tab, tabOn.offsetLeft + tabOn.offsetWidth / 2, tabOn.offsetTop];
    if (gap >= 0) { // a dish was just logged: Niu eats, and celebrates the moment the protein goal is reached
      const d = dayTotals(day), tp = targets(S.profile).protein, n = (S.food[day] || []).length;
      if (day === lastDay && n > lastN) { niuAte = Date.now(); if (lastP < tp && d.p >= tp) { niuWon = Date.now(); confetti(document.body, 90); } }
    }
    if (S.profile) { lastN = (S.food[day] || []).length; lastP = dayTotals(day).p; }
    base.apply(this, arguments); sink();
    main.querySelectorAll('.sg-n').forEach(n => { const o = wheels[n.dataset.i + n.dataset.f + n.dataset.j]; if (o != null && o !== n.value && o !== '' && n.value !== '') wheel(n, o, n.value); });
    main.querySelectorAll('.eatn-b i').forEach((i, k) => { const o = same ? bars[i.className] || '0%' : '0%'; if (o !== i.style.width) i.animate([{ width: o }, { width: i.style.width }], { duration: same ? 650 : 800, delay: same ? 0 : 120 + k * 90, easing: OUT, fill: 'backwards' }); });
    main.querySelectorAll(NUMS).forEach((e, k) => count(e, same ? nums[k] : 0));
    if (same && rows.size && day === lastDay) main.querySelectorAll('.fitem[data-id]').forEach(r => { if (!rows.has(r.dataset.id)) r.animate([{ opacity: 0, transform: 'translateX(-22px)', backgroundColor: 'rgba(61,130,255,.28)' }, { opacity: 1, transform: 'none', backgroundColor: 'rgba(61,130,255,.2)', offset: .45 }, { backgroundColor: 'rgba(61,130,255,0)' }], { duration: 1100, easing: OUT }); });
    lastDay = day;
    seen.disconnect(); if (!same) for (const e of main.children) if (e.getBoundingClientRect().top > innerHeight) seen.observe(e);
    const ok = main.querySelectorAll('.sg-s .ok'); if (ok.length === oks + 1) { ok[oks].style.transformOrigin = '0 50%'; ok[oks].animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 480, easing: OUT }); }
    // the blue dot of the tab bar slides to the new tab
    const on = $('#tabs .on'); if (from && on && on.dataset.tab !== from[0]) {
      const x = on.offsetLeft + on.offsetWidth / 2, y = on.offsetTop, dot = document.createElement('i'), dx = from[1] - x, dy = from[2] - y, st = 1 + Math.min(7, Math.abs(dx || dy) / 22);
      dot.className = 'tab-dot'; dot.style.left = x + 'px'; dot.style.top = y + parseFloat(getComputedStyle(on, '::before').top) + 'px'; on.classList.add('mv'); $('#tabs').append(dot);
      dot.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2}px) scale(${dx ? st : 1},${dx ? 1 : st})`, offset: .45 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)' }).onfinish = () => { dot.remove(); on.classList.remove('mv'); };
    }
  };
  let lastDay = foodDay, lastN = 0, lastP = 0;

  // a small dish photo grows into the large one of its sheet
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-act]'), i = b?.querySelector('img.fthumb'); tapImg = i ? { src: i.src, r: i.getBoundingClientRect(), t: performance.now() } : null; }, true);
  const open = openSheet;
  openSheet = function () {
    open.apply(this, arguments);
    const img = $('#sheetPanel .dish-big img'), s = tapImg; tapImg = null; if (!img || !s || performance.now() - s.t > 600 || img.src !== s.src) return;
    const p = $('#sheetPanel'); p.style.animation = 'none'; const r = img.getBoundingClientRect(); p.style.animation = '';
    const c = img.cloneNode(); c.className = 'fx-fly'; Object.assign(c.style, { left: r.x + 'px', top: r.y + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.append(c); img.style.opacity = 0;
    const k = s.r.width / r.width, hh = s.r.height / k, cutY = Math.max(0, (r.height - hh) / 2);
    c.animate([{ transform: `translate(${s.r.x - r.x}px,${s.r.y - r.y - cutY * k}px) scale(${k})`, clipPath: `inset(${cutY}px 0 ${cutY}px 0 round ${16 / k}px)` }, { transform: 'none', clipPath: 'inset(0 0 0 0 round 22px)' }], { duration: 460, easing: OUT }).onfinish = () => { img.style.opacity = ''; c.remove(); };
  };

  // messages: a tick that draws itself, numbers that jump
  const say = toast;
  toast = function (msg) {
    say.apply(this, arguments); const t = $('#toast'), n = t.firstChild; if (!n || n.nodeType !== 3) return;
    const box = document.createElement('span'); box.innerHTML = esc(n.textContent).replace(/\d+(?:[.,]\d+)*(?![^&]*;)/g, '<b class="tn">$&</b>'); n.replaceWith(box);
    box.querySelectorAll('.tn').forEach((b, i) => b.animate([{ transform: 'translateY(9px) scale(.5)' }, { transform: 'none' }], { duration: 460, delay: 120 + i * 70, easing: SPRING, fill: 'backwards' }));
    if (/^Đã /.test(msg)) { box.insertAdjacentHTML('afterbegin', ic('check')); draw(box.querySelector('path')); }
  };
})();
