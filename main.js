import { summon } from './villain.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the villain ---------- */
const canvas = $('villain');
const beast = summon(canvas);
const wake = $('wake');
let holding = false, burstUntil = 0, redraw = () => {};

if (!beast) canvas.hidden = true;
else {
  const s = { x: 0, y: 0, rage: 0, zoom: 0, flash: 0, blink: 1, time: 3, scale: 5.9, ox: 0, oy: 0 };
  let gx = 0, gy = 0, moved = -1e9, quality = .8, last = 0, slow = 0, fast = 0, nextBlink = 4, nextBolt = 7, charged = false, queued = false;
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    const q = Math.min(quality, Math.sqrt(1.1e6 / (w * h)));
    beast.size(w * q, h * q);
    queue();
  };
  addEventListener('pointermove', (e) => {
    gx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1);
    gy = clamp(1 - e.clientY / innerHeight * 2.2, -1, 1);
    moved = performance.now();
  }, { passive: true });

  const frame = (now) => {
    queued = false;
    const dt = Math.min(.05, (now - last) / 1000 || .016), gap = now - last;
    last = now;
    const H = innerHeight, y = scrollY, end = root.scrollHeight - H;
    const top = y < H, foot = y > end - H;
    if (!top && !foot) return;             // he is hidden behind a section: rest the GPU
    const awake = holding || now < burstUntil;

    // trade sharpness for smoothness on slower graphics
    if (gap < 200) {
      if (gap > 30) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = 0; }
      if (slow > 14 && quality > .34) { quality *= .8; slow = 0; return resize(); }
    }
    const t = calm ? 3 : (s.time += dt);
    if (!calm && now - moved > 3500) { gx = Math.sin(t * .5) * .65; gy = Math.sin(t * .37 + 1) * .35; }
    const ease = calm ? 1 : 1 - Math.exp(-dt * 5);
    if (!calm) { s.x += (gx - s.x) * ease; s.y += (gy - s.y) * ease; }
    s.rage = calm ? +awake : clamp(s.rage + (awake ? dt / 1.3 : -dt / 1.1), 0, 1);
    wake.style.setProperty('--rage', s.rage);
    document.body.classList.toggle('awake', s.rage > .55);

    const wide = innerWidth / H;
    const base = Math.max(6.1, 3.7 / wide);
    if (foot) {
      const k = clamp((y - (end - H)) / H, 0, 1);
      s.zoom = 2.2 + k * 1.1 + s.rage * .3;
      s.scale = Math.max(4.1, 3.1 / wide); s.oy = .62; s.ox = 0;
    } else {
      s.zoom = clamp(y / H, 0, 1) * 1.3 + s.rage * s.rage * 1.25;
      s.scale = base; s.oy = (base - 6.1) * .16 + .14 - s.rage * .12; s.ox = 0;
    }
    if (!calm) {
      if (s.rage > .3) { const j = s.rage * .022; s.ox += (Math.random() - .5) * j; s.oy += (Math.random() - .5) * j; }
      if (s.rage >= 1 && !charged) { charged = true; s.flash = 1; }
      if (s.rage < .5) charged = false;
      if (t > nextBolt) { s.flash = .55; nextBolt = t + 9 + Math.random() * 9; }
      s.flash *= Math.exp(-dt * 5);
      if (t > nextBlink + .22) nextBlink = t + 3 + Math.random() * 5;
      s.blink = t > nextBlink ? Math.max(.06, Math.abs((t - nextBlink) / .11 - 1)) : 1;
    }
    beast.draw({ ...s, time: t });
    if (!calm || now < burstUntil) queue();
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  redraw = queue;
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  resize();
}

