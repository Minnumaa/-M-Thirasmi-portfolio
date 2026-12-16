import '@fontsource/bricolage-grotesque/500.css';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/familjen-grotesk/400.css';
import '@fontsource/familjen-grotesk/500.css';
import '@fontsource/familjen-grotesk/600.css';
import '@fontsource/dancing-script/700.css';
import './style.css';
import { createTracker } from './core.js';
import A from './assets.js';
import CERTS from './certifications.js';
import CONFIG from './config.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BG = '#BFEBF8';

// ---------- preload + decode every still before showing the page ----------
const loadImg = (src) => new Promise((res) => {
  const i = new Image(); let settled = false;
  const finish = () => { if (!settled) { settled = true; res(i); } };
  i.onload = finish; i.onerror = finish; i.src = src;
  if (i.decode) i.decode().then(finish, finish);
  else if (i.complete) finish();
});

const coarse = matchMedia('(pointer: coarse)').matches;
const mouse = { x: innerWidth * 0.72, y: innerHeight * 0.4, moved: false };
let lastScroll = -1e9;

function makeView(canvas, mode, imgs) {
  const ctx = canvas.getContext('2d');
  const tracker = createTracker(A.frames.map((f) => f.angle), A.spokes.length);
  let W = 0, H = 0, dpr = 1, shown = null;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); shown = null;
  };
  const centre = () => {
    const r = canvas.getBoundingClientRect();
    if (mode === 'face') return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const g = geo(); return { x: r.left + g.fx, y: r.top + g.fy };
  };
  // portrait geometry: desktop nudges me right; phones centre me in the top 60%
  const geo = () => {
    const compactDesktop = W >= 820 && W < 1100;
    const s = (H / A.h) * (W < 820 ? 1.1 : 1), fx = W < 820 ? W / 2 : W * (compactDesktop ? 0.82 : 0.7);
    return { s, dx: fx - A.face[0] * s, fx, fy: A.face[1] * s };
  };
  const draw = (img) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    if (mode === 'face') ctx.drawImage(img, A.face[0] - 240, A.face[1] - 240, 480, 480, 0, 0, W, H);
    else { const g = geo(); ctx.drawImage(img, g.dx, 0, A.w * g.s, A.h * g.s); }
  };
  // nearest already-loaded still (stills stream in after first paint)
  const nearest = (arr, i) => {
    if (arr[i]) return arr[i];
    for (let d = 1; d < arr.length; d++) { const a = arr[(i + d) % arr.length] || arr[(i - d + arr.length) % arr.length]; if (a) return a; }
    return null;
  };
  const pick = (r) => (r.kind === 'center' ? ['c', imgs.center] : r.kind === 'spoke' ? ['s' + r.i, imgs.spokes[r.i] || imgs.center] : ['f' + r.i, nearest(imgs.frames, r.i) || imgs.center]);
  // one render tick: advance tracker by dt, draw exactly one still
  function render(dt, time) {
    const c = centre();
    const dx = mouse.x - c.x, dy = mouse.y - c.y;
    const r = tracker.tick(dt, {
      dx, dy, dist: Math.hypot(dx, dy), zonePx: 0.12 * innerWidth,
      scrolling: mode === 'hero' && !coarse && time - lastScroll < 180 && scrollY < innerHeight * 1.2,
      idle: !mouse.moved, time: time / 1000,
    });
    const [k, img] = pick(r);
    if (img !== shown) { shown = img; draw(img); }
    return k;
  }
  const still = () => { size(); draw(imgs.center); };
  size();
  return { canvas, mode, size, render, still, tracker, active: () => (mode === 'hero' ? scrollY < innerHeight * 2.4 : canvas.getBoundingClientRect().top < innerHeight) };
}

