import { unveil } from './skull.js';
import { hire } from './crew.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the skull ---------- */
const canvas = $('skull');
const jewel = unveil(canvas);
const light = $('light');
let lit = false, onstage = true, redraw = () => {};
const special = {};
root.classList.add(jewel ? 'gl' : 'nogl');

if (!jewel) canvas.hidden = true;
else {
  const s = { x: 0, y: 0, glory: 0, zoom: 0, time: 3, scale: 3.55, elev: .1, turn: -.2, nod: 0, bob: 0, ox: 0, oy: 0, rise: 9, title: [0, 1, 0] };
  let gx = 0, gy = 0, moved = -1e9, quality = Math.min(2, Math.max(1, devicePixelRatio || 1)), last = 0, slow = 0, queued = false;
  const resize = () => {
    const w = innerWidth, h = innerHeight, q = Math.min(quality, Math.sqrt(2.4e6 / (w * h)));
    jewel.size(w * q, h * q);
    paint();
    if (shown) jewel.draw(shown);          // resizing wipes the canvas: redraw at once, or it blinks
    queue();
  };
  // letter the title onto a canvas, exactly where the page lays it out
  const word = $('word'), sheet = document.createElement('canvas'), pen = sheet.getContext('2d');
  let best = 0, calmFor = 0, drops = 0, shown = null, letters = 99, band = [1, 0];
  const paint = () => {
    const W = innerWidth, H = innerHeight, q = Math.min(1, 2048 / Math.max(W, H)), cs = getComputedStyle(word);
    const r = word.getBoundingClientRect(), size = parseFloat(cs.fontSize), text = word.textContent.toUpperCase();
    sheet.width = W * q; sheet.height = H * q;
    pen.fillStyle = '#000'; pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.fillStyle = '#fff'; pen.font = `${size * q}px Anton, Impact, sans-serif`; pen.textBaseline = 'alphabetic';
    const m = pen.measureText(text), x = (W * q - m.width) / 2, top = r.top + scrollY, base = (top + r.height / 2) * q + m.actualBoundingBoxAscent / 2;
    pen.fillText(text.slice(0, letters), x, base);
    band = [1 - (base - m.actualBoundingBoxAscent * .55) / sheet.height, 1 - (base + m.actualBoundingBoxAscent * .12) / sheet.height];
    jewel.title(sheet);
  };
  document.fonts.load('40px Anton').then(() => { paint(); queue(); });
  if (root.classList.contains('live')) {
    letters = 0; s.rise = -1;
    special.word = (p) => { const n = Math.round(p * 9); if (n !== letters) { letters = n; paint(); queue(); } };
    special.skull = (p) => { s.rise = p >= 1 ? 9 : p * 3; queue(); };
    special.skull.wait = () => !jewel.loaded && !canvas.hidden;      // the skull has to arrive before it can be built
  }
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
    onstage = top || foot;
    if (!onstage) return;                  // hidden behind a section: rest the GPU

    // sustained dropped frames: trade a little sharpness. Long gaps are a throttled tab, not a slow GPU.
    if (gap > 24 && gap < 90) { if (++slow > 24 && quality > .75) { best = Math.max(best, quality); quality = Math.max(.75, quality * .85); slow = 0; calmFor = 0; drops++; return resize(); } }
    else if (gap <= 24) {
      slow = Math.max(0, slow - .25);
      // a passing hiccup: after 5 smooth seconds, step back up (but stop trying if it keeps failing)
      if (quality < best && drops < 4 && ++calmFor > 300) { quality = best; calmFor = 0; return resize(); }
    }
    if (!calm) {
      s.time += dt;
      if (now - moved > 4000) { gx = Math.sin(s.time * .35) * .6; gy = Math.sin(s.time * .27) * .3; }
      const k = 1 - Math.exp(-dt * 3.5);
      s.x += (gx - s.x) * k; s.y += (gy - s.y) * k;
      // its gaze follows the cursor, with a slow breath of its own
      s.turn = -.3 + s.x * .65 + Math.sin(s.time * .4) * .07; s.nod = -s.y * .16 + Math.sin(s.time * .6) * .02;
      s.bob = Math.sin(s.time * .9) * .035;       // it floats
    }
    s.glory = calm ? +lit : clamp(s.glory + (lit ? dt / .9 : -dt / 1.1), 0, 1);

    const wide = innerWidth / H, tall = clamp((1.3 - wide) / .7, 0, 1);
    s.title = foot ? [2, 1, 0] : [y / H, band[0], band[1]];
    if (foot) {
      const k = clamp((y - (end - H)) / H, 0, 1);
      s.elev = .06; s.zoom = k * .8;
      s.scale = Math.max(3.05, 2.6 / wide); s.oy = -.22 + tall * .95; s.ox = (1 - tall) * wide * .70;
    } else {
      const k = clamp(y / H, 0, 1);
      s.elev = .10 + k * .25; s.zoom = k * 1.2 + s.glory * .25;
      s.scale = Math.max(4.15, 3.45 / wide); s.oy = -.50 + tall * 2.10; s.ox = (1 - tall) * wide * .53;
    }
    const e = s.glory * s.glory * (3 - 2 * s.glory);
    jewel.draw(shown = { ...s, glory: e });
    if (!calm) queue();
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  redraw = queue;
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  resize();
  // once the skull is here, ask the GPU how long a frame really takes and pick a size it can hold
  jewel.ready.then(() => {
    const cost = jewel.time({ ...s, rise: 9 });
    if (cost > 14) { quality = Math.max(.7, Math.min(quality, canvas.width / innerWidth) * Math.sqrt(14 / cost)); resize(); }
    queue();
  }).catch(() => { canvas.hidden = true; root.classList.replace('gl', 'nogl'); });
}

/* ---------- the lights: the whole site turns from black to white, on a low chord ---------- */
let organ;
function chord() {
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
  out.gain.linearRampToValueAtTime(.2, t + .7); out.gain.linearRampToValueAtTime(0, t + 2.8);
}
light.onclick = () => {
  lit = !lit;
  light.setAttribute('aria-pressed', lit); light.textContent = lit ? 'Lights off' : 'Lights on';
  if (lit) chord();
  setTimeout(() => {
    document.body.classList.toggle('glory', lit);
    document.querySelector('meta[name=theme-color]').content = lit ? '#ffffff' : '#000000';
  }, jewel && !calm && onstage ? 380 : 0);
  redraw();
};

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
  verdict.classList.add('wait');
  verdict.replaceChildren(el('h3', 'Hearing'));

  const judge = () => {
    if (run !== scan) return;
    rows.forEach((r) => r.classList.add('seen'));
    verdict.classList.remove('wait');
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

/* ---------- the reel and the crew ---------- */
if (!calm) $('reel').append(...[...$('reel').children].map((n) => n.cloneNode(true)));
if (root.classList.contains('live')) {
  window.hired = true;
  const crew = hire({ special });
  const b = $('crew');
  b.onclick = () => { const on = crew.toggle(); b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? "Agents live" : "Agents off"; };
} else $('crew').hidden = true;
