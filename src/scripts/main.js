import Lenis from 'lenis';
import { level, calm } from './level.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

let chamber, lenis, first = true, page = {}, pageAbort;

/* ---------- Boot once: 3D, smooth scroll, pointer, the frame loop ---------- */

async function boot() {
  if (!calm()) lenis = new Lenis({ lerp: 0.11, anchors: { offset: -90 } });
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  addEventListener('pointerup', onUp, { passive: true });
  addEventListener('pointercancel', onUp, { passive: true });
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { chamber?.resize(); page.resize?.(); }, 120);
  });
  let last = performance.now();
  const loop = (now) => {
    tick(Math.min((now - last) / 1000, 0.1), now);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) window.__tick = (n = 60) => { for (let i = 0; i < n; i++) tick(0.033, performance.now()); };
  try {
    const { Chamber } = await import('./chamber.js');
    chamber = new Chamber($('#stage canvas'));
    if (import.meta.env.DEV) window.__chamber = chamber;
    start3D();
  } catch (e) {
    console.warn('3D scene unavailable, showing the flat version.', e);
    root.classList.add('no-gl');
  }
}

let lastY = 0, tone = null, shownDb = -1;
function tick(dt, now) {
  lenis?.raf(now);
  const y = scrollY, dy = y - lastY;
  lastY = y;
  if (dy) level.add(Math.min(Math.abs(dy) / 2600, 0.05));
  level.tick(dt);

  if (chamber && page.covered && !page.covered()) chamber.frame(dt);
  const dark = chamber?.keys.length ? chamber.cur.tone > 0.5 : page.toneAt?.();
  if (dark !== undefined && dark !== tone) { tone = dark; root.dataset.tone = dark ? 'dark' : 'light'; }

  const head = page.headTone?.() ?? (tone ? 'dark' : 'light');
  if (page.top && page.top.dataset.tone !== head) page.top.dataset.tone = head;

  const db = calm() ? 0 : level.db;
  if (db !== shownDb) {
    shownDb = db;
    if (page.db) page.db.textContent = db;
    root.style.setProperty('--lv', level.v.toFixed(3));
  }
  page.tick?.(dt, y, dy);
}

/* ---------- Pointer: movement is noise, a click is a loud one ---------- */

const ptr = { x: -999, y: -999 };
let grab = null;
function onMove(e) {
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
  if (ptr.x > -900 && e.pointerType !== 'touch') level.add(Math.min(Math.hypot(dx, dy) / 3800, 0.045));
  ptr.x = e.clientX; ptr.y = e.clientY;
  if (chamber) {
    chamber.ptr.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    chamber.ptrPx = [e.clientX, e.clientY];
    if (grab && e.pointerType !== 'touch') {
      chamber.drag += dx * 0.006;
      chamber.dragV = clamp(dx * 0.12, -4, 4);
    }
  }
  const b = e.target.closest?.('.btn');
  if (b) {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', e.clientX - r.left + 'px');
    b.style.setProperty('--my', e.clientY - r.top + 'px');
  }
}
function onDown(e) {
  if (!chamber || e.target.closest('a,button,input,select,textarea,label,dialog,.slab,.cover')) return;
  chamber.ptrPx = [e.clientX, e.clientY];
  chamber.ripple(e.clientX, e.clientY, 1.15);
  level.add(0.42);
  const z = e.target.closest('[data-drag]');
  if (z && e.target === z) { grab = z; chamber.dragging = true; z.classList.add('grabbing'); }
}
function onUp() {
  if (!grab) return;
  grab.classList.remove('grabbing');
  grab = null;
  chamber.dragging = false;
}

/* ---------- Headlines: letters widen near the cursor and settle in silence ---------- */

