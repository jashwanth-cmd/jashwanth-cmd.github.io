// A crew of cursors builds the page in front of you: each one draws a selection box
// around a block, types or reveals what goes inside, and moves on as you scroll.
// They are theatre, named after the tools that really made this site and MetrologyAI.
const NAMES = ['React', 'Python', 'WebGL', 'TypeScript', 'Gemini', 'CSS', 'FastAPI', 'OpenCV', 'JavaScript', 'SQLAlchemy', 'HTML', 'Docker', 'ReportLab', 'GitHub'];
const INKS = [['#fff', '#000'], ['#000', '#fff'], ['#c8c8c8', '#000'], ['#4a4a4a', '#fff']];
const rand = (a, b) => a + Math.random() * (b - a);

export function hire({ special }) {
  const root = document.documentElement, layer = document.createElement('div');
  layer.id = 'agents'; layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const hl = window.Highlight && CSS.highlights ? new Highlight() : null;
  if (hl) CSS.highlights.set('untyped', hl);

  const make = (name, i) => {
    const e = document.createElement('div'), [t, k] = INKS[i % INKS.length];
    e.className = 'agent'; e.style.cssText = `--t:${t};--k:${k}`;
    e.innerHTML = '<svg viewBox="0 0 17 19"><path d="M1 1l4.6 16 3.3-6.6L16 8.6z" stroke-width="1.4" stroke-linejoin="round"/></svg><span></span>';
    e.lastChild.textContent = name; layer.append(e);
    return { e, x: rand(.1, .9) * innerWidth, y: rand(.15, .8) * innerHeight, vx: 0, vy: 0, tx: 0, ty: 0, next: 0, job: null };
  };
  const agents = NAMES.slice(0, innerWidth < 700 ? 8 : 14).map(make);

  // the visitor joins the crew
  let you = null;
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    addEventListener('pointermove', (ev) => {
      if (!you) { you = make('You', 0); you.e.firstChild.style.visibility = 'hidden'; }
      you.e.style.transform = `translate(${ev.clientX}px,${ev.clientY}px)`;
    }, { passive: true });
  }

  const queue = [];
  const t0 = performance.now();
  let on = true, raf = 0, last = 0;
  const finish = (j) => {
    j.el.classList.remove('typing'); j.el.classList.add('built');
    if (j.range) hl.delete(j.range);
    if (j.sp) j.sp(1);
    if (j.box) { j.box.style.opacity = 0; setTimeout(() => j.box.remove(), 320); }
    if (j.a) { j.a.job = null; j.a.next = performance.now() + 350; }
    j.done = true;
  };
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) {
      io.unobserve(e.target);
      queue.push({ el: e.target, at: performance.now(), sp: special[e.target.dataset.b] });
    }
    wake();
  }, { rootMargin: '0px 0px -7% 0px' });

  const begin = (j, a, now) => {
    j.a = a; a.job = j; j.t = now; j.phase = 0;
    j.box = document.createElement('div'); j.box.className = 'box'; j.box.hidden = true;
    j.label = document.createElement('b'); j.box.append(j.label); layer.append(j.box);
  };
  const type = (j) => {                     // hide the not-yet-typed text without touching the page
    j.nodes = []; j.len = 0;
    const w = document.createTreeWalker(j.el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { j.nodes.push([w.currentNode, j.len]); j.len += w.currentNode.data.length; }
    j.dur = Math.min(1100, Math.max(260, j.len * 26));
    if (hl && j.nodes.length) { j.range = new Range(); j.range.selectNodeContents(j.el); hl.add(j.range); }
  };
  const work = (a, j, now) => {
    const r = j.el.getBoundingClientRect(), pad = 5;
    if (r.bottom < -40 || r.top > innerHeight + 40) return finish(j);
    const L = Math.max(4, r.left - pad), T = r.top - pad, W = Math.min(innerWidth - 4, r.right + pad) - L, H = r.height + pad * 2, t = now - j.t;
    let k = 1;
    if (j.phase === 0) {
      a.tx = L; a.ty = T;
      if (Math.hypot(a.x - L, a.y - T) < 16 || t > 800) { j.phase = 1; j.t = now; j.box.hidden = false; }
      return;
    }
    if (j.phase === 1) {
      k = Math.min(1, t / 380); k = 1 - (1 - k) ** 3;
      a.x = a.tx = L + W * k; a.y = a.ty = T + H * k; a.vx = a.vy = 0;
      if (t > 420 && (!j.sp?.wait?.() || t > 9000)) {
        j.phase = 2; j.t = now;
        if (j.sp) j.dur = j.el.dataset.b === 'skull' ? 1700 : 800;
        else if (j.el.dataset.b === 'box') { j.dur = 420; j.el.classList.add('built'); }
        else { type(j); j.el.classList.add('typing'); }
      }
    } else {
      const p = Math.min(1, t / j.dur);
      if (j.sp) { j.sp(p); a.tx = L + W * (j.el.dataset.b === 'word' ? p : 1); a.ty = j.el.dataset.b === 'word' ? T + H * .7 : T + H * (1 - p); }
      else if (j.range && p < 1) {
        const at = Math.floor(p * j.len);
        let n = j.nodes[0]; for (const m of j.nodes) if (m[1] <= at) n = m;
        j.range.setStart(n[0], Math.min(at - n[1], n[0].data.length));
        const c = new Range(); c.setStart(n[0], Math.min(at - n[1], n[0].data.length)); c.collapse(true);
        const q = c.getBoundingClientRect();
        if (q.height) { a.tx = q.left + 3; a.ty = q.top + q.height * .75; }
      }
      if (p >= 1) return finish(j);
    }
    j.box.style.cssText = `width:${W * k}px;height:${H * k}px;transform:translate(${L}px,${T}px)`;
    j.label.textContent = `${j.el.dataset.n || 'Block'} ${Math.round(W * k)} × ${Math.round(H * k)}`;
  };
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    for (let i = 0; i < queue.length;) {
      const j = queue[i];
      let best = null, bd = 1e9; const r = j.el.getBoundingClientRect();
      for (const a of agents) if (!a.job) { const d = Math.hypot(a.x - r.left, a.y - r.top); if (d < bd) { bd = d; best = a; } }
      if (best) { begin(j, best, now); queue.splice(i, 1); }
      else if (now - j.at > 1400) { finish(j); queue.splice(i, 1); }   // never keep a reader waiting
      else i++;
    }
    for (const a of agents) {
      if (a.job) work(a, a.job, now);
      else if (now > a.next) {
        // off duty: a few stroll the margins, the rest wait offstage so the page stays readable
        const i = agents.indexOf(a), stroll = i < (innerWidth < 700 ? 2 : 5) || now - t0 < 900, side = Math.random() < .5;
        a.tx = stroll ? (Math.random() < .25 ? rand(.1, .85) : side ? rand(0, .012) : rand(.9, .94)) * innerWidth : side ? -130 : innerWidth + 30;
        a.ty = rand(.12, .88) * innerHeight; a.next = now + rand(1600, 4200);
      }
      const stiff = a.job ? 120 : 9, damp = a.job ? 20 : 5;
      a.vx += ((a.tx - a.x) * stiff - a.vx * damp) * dt; a.vy += ((a.ty - a.y) * stiff - a.vy * damp) * dt;
      a.x += a.vx * dt; a.y += a.vy * dt;
      a.e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`;
    }
    if (on) wake();
  };
  const wake = () => { if (on && !raf) raf = requestAnimationFrame(tick); };

  const blocks = [...document.querySelectorAll('[data-b]')];
  const all = () => {
    io.disconnect(); queue.length = 0;
    for (const a of agents) if (a.job) finish(a.job);
    for (const b of blocks) if (!b.classList.contains('built')) { b.classList.add('built'); special[b.dataset.b]?.(1); }
  };
  document.fonts.ready.then(() => { if (on) blocks.forEach((b) => io.observe(b)); });
  addEventListener('beforeprint', all);
  return {
    toggle() { on = !on; root.classList.toggle('off', !on); if (on) wake(); else all(); return on; },
  };
}
