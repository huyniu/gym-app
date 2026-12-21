// Liquid glass: the lens of the tab bar. It shows a slightly larger copy of the words below it, slides with a stretch to the tab
// that is chosen, and can be dragged along the bar. The look itself is in the last block of css/app.css.
// Classic script loaded last: wraps the global render().
(() => {
  const nav = document.getElementById('tabs'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const lens = document.createElement('i'); lens.className = 'lens'; lens.setAttribute('aria-hidden', 'true'); lens.innerHTML = '<i class="lens-m"><i class="lens-t"></i></i>';
  const words = lens.querySelector('.lens-t');
  let at = null, words0 = '', drag = null, eat = 0;
  const vert = () => getComputedStyle(nav).flexDirection === 'column';
  function move(x, y, w, h, slide) {
    lens.classList.toggle('sl', !!slide);
    lens.style.cssText = `width:${w}px;height:${h}px;--x:${x}px;--y:${y}px`;
  }
  function place(slide = true) {
    const on = nav.querySelector('.on'), bs = [...nav.querySelectorAll('button')]; if (!on) { lens.remove(); at = null; return; }
    const html = bs.map(b => `<i style="left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px">${b.textContent}</i>`).join('');
    if (html !== words0) words.innerHTML = words0 = html;
    if (lens.parentNode !== nav) { nav.append(lens); if (at) { move(...at); void lens.offsetWidth; } } // the bar was drawn again: carry on from where the lens was
    const to = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight], far = at && Math.abs(to[0] - at[0]) + Math.abs(to[1] - at[1]);
    slide = slide && !!at && !still.matches; move(...to, slide); at = to;
    if (slide && far > 4) { const v = vert(), k = Math.min(.34, .12 + far / 1200); lens.animate([{ scale: '1 1' }, { scale: v ? `${1 - k * .4} ${1 + k}` : `${1 + k} ${1 - k * .4}`, offset: .35 }, { scale: v ? '1.04 .96' : '.96 1.05', offset: .72 }, { scale: '1 1' }], { duration: 520, easing: 'ease-out' }); }
  }
  const base = render;
  render = function () { base.apply(this, arguments); place(); };
  addEventListener('resize', () => place(false)); document.fonts?.ready.then(() => place(false)); place(false);

  // drag the lens to another tab
  const near = p => [...nav.querySelectorAll('button')].reduce((a, b) => { const r = b.getBoundingClientRect(), d = Math.abs((vert() ? r.y + r.height / 2 : r.x + r.width / 2) - p); return !a || d < a[1] ? [b, d] : a; }, null)?.[0];
  nav.addEventListener('pointerdown', e => { if (!e.isPrimary || !at) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false }; });
  nav.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const v = vert(), p = v ? e.clientY : e.clientX;
    if (!drag.on) { if (Math.abs(p - (v ? drag.y : drag.x)) < 7) return; drag.on = true; lens.classList.add('held'); try { nav.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ } }
    const r = nav.getBoundingClientRect(), bs = nav.querySelectorAll('button'), a = bs[0], z = bs[bs.length - 1], hold = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
    at = v ? [at[0], hold(p - r.y - at[3] / 2, a.offsetTop, z.offsetTop), at[2], at[3]] : [hold(p - r.x - at[2] / 2, a.offsetLeft, z.offsetLeft), at[1], at[2], at[3]]; move(...at);
    const n = near(p); if (n !== drag.n) { if (drag.n) buzz(4); drag.n = n; }
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; lens.classList.remove('held'); if (!d.on) return;
    eat = performance.now(); if (e.type === 'pointerup' && d.n && !d.n.classList.contains('on')) { const n = d.n; eat = 0; n.click(); eat = performance.now(); } else place();
  };
  nav.addEventListener('pointerup', up); nav.addEventListener('pointercancel', up);
  nav.addEventListener('click', e => { if (eat && performance.now() - eat < 80) { e.stopPropagation(); e.preventDefault(); } eat = 0; }, true);

  // light follows the finger on the big buttons
  document.addEventListener('pointerdown', e => { const b = e.target.closest?.('.cta,.btn,.stp'); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty('--gx', e.clientX - r.x + 'px'); b.style.setProperty('--gy', e.clientY - r.y + 'px'); b.classList.add('lit'); }, { passive: true });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => document.querySelectorAll('.lit').forEach(b => b.classList.remove('lit')), { passive: true });
})();