function kinetic(el, signal) {
  const src = el.dataset.src ?? (el.dataset.src = el.innerHTML);
  if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.innerText.replace(/\s+/g, ' ').trim());
  const BASE_W = 104, BASE_G = 610, R = 210;
  const amp = () => (innerWidth < 820 ? 12 : 42); // phones have no spare width for wide letters
  let wide = amp();
  let chars = [], live = false;

  const split = () => {
    el.innerHTML = src;
    wide = amp();
    // Find the natural line breaks, then lock them so widening letters never re-wrap the text
    const words = [];
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType !== 3) continue;
        const f = document.createDocumentFragment();
        for (const part of n.textContent.split(/(\s+)/)) {
          if (!part.trim()) { if (part) f.append(' '); continue; }
          const s = document.createElement('span');
          s.textContent = part; words.push(s); f.append(s);
        }
        n.replaceWith(f);
      }
    };
    walk(el);
    const lines = [];
    let top = null;
    for (const w of words) {
      if (top === null || Math.abs(w.offsetTop - top) > 6) { lines.push([]); top = w.offsetTop; }
      lines.at(-1).push(w.textContent);
    }
    el.textContent = '';
    chars = [];
    lines.forEach((ws) => {
      const ln = document.createElement('span');
      ln.className = 'ln'; ln.setAttribute('aria-hidden', 'true');
      ws.forEach((w, wi) => {
        for (const c of w) {
          const s = document.createElement('span');
          s.className = 'ch'; s.textContent = c;
          ln.append(s);
          chars.push({ s, v: 0, vel: 0, x: 0, y: 0, cur: 0, hold: 0 });
        }
        if (wi < ws.length - 1) ln.append(' ');
      });
      el.append(ln, ' ');
    });
    const r = el.getBoundingClientRect();
    el._r = { x: r.left, y: r.top + scrollY, h: r.height, w: r.width };
    for (const c of chars) {
      const b = c.s.getBoundingClientRect();
      c.x = b.left + b.width / 2; c.y = b.top + b.height / 2 + scrollY;
    }
  };
  split();
  const io = new IntersectionObserver(([e]) => {
    live = e.isIntersecting;
    if (live && !el._in) {
      el._in = true;
      // Arrive loud, then settle
      chars.forEach((c, i) => { c.v = 0.75 + Math.random() * 0.5; c.hold = i * 0.012; });
      level.add(0.16);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  io.observe(el);
  signal.addEventListener('abort', () => io.disconnect());

  return {
    resize: split,
    tick(dt, y) {
      if (!live) return;
      const px = ptr.x, py = ptr.y + y, r = el._r;
      const near = fine && px > r.x - R && px < r.x + r.w + R && py > r.y - R && py < r.y + r.h + R;
      for (const c of chars) {
        if (c.hold > 0) { c.hold -= dt; continue; }
        let t = 0;
        if (near) {
          const d = Math.hypot(c.x - px, c.y - py);
          if (d < R) t = Math.pow(1 - d / R, 1.5) * (0.35 + level.v * 1.1);
        }
        c.vel += ((t - c.v) * 90 - c.vel * 13) * dt;
        c.v += c.vel * dt;
        const q = Math.round(clamp(c.v, -0.2, 1.4) * 60) / 60;
        if (q !== c.cur) {
          c.cur = q;
          c.s.style.fontVariationSettings = `'wdth' ${(BASE_W + q * wide).toFixed(1)}, 'wght' ${Math.round(BASE_G + q * 260)}`;
        }
      }
    },
  };
}

/* ---------- Per page ---------- */

function start3D() {
  if (!chamber || !page.ready) return;
  chamber.setKeys($$('[data-form]'), first);
  if (first) level.v = calm() ? 0 : 1;
  first = false;
  tone = null;
}

function initPage() {
  pageAbort?.abort();
  pageAbort = new AbortController();
  const { signal } = pageAbort;
  const on = (el, ev, fn, o = {}) => el?.addEventListener(ev, fn, { ...o, signal });
  const ticks = [], sizes = [];
  page = { ready: true, db: $('.logo .db b') };
  shownDb = -1;
  lastY = scrollY;
  root.classList.remove('menu-open');

  // Skip 3D work while an opaque section hides the stage
  const covers = $$('[data-cover]');
  page.covered = () => covers.some((c) => { const r = c.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
  // The header takes its colours from whatever is underneath it
  page.top = $('.top');
  const solids = $$('.cover, [data-cover]');
  page.headTone = () => {
    for (const c of solids) { const r = c.getBoundingClientRect(); if (r.top <= 45 && r.bottom > 45) return c.matches('.on-dark') ? 'dark' : 'light'; }
  };
  const toned = $$('main [data-tone]');
  page.toneAt = () => {
    let t = toned[0]?.dataset.tone;
    for (const e of toned) if (e.getBoundingClientRect().top < innerHeight * 0.5) t = e.dataset.tone;
    return t === 'dark';
  };

  if (!calm()) for (const h of $$('[data-kinetic]')) { const k = kinetic(h, signal); ticks.push(k.tick); sizes.push(k.resize); }

  // Menu
  const burger = $('.burger');
  on(burger, 'click', () => {
    const open = root.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
    open ? lenis?.stop() : lenis?.start();
  });
  on(document, 'keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { burger.click(); burger.focus(); } });
  lenis?.start();

  // Video lightbox
  const lb = $('dialog.lb');
  for (const b of $$('[data-video]')) on(b, 'click', () => {
    const v = $('video', lb);
    v.src = b.dataset.video; v.poster = b.dataset.poster;
    lb.setAttribute('aria-label', b.textContent.trim());
    lb.showModal(); lenis?.stop();
    v.play().catch(() => {});
  });
  on(lb, 'close', () => { const v = $('video', lb); v.pause(); v.removeAttribute('src'); v.load(); lenis?.start(); });
  on(lb, 'click', (e) => { if (e.target === lb || e.target.closest('button')) lb.close(); });

  // Rows that open, one at a time per list
  for (const f of $$('.fold')) on($('button', f), 'click', () => {
    const open = !f.classList.contains('open');
    for (const o of f.parentElement.children) { o.classList.remove('open'); $('button', o)?.setAttribute('aria-expanded', 'false'); }
    if (open) { f.classList.add('open'); $('button', f).setAttribute('aria-expanded', 'true'); level.add(0.25); }
  });

  // Things that play once when seen
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
  }), { threshold: 0.3 });
  $$('[data-seen]').forEach((e) => seen.observe(e));
  signal.addEventListener('abort', () => seen.disconnect());

  // Photo parallax, and scroll-linked progress (--p runs 0 to 1 through an element)
  const par = $$('.ph img').map((i) => ({ i, box: i.parentElement }));
  const prog = $$('[data-progress]');
  let py = -1;
  sizes.push(() => (py = -1));
  ticks.push((dt, y) => {
    if (y === py) return;
    py = y;
    const vh = innerHeight;
    if (!calm()) for (const { i, box } of par) {
      const r = box.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      i.style.transform = `translate3d(0, ${(-13.8 * clamp((vh - r.top) / (vh + r.height))).toFixed(2)}%, 0)`;
    }
    for (const el of prog) {
      const r = el.getBoundingClientRect();
      const p = el.dataset.progress === 'pin'
        ? clamp(-r.top / Math.max(1, r.height - vh))
        : clamp((vh * 0.88 - r.top) / (r.height + vh * 0.35));
      if (el._p === p) continue;
      el._p = p;
      el.style.setProperty('--p', p.toFixed(4));
      const st = $$('[data-step]', el);
      if (!st.length) continue;
      const n = Math.min(st.length - 1, Math.floor(p * st.length * 0.999));
      if (n !== el._n) { el._n = n; st.forEach((s, k) => { s.classList.toggle('on', k === n); s.classList.toggle('past', k < n); }); }
    }
  });

  // Labels that ride on the 3D form
  const pins = $$('.pins').map((box) => ({ box, form: box.dataset.for, items: $$('.pin', box).map((el) => ({ el, at: el.dataset.at })) }));
  const narrow = matchMedia('(max-width: 820px)');
  ticks.push(() => {
    if (!chamber || narrow.matches) return;
    for (const p of pins) {
      const w = clamp(chamber.weight(p.form) * 3 - 2);
      if (w <= 0 && p.w === 0) continue;
      p.w = w;
      const r = p.box.getBoundingClientRect();
      for (const { el, at } of p.items) {
        const a = chamber.anchor(p.form, at);
        if (!a) continue;
        el.style.opacity = w;
        el.style.visibility = w < 0.05 ? 'hidden' : 'visible';
        el.style.transform = `translate3d(${(a.x - r.left).toFixed(1)}px, ${(a.y - r.top).toFixed(1)}px, 0)`;
      }
    }
  });
  for (const a of $$('.pin a')) on(a, 'pointerenter', () => level.add(0.3));

  // Panels that lean with the pointer
  if (fine && !calm()) for (const el of $$('[data-tilt]')) {
    let x = -5, y2 = 6;
    ticks.push((dt) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const k = 1 - Math.exp(-dt * 4), inn = ptr.x > -900;
      x += ((inn ? (ptr.x / innerWidth - 0.5) * 13 : -5) - x) * k;
      y2 += ((inn ? (0.5 - ptr.y / innerHeight) * 9 + 2 : 6) - y2) * k;
      el.style.setProperty('--ry', x.toFixed(2) + 'deg');
      el.style.setProperty('--rx', y2.toFixed(2) + 'deg');
    });
  }

  // Logo strip: drifts, speeds up with scroll, can be dragged
  for (const m of $$('[data-marquee]')) {
    const tr = $('.track', m);
    let x = 0, v = 0, held = false, lx = 0, vis = true;
    const io = new IntersectionObserver(([e]) => (vis = e.isIntersecting));
    io.observe(m);
    signal.addEventListener('abort', () => io.disconnect());
    on(m, 'pointerdown', (e) => { held = true; lx = e.clientX; m.setPointerCapture(e.pointerId); });
    on(m, 'pointermove', (e) => { if (held) { v = e.clientX - lx; x += v; lx = e.clientX; } });
    on(m, 'pointerup', () => (held = false));
    on(m, 'pointercancel', () => (held = false));
    ticks.push((dt, _, dy) => {
      if (!vis || calm()) return;
      const w = tr.scrollWidth / 2;
      if (!held) { v += (-0.75 - Math.abs(dy) * 0.12 - v) * 0.06; x += v * dt * 60; }
      x = ((x % w) - w) % w;
      tr.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });
  }

  contactForm(on);

  page.tick = (dt, y, dy) => { for (const t of ticks) t(dt, y, dy); };
  page.resize = () => sizes.forEach((s) => s());
  document.fonts?.ready.then(() => { if (!signal.aborted) { page.resize(); chamber?.measure(); } });
  // Images, fonts and opened rows move the sections the 3D is keyed to
  const ro = new ResizeObserver(() => { chamber?.measure(); py = -1; });
  ro.observe($('main'));
  signal.addEventListener('abort', () => ro.disconnect());

  start3D();
  if (location.hash) {
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) setTimeout(() => (lenis ? lenis.scrollTo(t, { offset: -90, immediate: true, force: true }) : t.scrollIntoView()), 60);
  }
}

