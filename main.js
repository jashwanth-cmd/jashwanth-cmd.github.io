import { unveil } from './crown.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the crown ---------- */
const canvas = $('crown');
const jewel = unveil(canvas);
const light = $('light');
let holding = false, until = 0, redraw = () => {};

if (!jewel) canvas.hidden = true;
else {
  const s = { x: 0, y: 0, glory: 0, zoom: 0, time: 3, scale: 3.6, elev: .16, spin: .2, ox: 0, oy: 0 };
  let gx = 0, gy = 0, moved = -1e9, quality = Math.min(1.4, Math.max(1.1, devicePixelRatio || 1)), last = 0, slow = 0, queued = false;
  const resize = () => {
    const w = innerWidth, h = innerHeight, q = Math.min(quality, Math.sqrt(1.15e6 / (w * h)));
    jewel.size(w * q, h * q);
    queue();
  };
  addEventListener('pointermove', (e) => {
    gx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1);
    gy = clamp(1 - e.clientY / innerHeight * 2, -1, 1);
    moved = performance.now();
  }, { passive: true });

  const frame = (now) => {
    queued = false;
    const gap = now - last, dt = Math.min(.05, gap / 1000 || .016);
    last = now;
    const H = innerHeight, y = scrollY, end = root.scrollHeight - H;
    const top = y < H, foot = y > end - H;
    if (!top && !foot) return;             // hidden behind a section: rest the GPU
    const lit = holding || now < until;

    // sustained dropped frames: trade a little sharpness. Long gaps are a throttled tab, not a slow GPU.
    if (gap > 24 && gap < 90) { if (++slow > 24 && quality > .6) { quality = Math.max(.6, quality * .85); slow = 0; return resize(); } }
    else if (gap <= 24) slow = Math.max(0, slow - .25);
    if (!calm) {
      s.time += dt;
      s.spin += dt * (.14 + s.glory * .5);
      if (now - moved > 4000) { gx = Math.sin(s.time * .35) * .6; gy = Math.sin(s.time * .27) * .3; }
      const k = 1 - Math.exp(-dt * 3.5);
      s.x += (gx - s.x) * k; s.y += (gy - s.y) * k;
    }
    s.glory = calm ? +lit : clamp(s.glory + (lit ? dt / .9 : -dt / 1.1), 0, 1);
    light.style.setProperty('--glory', s.glory);
    document.body.classList.toggle('glory', top && s.glory > .42);

    const wide = innerWidth / H, tall = clamp((1.3 - wide) / .7, 0, 1);
    if (foot) {
      const k = clamp((y - (end - H)) / H, 0, 1);
      s.elev = .20 - k * .215; s.zoom = k * .8;
      s.scale = Math.max(3.1, 3.0 / wide); s.oy = .30 + tall * .7;
    } else {
      const k = clamp(y / H, 0, 1);
      s.elev = .15 + k * .55; s.zoom = k * 1.2 + s.glory * .35;
      s.scale = Math.max(3.7, 3.05 / wide); s.oy = .62 + tall * .35;
    }
    const e = s.glory * s.glory * (3 - 2 * s.glory);
    jewel.draw({ ...s, glory: e });
    if (!calm || now < until) queue();
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  redraw = queue;
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  // ask the GPU how long one frame really takes, then pick a size it can hold
  resize();
  const cost = jewel.time({ ...s, scale: 3.7, oy: .62 });
  if (cost > 7) { quality = Math.max(cost > 25 ? .5 : .8, Math.min(quality, canvas.width / innerWidth) * Math.sqrt(7 / cost)); resize(); }
}

