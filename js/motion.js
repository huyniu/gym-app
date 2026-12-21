// Motion: screen enter animation, rings and numbers that count up, iOS-style collapsing title, finger-scrub on charts.
// Classic script loaded last: wraps the global render() from views.js.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.getElementById('main');
  let lastView = null, enterT = 0, lastTab = tab;
  // where a page sits from left to right: the tabs in order, then the pages opened from them
  const rank = t => { const i = TABS.findIndex(([k]) => k === t); return i >= 0 ? i : t === 'edit' ? 6 : t === 'vault' ? 5 : 4; };
  const parseNum = t => { const m = /^-?[\d.]+(,\d+)?/.exec(t); return m ? { v: parseFloat(m[0].replace(/\./g, '').replace(',', '.')), dec: m[1] ? m[1].length - 1 : 0, rest: t.slice(m[0].length) } : null; };
  function countUp(root) {
    const els = root.querySelectorAll('.rings-list b, .stat b, .eat b, .nring-k b, .rc-big');
    const t0 = performance.now(), D = 750, items = [];
    els.forEach(el => { const n = el.firstChild; if (!n || n.nodeType !== 3) return; const p = parseNum(n.textContent); if (!p || !p.v) return; items.push([n, p]); });
    if (!items.length) return;
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      for (const [n, p] of items) { if (!n.isConnected) continue; const v = p.v * e; n.textContent = (p.dec ? v.toLocaleString('vi-VN', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) : Math.round(v).toLocaleString('vi-VN')) + p.rest; }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const base = render;
  render = function () {
    const view = tab + (tab === 'workout' && S.active ? ':active' : '');
    const entered = view !== lastView; lastView = view;
    base.apply(this, arguments);
    const d = rank(tab) - rank(lastTab); lastTab = tab;
    if (!entered || still.matches) return;
    main.classList.toggle('go-r', d > 0); main.classList.toggle('go-l', d < 0);
    main.classList.remove('enter'); document.body.classList.remove('entering'); void main.offsetWidth; main.classList.add('enter'); document.body.classList.add('entering');
    clearTimeout(enterT); enterT = setTimeout(() => { main.classList.remove('enter'); document.body.classList.remove('entering'); }, 1300); // later re-renders must not replay it
    countUp(main);
  };
  // Large title shrinks once the page scrolls, like iOS
  let compact = false;
  addEventListener('scroll', () => { const c = scrollY > 28; if (c !== compact) { compact = c; document.body.classList.toggle('scrolled', c); } }, { passive: true });

  // Finger scrub on line charts: a guide line and a bubble follow the finger to the nearest point
  function scrub(e) {
    const svg = e.target.closest?.('svg.chart'); if (!svg || !svg.dataset.pts) return;
    const pts = JSON.parse(svg.dataset.pts), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const x = (e.clientX - r.left) / r.width * vb.width;
    let best = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x)) best = i; });
    const [px, py] = pts[best], g = svg.querySelector('.ch-scrub');
    g.removeAttribute('display');
    g.querySelector('line').setAttribute('x1', px); g.querySelector('line').setAttribute('x2', px);
    g.querySelector('circle').setAttribute('cx', px); g.querySelector('circle').setAttribute('cy', py);
    svg.closest('.lab').querySelector('.lab-h').innerHTML = labHead(pts[best]);
    if (best !== svg._last && navigator.vibrate && e.pointerType === 'touch') { try { navigator.vibrate(4); } catch (er) {} }
    svg._last = best;
  }
  document.addEventListener('pointerdown', e => { const svg = e.target.closest?.('svg.chart'); if (svg?.dataset.pts) { try { svg.setPointerCapture(e.pointerId); } catch (er) { /* pointer already gone */ } scrub(e); } });
  document.addEventListener('pointermove', e => { const svg = e.target.closest?.('svg.chart'); if (svg?.dataset.pts && (e.pointerType === 'mouse' || svg.hasPointerCapture?.(e.pointerId))) scrub(e); });
  // the finger is gone: back to the latest value
  const rest = e => { const svg = e.target.closest?.('svg.chart'); if (!svg?.dataset.pts || (e.type === 'pointerout' && (e.pointerType !== 'mouse' || svg.contains(e.relatedTarget)))) return; if (e.type === 'pointerup' && e.pointerType === 'mouse') return;
    svg.querySelector('.ch-scrub').setAttribute('display', 'none'); svg._last = null; svg.closest('.lab').querySelector('.lab-h').innerHTML = labHead(JSON.parse(svg.dataset.pts)[+svg.dataset.home]); };
  for (const t of ['pointerup', 'pointercancel', 'pointerout']) document.addEventListener(t, rest);

  // Pull a sheet down to close it; swipe from the left edge to go back
  const panel = document.getElementById('sheetPanel'), keep = 'canvas,svg,input,select,textarea,.slider-box,[data-nodrag]';
  let y0 = null, x0 = 0, dy = 0, on = false;
  panel.addEventListener('touchstart', e => { y0 = e.touches.length === 1 && panel.scrollTop <= 0 && !e.target.closest(keep) ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; on = false; }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (y0 == null) return; dy = e.touches[0].clientY - y0;
    if (!on) { if (dy < -4 || Math.abs(e.touches[0].clientX - x0) > Math.abs(dy)) { y0 = null; return; } if (dy < 8) return; on = true; panel.style.animation = 'none'; panel.style.transition = 'none'; }
    if (e.cancelable) e.preventDefault(); panel.style.transform = `translateY(${Math.max(0, dy)}px)`;
  }, { passive: false });
  const drop = () => { if (!on) return; on = false; y0 = null; const shut = dy > 110;
    panel.style.transition = 'transform .2s ease'; panel.style.transform = shut ? 'translateY(100%)' : '';
    setTimeout(() => { if (shut) closeSheet(); panel.style.transition = panel.style.transform = panel.style.animation = ''; }, 200); };
  panel.addEventListener('touchend', drop); panel.addEventListener('touchcancel', () => { dy = 0; drop(); });
  let edge = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; edge = e.touches.length === 1 && t.clientX < 26 && document.getElementById('sheet').hidden ? [t.clientX, t.clientY] : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (!edge) return; const t = e.changedTouches[0], b = document.querySelector('#hdr .back'); if (b && t.clientX - edge[0] > 70 && Math.abs(t.clientY - edge[1]) < 60) b.click(); edge = null; }, { passive: true });
})();