function contactForm(on) {
  const form = $('form[data-contact]');
  if (!form) return;
  const route = new URLSearchParams(location.search).get('route');
  const pick = (v) => {
    form.elements.Route.value = v;
    $$('[data-route]').forEach((o) => o.setAttribute('aria-pressed', o.dataset.route === v));
  };
  if (route) pick(route);
  on(form.elements.Route, 'change', (e) => pick(e.target.value));
  for (const b of $$('[data-route]')) on(b, 'click', () => {
    pick(b.dataset.route);
    form.elements.Name.focus({ preventScroll: innerWidth > 1000 });
    level.add(0.3);
  });
  on(form, 'submit', async (e) => {
    e.preventDefault();
    const out = $('[role=status]', form), data = Object.fromEntries(new FormData(form)), url = form.dataset.endpoint, mail = form.dataset.email;
    if (data.website) return; // spam trap
    delete data.website;
    if (!url) {
      const body = Object.entries(data).filter(([k, v]) => v && k !== 'Consent').map(([k, v]) => `${k}: ${v}`).join('\n\n');
      location.href = `mailto:${mail}?subject=${encodeURIComponent('Start a Conversation: ' + (data.Company || data.Name))}&body=${encodeURIComponent(body)}`;
      out.textContent = `Your email app should open with these details filled in. If it doesn’t, write to ${mail}.`;
      return;
    }
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    out.textContent = 'Sending…';
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      out.textContent = 'Sent. An architect will reply within two business days.';
      chamber?.ripple(innerWidth / 2, innerHeight / 2, 1.4);
    } catch {
      out.textContent = `That didn’t send. Try again, or write to ${mail}.`;
    } finally { btn.disabled = false; }
  });
}

document.addEventListener('astro:page-load', () => {
  lenis?.resize();
  if (!location.hash) lenis?.scrollTo(scrollY, { immediate: true, force: true });
  initPage();
});
boot();
