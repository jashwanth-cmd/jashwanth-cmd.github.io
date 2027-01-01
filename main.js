import { hire } from './crew.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the name: a light crosses the letters, and the floor mirrors them ---------- */
const name = $('name'), title = name.firstChild, light = $('light');
const special = {};
let lit = false;

if (root.classList.contains('live')) {
  const text = title.firstChild, range = document.createRange();
  let shown = -1;
  // clip the two children, never the block itself: a fully clipped block counts as off screen and would not be built
  const clip = (v) => { for (const c of name.children) c.style.clipPath = v; };
  special.word = (p) => {                    // one letter at a time
    const n = Math.round(p * text.length);
    if (n === shown) return;
    shown = n;
    if (n === text.length) return clip('');
    const box = name.getBoundingClientRect();
    range.setStart(text, 0); range.setEnd(text, n);
    const edge = n ? range.getBoundingClientRect().right - box.left : 0;
    clip(`inset(-10% ${box.width - edge}px -10% -10%)`);
  };
  special.word(0);
}
if (!calm) {
  let gx = .3, gy = .3, x = -.3, y = .4, moved = -1e9, last = 0, raf = 0, seen = true;
  addEventListener('pointermove', (e) => {
    const r = title.getBoundingClientRect();
    gx = clamp((e.clientX - r.left) / r.width, -.1, 1.1); gy = clamp((e.clientY - r.top) / r.height, -.3, 1.3);
    moved = performance.now();
  }, { passive: true });
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (now - moved > 3000) { gx = .5 + Math.sin(now / 1900) * .55; gy = .35 + Math.sin(now / 2700) * .4; }
    const k = 1 - Math.exp(-dt * 4);
    x += (gx - x) * k; y += (gy - y) * k;
    name.style.setProperty('--x', (x * 100).toFixed(2) + '%');
    name.style.setProperty('--y', (y * 100).toFixed(2) + '%');
    if (seen) raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(frame); }).observe(name);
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
  if (lit) chord();
  const turn = () => {
    light.setAttribute('aria-pressed', lit); light.textContent = lit ? 'Lights off' : 'Lights on';
    document.body.classList.toggle('glory', lit);
    document.querySelector('meta[name=theme-color]').content = lit ? '#ffffff' : '#000000';
  };
  if (calm || !document.startViewTransition) return turn();
  // the new colour spreads across the page from the switch itself
  const r = light.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), y);
  root.classList.add('turning');
  const v = document.startViewTransition(turn);
  v.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 900, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  v.finished.finally(() => root.classList.remove('turning'));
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