const t0 = performance.now();
(async function boot() {
  const center = await loadImg(A.center);
  const imgs = { center, frames: new Array(A.frames.length).fill(null), spokes: new Array(A.spokes.length).fill(null) };
  window.__load = { center: Math.round(performance.now() - t0), frames: 0, loaded: 0 };
  const hero = makeView($('#heroCanvas'), 'hero', imgs);
  const face = makeView($('#faceCanvas'), 'face', imgs);
  const views = [hero, face];
  renderCerts();
  if (!reduce) streamStills(imgs);

  if (reduce) {
    views.forEach((v) => v.still());
    addEventListener('resize', () => views.forEach((v) => v.still()));
  } else {
    face.still();
    addEventListener('resize', () => { hero.size(); face.still(); });
    addEventListener('load', () => face.still());
    ['pointermove', 'pointerdown'].forEach((t) => addEventListener(t, (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; }, { passive: true }));
    let last = performance.now();
    const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (hero.active()) hero.render(dt, now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    // test hook: call the render tick at exactly 1/60 s and return which still shows each tick
    window.__tick = (n, x, y) => { mouse.x = x ?? mouse.x; mouse.y = y ?? mouse.y; mouse.moved = true; const o = []; for (let i = 0; i < n; i++) o.push(hero.render(1 / 60, performance.now())); return o; };
    setupScroll();
  }
  setupNav(); setupForm(); setupChrome();
  document.documentElement.classList.add('ready');
  $('#loader').classList.add('off');
  if (!reduce) setupCursor();
})();

function setupScroll() {
  // Native scrolling only. A light handler draws the timeline line and reveals rows.
  document.documentElement.classList.add('js');
  const tline = $('#tline'), tl = $('.tl'), clamp = (v) => Math.max(0, Math.min(1, v));
  let raf = 0;
  function update() {
    raf = 0; const r = tl.getBoundingClientRect();
    tline.style.transform = `scaleY(${clamp((innerHeight * 0.7 - r.top) / (r.height * 0.9))})`;
  }
  const req = () => { if (!raf) raf = requestAnimationFrame(update); };
  addEventListener('scroll', () => { lastScroll = performance.now(); req(); }, { passive: true });
  addEventListener('resize', req);
  $$('.tr').forEach((t, i) => i % 2 && t.classList.add('alt'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.18 });
  $$('.tr, .cert, .proj').forEach((el) => io.observe(el));
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { $('#contact').classList.add('in'); o.disconnect(); } }, { threshold: 0.45 }).observe($('#contact'));
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault();
    const navOffset = $('#nav').getBoundingClientRect().height + 18;
    scrollTo({ top: t.id === 'top' ? 0 : t.getBoundingClientRect().top + scrollY - navOffset, behavior: 'smooth' });
  }));
  update();
}

