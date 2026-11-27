// project-fx.js -- animations and interactive figures for project pages.
//
// Every component is declared in HTML and reads its data from a child
// <script type="application/json"> block:
//
//   <div class="fx-bars">      animated bar chart with metric selectors
//   <div class="fx-compare">   before/after slider (drag, touch, keyboard)
//   <div class="fx-player">    synchronized frame sequences with a timeline
//   <div class="fx-gallery">   tabbed crossfading image gallery
//   <div class="fx-retrieval"> query -> ranked results explorer
//   <div class="fx-videos">    tabbed robot-video gallery with speed control
//
// Plus: scroll-reveal for section content, [data-countup] numbers, and a
// navbar scroll-spy. Motion is disabled under prefers-reduced-motion.
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  document.documentElement.classList.add('fx-ready');
  if (reduceMotion) document.documentElement.classList.add('fx-reduced');

  // ------------------------------------------------------------ helpers
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([key, value]) => {
      if (value === undefined || value === null || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    });
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child) node.append(child);
    });
    return node;
  };

  const readData = (root) => {
    const script = root.querySelector('script[type="application/json"]');
    return script ? JSON.parse(script.textContent) : {};
  };

  // Calls onChange(true/false) as the element enters/leaves the viewport.
  const watch = (node, onChange, threshold = 0.3) => {
    if (!hasIO) { onChange(true); return; }
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => onChange(entry.isIntersecting));
    }, { threshold }).observe(node);
  };

  const onceVisible = (node, callback, threshold = 0.25) => {
    if (!hasIO) { callback(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); callback(); }
    }, { threshold });
    io.observe(node);
  };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  // Tweens a number in node.textContent. A newer call on the same node cancels
  // the older one, and progress is clamped so the value never overshoots.
  const animateNumber = (node, from, to, decimals, duration = 1100, suffix = '') => {
    const token = (node.__fxToken = (node.__fxToken || 0) + 1);
    const final = to.toFixed(decimals) + suffix;
    if (reduceMotion) { node.textContent = final; return; }
    const start = performance.now();
    const step = () => {
      if (node.__fxToken !== token) return;
      const t = Math.min(1, Math.max(0, (performance.now() - start) / duration));
      node.textContent = t >= 1 ? final : (from + (to - from) * easeOutCubic(t)).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // Cycles through `count` states while visible; stops for good once the
  // reader takes control (calls .stop()).
  const makeCycler = (count, interval, onStep, holdLast = 1) => {
    let index = 0; let timer = null; let stopped = reduceMotion; let visible = false;
    const schedule = () => {
      clearTimeout(timer);
      if (stopped || !visible) return;
      const wait = index === count - 1 ? interval * holdLast : interval;
      timer = setTimeout(() => { index = (index + 1) % count; onStep(index); schedule(); }, wait);
    };
    return {
      setVisible(v) { visible = v; if (v) schedule(); else clearTimeout(timer); },
      stop() { stopped = true; clearTimeout(timer); },
      play() { stopped = false; schedule(); },
      sync(i) { index = i; },
      get playing() { return !stopped; },
    };
  };

  const buttonGroup = (labels, onSelect, { small = true, ariaLabel } = {}) => {
    const group = el('div', { class: 'buttons has-addons fx-toggle', role: 'group', 'aria-label': ariaLabel });
    const buttons = labels.map((label, i) => el('button', {
      type: 'button',
      class: `button is-rounded${small ? ' is-small' : ''}`,
      'aria-pressed': 'false',
      text: label,
      onclick: () => onSelect(i, true),
    }));
    group.append(...buttons);
    return {
      node: group,
      set(index) {
        buttons.forEach((b, i) => {
          b.classList.toggle('is-active', i === index);
          b.setAttribute('aria-pressed', String(i === index));
        });
      },
    };
  };

  // ------------------------------------------------------------ scroll reveal
  const initReveal = () => {
    const targets = $$('.hero .publication-title, .hero .publication-authors, .hero .publication-venue, .hero .publication-links, .teaser, .section .container > *');
    targets.forEach((node) => node.classList.add('fx-reveal'));
    if (reduceMotion || !hasIO) { targets.forEach((n) => n.classList.add('is-visible')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        entry.target.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((node) => io.observe(node));
  };

  // ------------------------------------------------------------ count-up numbers
  const initCountUps = () => {
    $$('[data-countup]').forEach((node) => {
      const target = parseFloat(node.dataset.countup);
      const decimals = (node.dataset.countup.split('.')[1] || '').length;
      const suffix = node.dataset.suffix || '';
      const from = parseFloat(node.dataset.from || '0');
      if (reduceMotion) return;
      node.textContent = from.toFixed(decimals) + suffix;
      onceVisible(node, () => animateNumber(node, from, target, decimals, 1500, suffix), 0.6);
    });
  };

  // ------------------------------------------------------------ navbar scroll-spy
  const initScrollSpy = () => {
    const links = $$('.navbar-menu a.navbar-item[href^="#"]');
    const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    if (!hasIO || !sections.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));
  };

  // ------------------------------------------------------------ bar charts
  // data: { selectors: [{label, options: [...]}], series: [{label, group?, ours?, values: {"i|j": v}}],
  //         max: {"i|j": number} | number, decimals: {"i|j": n} | n, suffix?, autoplay?, interval? }
  const initBars = (root) => {
    const data = readData(root);
    const selectors = data.selectors || [];
    const state = selectors.map(() => 0);
    const key = () => state.join('|') || '0';
    const pick = (spec, fallback) => (typeof spec === 'object' && spec !== null ? (spec[key()] ?? spec[state[0]] ?? fallback) : (spec ?? fallback));

    const toolbar = el('div', { class: 'fx-toolbar' });
    const groups = selectors.map((sel, s) => {
      const group = buttonGroup(sel.options, (i, user) => {
        state[s] = i; group.set(i); update();
        if (user && s === 0 && cycler) cycler.stop();
      }, { ariaLabel: sel.label });
      toolbar.append(el('div', { class: 'fx-toolbar-item' }, [el('span', { class: 'fx-toolbar-label', text: sel.label }), group.node]));
      group.set(0);
      return group;
    });

    const list = el('div', { class: 'fx-bars-list', role: 'list' });
    let lastGroup = null;
    const rows = data.series.map((series) => {
      if (series.group && series.group !== lastGroup) {
        list.append(el('div', { class: 'fx-bars-group', text: series.group }));
        lastGroup = series.group;
      }
      const fill = el('div', { class: 'fx-bar-fill' });
      const value = el('span', { class: 'fx-bar-value', text: '0' });
      const row = el('div', { class: `fx-bar-row${series.ours ? ' is-ours' : ''}`, role: 'listitem' }, [
        el('span', { class: 'fx-bar-label', text: series.label }),
        el('div', { class: 'fx-bar-track' }, [fill]),
        value,
      ]);
      list.append(row);
      return { series, fill, value, current: 0 };
    });

    if (selectors.length) root.append(toolbar);
    root.append(list);

    let shown = false;
    const update = () => {
      if (!shown) return;
      const k = key();
      const max = pick(data.max, null) ?? Math.max(...rows.map((r) => r.series.values[k] ?? 0)) * 1.1;
      const decimals = pick(data.decimals, 2);
      const suffix = pick(data.suffix, '');
      const best = Math.max(...rows.map((r) => r.series.values[k] ?? -Infinity));
      rows.forEach((row, i) => {
        const v = row.series.values[k];
        const missing = v === undefined || v === null;
        row.fill.style.transitionDelay = reduceMotion ? '0ms' : `${i * 45}ms`;
        row.fill.style.width = missing ? '0%' : `${Math.max(0.5, (v / max) * 100)}%`;
        row.fill.parentElement.parentElement.classList.toggle('is-best', !missing && v === best);
        if (missing) { row.value.textContent = '–'; row.current = 0; return; }
        animateNumber(row.value, row.current, v, decimals, 900, suffix);
        row.current = v;
      });
    };

    const cycler = data.autoplay && selectors.length
      ? makeCycler(selectors[0].options.length, data.interval || 2600, (i) => { state[0] = i; groups[0].set(i); update(); }, 1.4)
      : null;

    let inView = false;
    onceVisible(root, () => { shown = true; update(); if (cycler) cycler.setVisible(inView); }, 0.3);
    if (cycler) watch(root, (v) => { inView = v; cycler.setVisible(v && shown); }, 0.5);
  };

  // ------------------------------------------------------------ compare slider
  // data: { samples: [{label, images: {key: src}}], options: [{key, label}], right: {key, label},
  //         reference?: {key, label}, default?: key, aspect?: "1 / 1",
  //         columns?: CSS grid columns for [slider, reference, aside], e.g. "4fr 3fr 5fr" }
  // A child element with class .fx-compare-aside is placed as the last column.
  const initCompare = (root) => {
    const data = readData(root);
    let sample = 0;
    let optionIndex = Math.max(0, data.options.findIndex((o) => o.key === data.default));
    let pos = 50; let touched = false;

    const leftImg = el('img', { class: 'fx-compare-left', alt: '', draggable: 'false' });
    const rightImg = el('img', { class: 'fx-compare-right', alt: '', draggable: 'false' });
    const leftChip = el('span', { class: 'fx-chip fx-chip-left' });
    const rightChip = el('span', { class: 'fx-chip fx-chip-right is-ours', text: data.right.label });
    const handle = el('div', { class: 'fx-compare-handle', 'aria-hidden': 'true' }, [el('span', { class: 'fx-compare-knob' })]);
    const range = el('input', {
      type: 'range', min: '0', max: '100', value: '50', class: 'fx-compare-range',
      'aria-label': `Slide to compare with ${data.right.label}`,
    });
    const stage = el('div', { class: 'fx-compare-stage', style: `aspect-ratio: ${data.aspect || '1 / 1'}` },
      [rightImg, leftImg, handle, leftChip, rightChip, range]);

    const setPos = (p) => {
      pos = Math.min(100, Math.max(0, p));
      leftImg.style.clipPath = `inset(0 ${100 - pos}% 0 0)`;
      handle.style.left = `${pos}%`;
      range.value = String(Math.round(pos));
    };

    const userTouch = () => { touched = true; };
    range.addEventListener('input', () => { userTouch(); setPos(parseFloat(range.value)); });
    const fromPointer = (e) => {
      const rect = stage.getBoundingClientRect();
      setPos(((e.clientX - rect.left) / rect.width) * 100);
    };
    stage.addEventListener('pointerdown', (e) => {
      userTouch(); stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging'); fromPointer(e);
    });
    stage.addEventListener('pointermove', (e) => { if (stage.hasPointerCapture(e.pointerId)) fromPointer(e); });
    stage.addEventListener('pointerup', (e) => { stage.releasePointerCapture(e.pointerId); stage.classList.remove('is-dragging'); });

    const refImg = data.reference ? el('img', { alt: '' }) : null;

    const render = () => {
      const s = data.samples[sample];
      const opt = data.options[optionIndex];
      leftImg.classList.add('is-swapping');
      const swap = () => {
        leftImg.src = s.images[opt.key];
        leftImg.alt = `${opt.label}, ${s.label}`;
        leftImg.classList.remove('is-swapping');
      };
      if (reduceMotion) swap(); else setTimeout(swap, 140);
      rightImg.src = s.images[data.right.key];
      rightImg.alt = `${data.right.label}, ${s.label}`;
      leftChip.textContent = opt.label;
      if (refImg) { refImg.src = s.images[data.reference.key]; refImg.alt = `${data.reference.label}, ${s.label}`; }
      // Preload the rest of this sample so switching is instant.
      Object.values(s.images).forEach((src) => { const i = new Image(); i.src = src; });
    };

    const toolbar = el('div', { class: 'fx-toolbar' });
    let sampleGroup = null;
    if (data.samples.length > 1) {
      sampleGroup = buttonGroup(data.samples.map((s) => s.label), (i) => { sample = i; sampleGroup.set(i); render(); }, { ariaLabel: 'Sample' });
      toolbar.append(el('div', { class: 'fx-toolbar-item' }, [el('span', { class: 'fx-toolbar-label', text: 'Sample' }), sampleGroup.node]));
      sampleGroup.set(0);
    }
    const optionGroup = buttonGroup(data.options.map((o) => o.label), (i) => { optionIndex = i; optionGroup.set(i); render(); }, { ariaLabel: 'Compare with' });
    optionGroup.set(optionIndex);
    toolbar.append(el('div', { class: 'fx-toolbar-item' }, [el('span', { class: 'fx-toolbar-label', text: `Compare ${data.right.label} with` }), optionGroup.node]));

    const main = el('div', { class: 'fx-compare-main' }, [stage]);
    const layout = el('div', { class: `fx-compare-layout${refImg ? ' has-reference' : ''}` }, [main]);
    if (refImg) {
      layout.append(el('figure', { class: 'fx-compare-reference' }, [
        el('div', { class: 'fx-reference-frame' }, [refImg, el('span', { class: 'fx-chip fx-chip-left is-reference', text: data.reference.label })]),
      ]));
    }
    const aside = root.querySelector('.fx-compare-aside');
    if (aside) layout.append(aside);
    if (data.columns) layout.style.setProperty('--fx-cols', data.columns);
    root.append(toolbar, layout);
    render(); setPos(50);

    // Intro sweep so readers notice the slider is interactive.
    onceVisible(stage, () => {
      if (reduceMotion || touched) return;
      const keys = [[0, 50], [700, 18], [1500, 82], [2300, 50]];
      const start = performance.now();
      const step = (now) => {
        if (touched) return;
        const t = now - start;
        let k = 0; while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
        const [t0, p0] = keys[k]; const [t1, p1] = keys[k + 1];
        const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        setPos(p0 + (p1 - p0) * eased);
        if (t < keys[keys.length - 1][0]) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 0.6);
  };

  // ------------------------------------------------------------ frame player
  // data: { steps: [labels], panels: [{label, frames: [src], ours?}], reference?: {label, src},
  //         interval?, compact?, aspect? }
  const initPlayer = (root) => {
    const data = readData(root);
    const count = data.steps.length;
    let index = 0;

    const panels = data.panels.map((panel) => {
      const frames = panel.frames.map((src, i) => el('img', {
        src, alt: `${panel.label}, ${data.steps[i]}`, class: i === 0 ? 'is-active' : '', loading: 'lazy',
      }));
      const node = el('figure', { class: `fx-player-panel${panel.ours ? ' is-ours' : ''}` }, [
        el('figcaption', { class: 'fx-player-label', text: panel.label }),
        el('div', { class: 'fx-player-frame', style: data.aspect ? `aspect-ratio: ${data.aspect}` : null }, frames),
      ]);
      return { node, frames };
    });
    const grid = el('div', { class: 'fx-player-grid' }, panels.map((p) => p.node));
    if (data.reference) {
      grid.append(el('figure', { class: 'fx-player-panel is-reference' }, [
        el('figcaption', { class: 'fx-player-label', text: data.reference.label }),
        el('div', { class: 'fx-player-frame', style: data.aspect ? `aspect-ratio: ${data.aspect}` : null }, [el('img', { src: data.reference.src, alt: data.reference.label, class: 'is-active', loading: 'lazy' })]),
      ]));
    }

    const progress = el('div', { class: 'fx-progress-fill' });
    const playButton = el('button', { type: 'button', class: 'button is-small is-rounded fx-play', 'aria-label': 'Pause' },
      [el('span', { class: 'icon is-small' }, [el('i', { class: 'fas fa-pause' })])]);
    const stepButtons = data.steps.map((label, i) => el('button', {
      type: 'button', class: 'fx-step', text: label,
      onclick: () => { cycler.stop(); setPlayIcon(false); go(i); },
    }));
    const timeline = el('div', { class: 'fx-timeline' }, [
      playButton,
      el('div', { class: 'fx-steps' }, [el('div', { class: 'fx-progress' }, [progress]), el('div', { class: 'fx-step-row' }, stepButtons)]),
    ]);
    root.append(grid);
    if (!data.compact || count > 1) root.append(timeline);

    const interval = data.interval || 1400;
    const go = (i) => {
      index = i;
      panels.forEach((p) => p.frames.forEach((f, k) => f.classList.toggle('is-active', k === i)));
      stepButtons.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.classList.toggle('is-done', k < i); });
      progress.style.width = `${(i / Math.max(1, count - 1)) * 100}%`;
      cycler.sync(i);
    };
    const setPlayIcon = (playing) => {
      playButton.querySelector('i').className = playing ? 'fas fa-pause' : 'fas fa-play';
      playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    };
    const cycler = makeCycler(count, interval, (i) => go(i), 2);
    playButton.addEventListener('click', () => {
      if (cycler.playing) { cycler.stop(); setPlayIcon(false); } else { setPlayIcon(true); cycler.play(); }
    });
    setPlayIcon(!reduceMotion);
    go(0);
    watch(root, (v) => cycler.setVisible(v), 0.45);
  };

  // ------------------------------------------------------------ tabbed gallery
  // data: { items: [{label, src, alt, caption?, ours?}], autoplay?, interval?, aspect? }
  const initGallery = (root) => {
    const data = readData(root);
    const images = data.items.map((item, i) => el('img', { src: item.src, alt: item.alt || item.label, class: i === 0 ? 'is-active' : '', loading: 'lazy' }));
    const caption = el('p', { class: 'fx-gallery-caption' });
    const stage = el('div', { class: 'fx-gallery-stage', style: data.aspect ? `aspect-ratio: ${data.aspect}` : null }, images);
    const tabs = buttonGroup(data.items.map((it) => it.label), (i, user) => { if (user && cycler) cycler.stop(); show(i); }, { ariaLabel: 'Select view' });
    const show = (i) => {
      images.forEach((img, k) => img.classList.toggle('is-active', k === i));
      tabs.set(i);
      caption.textContent = data.items[i].caption || '';
      caption.classList.toggle('is-ours', Boolean(data.items[i].ours));
      if (cycler) cycler.sync(i);
    };
    const cycler = data.autoplay ? makeCycler(data.items.length, data.interval || 2600, (i) => show(i), 1.6) : null;
    root.append(el('div', { class: 'fx-toolbar is-centered' }, [tabs.node]), stage, caption);
    show(0);
    if (cycler) watch(root, (v) => cycler.setVisible(v), 0.4);
  };

  // ------------------------------------------------------------ retrieval explorer
  // data: { queries: [{label, smell, paired, ours: [{src, correct}], baseline: [...]}],
  //         oursLabel, baselineLabel, interval? }
  const initRetrieval = (root) => {
    const data = readData(root);
    let current = 0;
    const smellImg = el('img', { alt: 'Smell signal used as the query' });
    const pairedImg = el('img', { alt: 'Image paired with the smell query' });
    const query = el('div', { class: 'fx-retrieval-query' }, [
      el('figure', {}, [el('div', { class: 'fx-tile' }, [smellImg]), el('figcaption', { text: 'Smell query' })]),
      el('figure', {}, [el('div', { class: 'fx-tile' }, [pairedImg]), el('figcaption', { text: 'Paired image (reference only)' })]),
    ]);
    const makeRow = (label, ours) => {
      const tiles = [0, 1, 2, 3].map((k) => {
        const img = el('img', { alt: '' });
        const badge = el('span', { class: 'fx-rank', text: `#${k + 1}` });
        const check = el('span', { class: 'fx-correct', 'aria-hidden': 'true' }, [el('i', { class: 'fas fa-check' })]);
        const tile = el('div', { class: 'fx-tile fx-result' }, [img, badge, check]);
        return { tile, img };
      });
      const score = el('span', { class: 'fx-row-score' });
      const row = el('div', { class: `fx-retrieval-row${ours ? ' is-ours' : ''}` }, [
        el('div', { class: 'fx-row-head' }, [el('span', { class: 'fx-row-label', text: label }), score]),
        el('div', { class: 'fx-row-tiles' }, tiles.map((t) => t.tile)),
      ]);
      return { row, tiles, score };
    };
    const oursRow = makeRow(data.oursLabel, true);
    const baseRow = makeRow(data.baselineLabel, false);

    const thumbs = data.queries.map((q, i) => el('button', {
      type: 'button', class: 'fx-thumb', 'aria-label': `Show ${q.label}`,
      onclick: () => { cycler.stop(); show(i); },
    }, [el('img', { src: q.paired, alt: '' }), el('span', { text: q.label })]));

    const fill = (row, results) => {
      results.forEach((r, k) => {
        const t = row.tiles[k];
        t.tile.classList.remove('is-in');
        t.img.src = r.src;
        t.img.alt = `Rank ${k + 1}${r.correct ? ', correct match' : ''}`;
        t.tile.classList.toggle('is-correct', r.correct);
        void t.tile.offsetWidth; // restart the entrance animation
        t.tile.style.animationDelay = reduceMotion ? '0ms' : `${120 + k * 110}ms`;
        t.tile.classList.add('is-in');
      });
      const hit = results.findIndex((r) => r.correct);
      row.score.textContent = hit >= 0 ? `correct at rank ${hit + 1}` : 'no correct match in top 4';
      row.score.classList.toggle('is-miss', hit < 0);
    };
    const show = (i) => {
      current = i;
      const q = data.queries[i];
      smellImg.src = q.smell; pairedImg.src = q.paired;
      fill(oursRow, q.ours); fill(baseRow, q.baseline);
      thumbs.forEach((t, k) => { t.classList.toggle('is-active', k === i); t.setAttribute('aria-pressed', String(k === i)); });
      cycler.sync(i);
    };
    const cycler = makeCycler(data.queries.length, data.interval || 4200, (i) => show(i));

    root.append(
      el('div', { class: 'fx-thumbs', role: 'group', 'aria-label': 'Smell queries' }, thumbs),
      el('div', { class: 'fx-retrieval-body' }, [query, el('div', { class: 'fx-retrieval-results' }, [oursRow.row, baseRow.row])]),
    );
    show(0);
    data.queries.forEach((q) => [q.smell, q.paired, ...q.ours.map((r) => r.src), ...q.baseline.map((r) => r.src)]
      .forEach((src) => { const im = new Image(); im.src = src; }));
    watch(root, (v) => cycler.setVisible(v), 0.4);
  };

  // ------------------------------------------------------------ video gallery
  // data: { tasks: [{label, target, clips: [{src, poster, outcome: "success"|"failure", label, badge?}]}],
  //         (badge overrides the corner text, e.g. "With smell" / "Vision only"; default Success / Failure)
  //         speeds?: [1, 2, 5, 10] }
  const initVideos = (root) => {
    const data = readData(root);
    let active = 0; let visible = false; let rate = 1;
    const panes = data.tasks.map((task) => {
      const clips = task.clips.map((clip) => {
        const video = el('video', {
          muted: true, loop: true, playsinline: true, preload: 'none', poster: clip.poster,
          'aria-label': `${task.label}: ${clip.label}`, controls: reduceMotion ? true : null,
        }, [el('source', { src: clip.src, type: 'video/mp4' })]);
        video.muted = true;
        const ok = clip.outcome === 'success';
        return {
          video,
          node: el('figure', { class: `fx-video ${ok ? 'is-success' : 'is-failure'}` }, [
            el('div', { class: 'fx-video-frame' }, [video,
              el('span', { class: 'fx-outcome' }, [el('i', { class: `fas ${ok ? 'fa-check' : 'fa-times'}` }), ` ${clip.badge || (ok ? 'Success' : 'Failure')}`])]),
            el('figcaption', { text: clip.label }),
          ]),
        };
      });
      const node = el('div', { class: 'fx-video-pane', hidden: true }, [
        el('p', { class: 'fx-video-target' }, [el('span', { text: 'Target object: ' }), el('strong', { text: task.target })]),
        el('div', { class: `fx-video-grid cols-${clips.length}` }, clips.map((c) => c.node)),
      ]);
      return { node, clips };
    });

    const sync = () => {
      panes.forEach((pane, i) => {
        pane.node.hidden = i !== active;
        pane.clips.forEach(({ video }) => {
          video.playbackRate = rate;
          if (i === active && visible && !reduceMotion) {
            const p = video.play(); if (p && p.catch) p.catch(() => {});
          } else {
            video.pause();
          }
        });
      });
    };
    const tabs = buttonGroup(data.tasks.map((t) => t.label), (i) => { active = i; tabs.set(i); sync(); }, { small: false, ariaLabel: 'Task' });
    const speeds = data.speeds || [1, 2, 5, 10];
    const speed = buttonGroup(speeds.map((x) => `${x}×`), (i) => { rate = speeds[i]; speed.set(i); sync(); }, { ariaLabel: 'Playback speed' });
    tabs.set(0); speed.set(0);
    root.append(
      el('div', { class: 'fx-toolbar' }, [
        el('div', { class: 'fx-toolbar-item' }, [tabs.node]),
        el('div', { class: 'fx-toolbar-item' }, [el('span', { class: 'fx-toolbar-label', text: 'Speed' }), speed.node]),
      ]),
      ...panes.map((p) => p.node),
    );
    sync();
    watch(root, (v) => { visible = v; sync(); }, 0.25);
  };

  // ------------------------------------------------------------ boot
  document.addEventListener('DOMContentLoaded', () => {
    const run = (selector, init) => $$(selector).forEach((node) => {
      try { init(node); } catch (err) { console.error(`[project-fx] ${selector}`, err); }
    });
    run('.fx-bars', initBars);
    run('.fx-compare', initCompare);
    run('.fx-player', initPlayer);
    run('.fx-gallery', initGallery);
    run('.fx-retrieval', initRetrieval);
    run('.fx-videos', initVideos);
    initCountUps();
    initScrollSpy();
    initReveal();
  });
})();