/* ---------- a low chord swells with the light; silent until you press ---------- */
let organ;
function chord(on) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!organ) {
    const c = new AC(), out = c.createGain();
    out.gain.value = 0; out.connect(c.destination);
    for (const [f, g] of [[65.41, .5], [98, .34], [130.81, .3], [164.81, .16], [196, .16], [261.63, .09], [392, .04]])
      for (const det of [-4, 4]) {
        const o = c.createOscillator(), v = c.createGain();
        o.type = 'sine'; o.frequency.value = f; o.detune.value = det; v.gain.value = g / 2;
        o.connect(v).connect(out); o.start();
      }
    organ = { c, out };
  }
  const { c, out } = organ, t = c.currentTime;
  c.resume();
  out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t);
  out.gain.linearRampToValueAtTime(on ? .22 : 0, t + (on ? 1.2 : 1.4));
}
let quiet;
const raise = () => {
  if (holding) return;
  holding = true; until = performance.now() + 1700;
  clearTimeout(quiet); chord(true); redraw();
};
const lower = () => {
  if (!holding) return;
  holding = false;
  quiet = setTimeout(() => { chord(false); redraw(); }, Math.max(0, until - performance.now()));
};
light.addEventListener('pointerdown', (e) => { if (e.button) return; try { light.setPointerCapture(e.pointerId); } catch {} raise(); });
for (const e of ['pointerup', 'pointercancel', 'blur']) light.addEventListener(e, lower);
light.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); raise(); } });
light.addEventListener('keyup', lower);
light.addEventListener('click', (e) => { if (!e.detail) { raise(); lower(); } });   // assistive tech
light.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- the judgement: demo samples from backend/app/services/ai_engine.py ---------- */
const F = 'FOUND', U = 'UNCERTAIN', M = 'MISSING';
const CASES = [
  ['Earbuds', 'Apex Wireless ANC Earbuds', { Maker: ['Apex Electronics Pvt Ltd, Bengaluru', .96, F], Quantity: ['1 N (1 Pair)', .97, F], Price: ['₹999.00', .99, 'LIE'], Date: ['Imported: 04/2026', .93, F], Care: ['support@apextech.in', .95, F], Origin: ['Vietnam', .97, F] }, ['₹999 on the box. ₹1499 in the online listing.']],
  ['Detergent', 'SunGlow Detergent Powder 1kg', { Maker: ['SunGlow Chemicals Pvt Ltd...', .65, U], Quantity: ['1 kg', .78, F], Price: ['₹135.00', .75, F], Date: ['Mfg: ??/2026', .55, U], Care: [null, .40, M], Origin: ['India', .70, F] }, ['No consumer care contact.', 'The month of manufacture cannot be read.', 'The maker’s name is cut short.'], true],
  ['Ghee', 'Heritage Pure Cow Ghee 1L', { Maker: ['Heritage Dairy Products Ltd', .92, F], Quantity: ['1 L', .96, F], Price: ['₹650', .94, F], Date: ['Packed: 01/2026', .91, F], Care: [null, .85, M], Origin: [null, .87, M] }, ['No consumer care contact.', 'No country of origin.']],
  ['Rice', 'Royal Premium Basmati Rice 5kg', { Maker: ['Royal Agro Foods Ltd, Karnal, Haryana', .91, F], Quantity: ['5 kg', .96, F], Price: ['450', .85, U], Date: ['02/2026', .90, F], Care: ['0184-2223344', .88, F], Origin: ['India', .93, F] }, ['The price is a bare “450”. No currency, no word on taxes.']],
  ['Honey', 'Organic Pure Wildflower Honey 250g', { Maker: ['Nectar Pure Organics, Dehradun', .92, F], Quantity: ['250 g', .95, F], Price: ['₹249.00 incl. of all taxes', .97, F], Date: ['Packed: 03/2026', .91, F], Care: [null, .88, M], Origin: ['India', .94, F] }, ['No consumer care contact.']],
  ['Biscuits', 'NutriCrunch Whole Wheat Biscuits 500g', { Maker: ['NutriCrunch Foods India Pvt Ltd, Noida', .95, F], Quantity: ['500 g', .97, F], Price: ['₹99.00 (inclusive of all taxes)', .99, F], Date: ['Mfg Date: 04/2026', .93, F], Care: ['1800-111-2222', .92, F], Origin: ['India', .96, F] }, []],
];
const pack = $('pack'), verdict = $('verdict'), tabs = $('petitioners');
let scan = 0, current = 0;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };

function hear(i) {
  const [, name, facts, crimes, blurred] = CASES[i];
  const run = ++scan;
  current = i;
  [...tabs.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  pack.classList.toggle('blur', !!blurred);
  const dl = el('dl');
  const rows = Object.entries(facts).map(([k, [v, c, st]]) => {
    const d = el('div', null, st === F ? '' : 'bad');
    d.append(el('dt', k), el('dd', v ?? 'Nothing printed'), el('i', Math.round(c * 100) + '%'));
    dl.append(d); return d;
  });
  const beam = el('div', null, 'beam');
  pack.replaceChildren(el('h3', name), dl, beam);
  verdict.className = 'verdict wait';
  verdict.replaceChildren(el('h3', 'Hearing'));

  const judge = () => {
    if (run !== scan) return;
    rows.forEach((r) => r.classList.add('seen'));
    verdict.className = 'verdict';
    const list = el('ul');
    crimes.forEach((c) => list.append(el('li', c)));
    verdict.replaceChildren(el('h3', crimes.length ? 'Guilty' : 'Pardoned'), crimes.length ? list : el('p', 'Every declaration is there. It may pass.'));
  };
  if (calm) return judge();
  const h = pack.offsetHeight, t0 = performance.now(), dur = 1500;
  const step = (now) => {
    if (run !== scan) return;
    const k = Math.min(1, (now - t0) / dur), y = k * (h + 110);
    beam.style.transform = `translateY(${y - 110}px)`;
    rows.forEach((r) => { if (r.offsetTop < y) r.classList.add('seen'); });
    k < 1 ? requestAnimationFrame(step) : judge();
  };
  requestAnimationFrame(step);
  setTimeout(judge, dur + 400);
}
CASES.forEach(([label], i) => {
  const b = el('button', label); b.type = 'button'; b.onclick = () => hear(i); tabs.append(b);
});
hear(0);
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); hear(current); } }, { threshold: .5 }).observe(pack);

/* ---------- the realm ---------- */
const ME = 'jashwanth-cmd';
const KNOWN = { 'SIH-26034': 'MetrologyAI: packaging compliance, judged by machine.' };
fetch(`https://api.github.com/users/${ME}/repos?per_page=100&sort=pushed`)
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((all) => {
    const list = all.filter((r) => !r.fork && r.name !== ME && r.name !== `${ME}.github.io`);
    if (!list.length) return;
    $('repos').replaceChildren(...list.map((r) => {
      const a = el('a', null, 'repo');
      a.href = `https://github.com/${ME}/${encodeURIComponent(r.name)}`;
      const n = r.stargazers_count;
      a.append(el('b', r.name), el('span', r.description || KNOWN[r.name] || 'No description yet.'),
        el('i', [r.language, n && `${n} star${n > 1 ? 's' : ''}`].filter(Boolean).join(', ')));
      return a;
    }));
  })
  .catch(() => {});   // the entry already in the page stays
