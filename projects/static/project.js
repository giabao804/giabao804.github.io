// Shared script for every project page in /projects.
// Toggles the Bulma navbar menu on small screens.
document.addEventListener('DOMContentLoaded', () => {
  const burger = document.querySelector('.navbar-burger');
  const menu = document.querySelector('.navbar-menu');
  if (!burger || !menu) return;

  burger.addEventListener('click', () => {
    const isOpen = burger.classList.toggle('is-active');
    menu.classList.toggle('is-active', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
  });
});

// Keep paragraphs from ending on a nearly empty line (e.g. one stray word).
// Like a typesetter fixing a widow, in order: nudge word-spacing by a hair
// (tighter pulls the stray words up so the paragraph ends flush; looser pushes
// more words down), then let the browser rebalance (text-wrap pretty, or balance
// for ragged text), then narrow the paragraph slightly. Justified paragraphs are
// never narrowed, so their right edges stay aligned.
// Wording is untouched; re-runs on resize because breaks depend on the width.
(() => {
  const MIN_FILL = 0.35;                     // last line must span ≥35% of the column
  const TIGHTEN = [-0.02, -0.04];            // em; Google Sans spaces are narrow, keep this subtle
  const LOOSEN = [0.03, 0.06, 0.08];
  const NARROW = [0.97, 0.94];               // fraction of the column width; more shows as a gap

  function lineStats(el) {
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim() || node.parentElement.closest('.katex-mathml')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 0.5) rects.push(r);
    }
    el.querySelectorAll('.katex-html').forEach((k) => rects.push(k.getBoundingClientRect()));
    rects.sort((a, b) => a.top - b.top);
    const lines = [];
    for (const r of rects) {
      const mid = (r.top + r.bottom) / 2;
      let line = lines.find((l) => mid > l.top && mid < l.bottom);
      if (!line) lines.push((line = { top: r.top, bottom: r.bottom, left: r.left, right: r.right }));
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
    }
    const last = lines[lines.length - 1];
    return { count: lines.length, lastLen: last ? last.right - last.left : 0 };
  }

  function contentWidth(el) {
    const cs = getComputedStyle(el);
    return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  }

  function fix(el) {
    el.style.wordSpacing = '';
    el.style.maxWidth = '';
    el.style.textWrap = '';
    const width = contentWidth(el);
    const base = lineStats(el);
    const ok = (st) => st.count === base.count && st.lastLen >= MIN_FILL * width;
    if (base.count < 2 || base.lastLen >= MIN_FILL * width) return;

    for (const s of TIGHTEN) {
      el.style.wordSpacing = s + 'em';
      if (lineStats(el).count < base.count) return;      // stray words pulled up: ends flush
    }
    for (const s of LOOSEN) {
      el.style.wordSpacing = s + 'em';
      if (ok(lineStats(el))) return;
    }
    el.style.wordSpacing = '';
    el.style.textWrap = 'pretty';                        // let the browser rebalance the last lines
    if (ok(lineStats(el))) return;
    el.style.textWrap = '';
    // Narrowing is only invisible where the right edge is ragged anyway; a narrowed
    // justified paragraph would stop short of its neighbours' right edge.
    const justified = getComputedStyle(el).textAlign === 'justify';
    if (justified) return;
    if (!justified && base.count <= 2) {               // balancing longer text reads as a narrow column
      el.style.textWrap = 'balance';                     // ragged text: even line lengths
      if (ok(lineStats(el))) return;
      el.style.textWrap = '';
    }
    for (const f of NARROW) {
      el.style.maxWidth = Math.floor(width * f) + 'px';
      if (ok(lineStats(el))) return;
    }
    el.style.maxWidth = '';                              // nothing small enough helped
  }

  const run = () => document.querySelectorAll('section p, .teaser p').forEach(fix);
  let frame;
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(run); };
  window.addEventListener('load', () => document.fonts.ready.then(run));
  window.addEventListener('resize', schedule);
})();