/* ---------- his voice: synthesised, and only after you touch him ---------- */
let voice;
function growl(on) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!voice) {
    const c = new AC(), out = c.createGain(), lp = c.createBiquadFilter(), drive = c.createWaveShaper();
    out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 160;
    drive.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 256 - 1) * 5));
    for (const [f, d] of [[41, 0], [41.7, 6], [61.5, -8]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; g.gain.value = .28;
      o.connect(g).connect(drive); o.start();
    }
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (.5 + .5 * Math.sin(i / c.sampleRate * Math.PI * 46));
    const n = c.createBufferSource(), ng = c.createGain();
    n.buffer = buf; n.loop = true; ng.gain.value = .5; n.connect(ng).connect(drive); n.start();
    drive.connect(lp).connect(out).connect(c.destination);
    voice = { c, out, lp };
  }
  const { c, out, lp } = voice, t = c.currentTime;
  c.resume();
  for (const p of [out.gain, lp.frequency]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
  out.gain.linearRampToValueAtTime(on ? .3 : 0, t + (on ? 1.1 : .9));
  lp.frequency.exponentialRampToValueAtTime(on ? 900 : 120, t + (on ? 1.4 : .8));
}
let quiet;
const rouse = () => {
  if (holding) return;
  holding = true; burstUntil = performance.now() + 1700;
  clearTimeout(quiet); growl(true); redraw();
};
const settle = () => {
  if (!holding) return;
  holding = false;
  quiet = setTimeout(() => { growl(false); redraw(); }, Math.max(0, burstUntil - performance.now()));
};
wake.addEventListener('pointerdown', (e) => { if (e.button) return; try { wake.setPointerCapture(e.pointerId); } catch {} rouse(); });
for (const e of ['pointerup', 'pointercancel', 'blur']) wake.addEventListener(e, settle);
wake.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); rouse(); } });
wake.addEventListener('keyup', settle);
wake.addEventListener('click', (e) => { if (!e.detail) { rouse(); settle(); } });   // assistive tech
wake.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- the interrogation: demo samples from backend/app/services/ai_engine.py ---------- */
const F = 'FOUND', U = 'UNCERTAIN', M = 'MISSING';
const SUSPECTS = [
  ['Earbuds', '#cfd3d6', 'Apex Wireless ANC Earbuds', { Maker: ['Apex Electronics Pvt Ltd, Bengaluru', .96, F], Quantity: ['1 N (1 Pair)', .97, F], Price: ['₹999.00', .99, 'LIE'], Date: ['Imported: 04/2026', .93, F], Care: ['support@apextech.in', .95, F], Origin: ['Vietnam', .97, F] }, ['₹999 on the box. ₹1499 in the online listing.']],
  ['Detergent', '#5fa0d8', 'SunGlow Detergent Powder 1kg', { Maker: ['SunGlow Chemicals Pvt Ltd...', .65, U], Quantity: ['1 kg', .78, F], Price: ['₹135.00', .75, F], Date: ['Mfg: ??/2026', .55, U], Care: [null, .40, M], Origin: ['India', .70, F] }, ['No consumer care contact.', 'The month of manufacture cannot be read.', 'The maker’s name is cut short.'], true],
  ['Ghee', '#e9bd3c', 'Heritage Pure Cow Ghee 1L', { Maker: ['Heritage Dairy Products Ltd', .92, F], Quantity: ['1 L', .96, F], Price: ['₹650', .94, F], Date: ['Packed: 01/2026', .91, F], Care: [null, .85, M], Origin: [null, .87, M] }, ['No consumer care contact.', 'No country of origin.']],
  ['Rice', '#e5dabd', 'Royal Premium Basmati Rice 5kg', { Maker: ['Royal Agro Foods Ltd, Karnal, Haryana', .91, F], Quantity: ['5 kg', .96, F], Price: ['450', .85, U], Date: ['02/2026', .90, F], Care: ['0184-2223344', .88, F], Origin: ['India', .93, F] }, ['The price is a bare “450”. No currency, no word on taxes.']],
  ['Honey', '#dc8a2c', 'Organic Pure Wildflower Honey 250g', { Maker: ['Nectar Pure Organics, Dehradun', .92, F], Quantity: ['250 g', .95, F], Price: ['₹249.00 incl. of all taxes', .97, F], Date: ['Packed: 03/2026', .91, F], Care: [null, .88, M], Origin: ['India', .94, F] }, ['No consumer care contact.']],
  ['Biscuits', '#d79a55', 'NutriCrunch Whole Wheat Biscuits 500g', { Maker: ['NutriCrunch Foods India Pvt Ltd, Noida', .95, F], Quantity: ['500 g', .97, F], Price: ['₹99.00 (inclusive of all taxes)', .99, F], Date: ['Mfg Date: 04/2026', .93, F], Care: ['1800-111-2222', .92, F], Origin: ['India', .96, F] }, []],
];
const pack = $('pack'), verdict = $('verdict'), tabs = $('suspects');
let scan = 0, current = 0;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };

function interrogate(i) {
  const [, colour, name, facts, crimes, blurred] = SUSPECTS[i];
  const run = ++scan;
  current = i;
  [...tabs.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  pack.style.setProperty('--c', colour);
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
  verdict.replaceChildren(el('h3', 'Speak.'));

  const judge = () => {
    if (run !== scan) return;
    rows.forEach((r) => r.classList.add('seen'));
    verdict.className = 'verdict' + (crimes.length ? '' : ' clean');
    const list = el('ul');
    crimes.forEach((c) => list.append(el('li', c)));
    verdict.replaceChildren(el('h3', crimes.length ? 'Guilty' : 'Spared'), crimes.length ? list : el('p', 'Every declaration is there. This one may go.'));
  };
  if (calm) return judge();
  const h = pack.offsetHeight, t0 = performance.now(), dur = 1500;
  const step = (now) => {
    if (run !== scan) return;
    const k = Math.min(1, (now - t0) / dur), y = k * (h + 90);
    beam.style.transform = `translateY(${y - 90}px)`;
    rows.forEach((r) => { if (r.offsetTop < y) r.classList.add('seen'); });
    k < 1 ? requestAnimationFrame(step) : judge();
  };
  requestAnimationFrame(step);
  setTimeout(judge, dur + 400);
}
SUSPECTS.forEach(([label], i) => {
  const b = el('button', label); b.type = 'button'; b.onclick = () => interrogate(i); tabs.append(b);
});
interrogate(0);
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); interrogate(current); } }, { threshold: .5 }).observe(pack);

/* ---------- the ledger ---------- */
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
      a.append(el('b', r.name), el('span', r.description || KNOWN[r.name] || 'No description. He says nothing.'),
        el('i', [r.language, n && `${n} star${n > 1 ? 's' : ''}`].filter(Boolean).join(', ')));
      return a;
    }));
  })
  .catch(() => {});   // the entry already in the page stays

/* ---------- he notices when you look away ---------- */
const title = document.title;
addEventListener('visibilitychange', () => { document.title = document.hidden ? 'Come back.' : title; });