function renderCerts() {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('#cgrid').innerHTML = CERTS.map((c) => `<article class="cert"><span class="yr">${esc(c.date)}</span><h3>${esc(c.title)}</h3>${c.issuer ? `<p class="iss">${esc(c.issuer)}</p>` : ''}<p>${esc(c.desc)}</p>${c.tags && c.tags.length ? `<ul class="ctags">${c.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</article>`).join('');
}

function setupCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const dot = $('#cdot'), ring = $('#cring'); let rx = 0, ry = 0, mx = 0, my = 0;
  document.documentElement.classList.add('has-cur');
  addEventListener('pointermove', (e) => {
    mx = e.clientX; my = e.clientY; document.body.classList.add('cur-on');
    dot.style.left = mx + 'px'; dot.style.top = my + 'px';
    const t = e.target;
    ring.classList.toggle('big', !!(t.closest && t.closest('a,button,li')));
  }, { passive: true });
  document.addEventListener('mouseleave', () => document.body.classList.remove('cur-on'));
  (function f() { rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16; ring.style.left = rx + 'px'; ring.style.top = ry + 'px'; requestAnimationFrame(f); })();

}

function setupNav() {
  const nav = $('#nav'), btn = $('#navBtn');
  btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });
  $$('#navLinks a').forEach((a) => a.addEventListener('click', () => { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }));
  document.addEventListener('pointerdown', (e) => { if (!nav.contains(e.target)) nav.classList.remove('open'); });
}

function setupForm() {
  const f = $('#cform'), fb = $('#fb'), btn = $('.sub', f);
  const rules = [['f-name', 'e-name', (v) => v.length < 2 && 'Please enter your name.'], ['f-email', 'e-email', (v) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && 'Please enter a valid email.'], ['f-subject', 'e-subject', (v) => !v && 'Please add a subject.'], ['f-msg', 'e-msg', (v) => v.length < 10 && 'Message needs at least 10 characters.']];
  const mailto = (d) => { location.href = `mailto:${CONFIG.to}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(`Name: ${d.name}\nEmail: ${d.email}\n\n${d.message}`)}`; };
  const say = (t, cls) => { fb.textContent = t; fb.className = 'fb ' + (cls || ''); };
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); let ok = true; const v = {};
    rules.forEach(([i, er, bad]) => { const el = $('#' + i), val = el.value.trim(), msg = bad(val); el.classList.toggle('bad', !!msg); $('#' + er).textContent = msg || ''; if (msg) ok = false; v[i] = val; });
    if (!ok) { say(''); return; }
    if ($('#f-bot').value) return; // honeypot: bots fill the hidden field
    const d = { name: v['f-name'], email: v['f-email'], subject: v['f-subject'], message: v['f-msg'] };
    if (!CONFIG.web3formsKey && !CONFIG.formspreeEndpoint) { mailto(d); say('Opening your email app so you can send this to Thirasmi.'); return; }
    btn.disabled = true; btn.textContent = 'Sending…'; say('');
    try {
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      const res = CONFIG.web3formsKey
        ? await fetch('https://api.web3forms.com/submit', { method: 'POST', headers, body: JSON.stringify({ access_key: CONFIG.web3formsKey, name: d.name, email: d.email, subject: 'Portfolio: ' + d.subject, message: d.message, from_name: 'Portfolio contact form' }) })
        : await fetch(CONFIG.formspreeEndpoint, { method: 'POST', headers, body: JSON.stringify({ name: d.name, email: d.email, _replyto: d.email, subject: d.subject, message: d.message }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.success === false) throw new Error('send failed');
      f.reset(); say("Thank you! Your message has been sent. I'll reply soon.", 'ok');
    } catch (err) {
      say('Could not send right now. Opening your email app instead…', 'err'); mailto(d);
    } finally { btn.disabled = false; btn.textContent = 'Send message'; }
  });
}

function setupChrome() {
  const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();
  const nav = $('#nav'), prog = $('#prog'), totop = $('#totop');
  const ids = ['about', 'experience', 'work', 'certs', 'contact'];
  const links = $$('#navLinks a');
  let raf = 0;
  function update() {
    raf = 0; const y = scrollY, vh = innerHeight, max = document.documentElement.scrollHeight - vh;
    nav.classList.toggle('solid', y > 40);
    prog.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    totop.classList.toggle('show', y > vh * 1.2);
    let cur = '#top';
    ids.forEach((id) => { if ($('#' + id).getBoundingClientRect().top <= vh * 0.38) cur = '#' + id; });
    links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === cur && cur !== '#top'));
  }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', update);
  totop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  update();
}

// Streams the remaining stills after first paint: coarse angles first so the face can already turn,
// then the gaps fill in. Spokes follow. Slow / data-saver connections skip every other frame.
function streamStills(imgs) {
  const n = A.frames.length, conn = navigator.connection || {};
  const lite = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  const order = [], seen = new Set();
  [16, 8, 4, 2, 1].forEach((s) => { if (lite && s === 1) return; for (let i = 0; i < n; i += s) if (!seen.has(i)) { seen.add(i); order.push(['f', i]); } if (s === 4) A.spokes.forEach((_, i) => order.push(['s', i])); });
  const ready = () => new Promise((res) => { if (A.frames.every((f) => f.src)) res(); else A.onFrames = res; });
  let next = 0, done = 0;
  const lane = async () => {
    while (next < order.length) {
      const [kind, i] = order[next++];
      const src = kind === 'f' ? A.frames[i].src : A.spokes[i];
      const img = await loadImg(src);
      (kind === 'f' ? imgs.frames : imgs.spokes)[i] = img;
      window.__load.loaded = ++done;
      if (done === order.length) window.__load.frames = Math.round(performance.now() - t0);
    }
  };
  const go = () => ready().then(() => Promise.all([lane(), lane(), lane(), lane()]));
  (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(go);
}
