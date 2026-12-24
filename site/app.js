import { Paper } from './sim.js';
import { PIGMENTS, SUBJECTS, compose } from './painter.js';

const $ = id => document.getElementById(id), MARGIN = .04, RATE = 4; // simulation steps per 1/60 s
function start(saved) {
  const small = Math.min(innerWidth, innerHeight) < 600, paper = new Paper($('paper'), small ? 810 : 1200);
  const css = K => `rgb(${K.map(k => Math.round(255 * Math.exp(-k)))})`;

  // ---- laying paint: a stroke is a chain of overlapping stamps ----
  const SPACE = .22;
  const lump = (x, y) => .5 + .25 * (Math.sin(x * 23 + Math.sin(y * 31) * 1.7) + Math.sin(y * 27 + 2 + Math.sin(x * 19) * 1.9));
  function dab(x, y, r, o, s = 1) { const n = SPACE * .62; s *= .62 + .76 * lump(x, y); paper.stamp(x, y, r, o.rough, o.water * n, o.water > .05 ? 1 : 0, o.blot * n * 1.6, o.paint.K.map(k => k * o.load * s * n), o.paint.g); }

  // ---- the painter ----
  let ops = [], at = 0, job = null, subject = saved.subject ?? 0, busy = false, held = false, quick = false, tip = null, total = 1, drying = 0;
  function paint(i, seed = Math.random() * 1e9 | 0) {
    subject = i; paper.clear(); paper.history.length && (paper.history.length = 0); ops = compose(SUBJECTS[i].id, seed); at = 0; job = null; busy = true; drying = 0; hold(false); total = 0; for (const o of ops) { total += o.dry ? o.dry * 1.5 : o.wait || 0; if (o.pts) for (let j = 1; j < o.pts.length; j++) total += Math.hypot(o.pts[j][0] - o.pts[j - 1][0], o.pts[j][1] - o.pts[j - 1][1]) / o.speed; o.t = total; } buttons();
  }
  function buttons() { [...$('subjects').children].forEach((b, i) => b.setAttribute('aria-pressed', busy && i === subject)); $('hold').disabled = $('fast').disabled = !busy; $('undo').disabled = busy || !paper.history.length; }
  function hold(h) { held = h; $('hold').textContent = h ? 'Continue' : 'Pause'; }
  const quiet = () => { job = null; tip = null; };
  function work(dt) { // seconds of painting time
    paper.evap = 1;
    while (busy && dt > 0) {
      if (!job) {
        const o = ops[at++]; if (!o) { busy = false; break; }
        $('bar').firstChild.style.width = 100 * o.t / total + '%';
        if (o.end) { busy = false; quiet(); $('say').textContent = 'Finished. Paint on it, or choose another picture.'; buttons(); return; }
        if (o.say) { $('say').textContent = o.say; continue; }
        job = { o, i: 0, d: 0, t: o.dry ? o.dry * 1.5 : o.wait || 0 };
        if (o.pts) { const [x, y] = o.pts[0]; const far = tip ? Math.hypot(x - tip[0], y - tip[1]) : .3; job.t = Math.min(.16, far * .35); job.from = tip || [x, y]; job.lead = job.t; }
      }
      const { o } = job;
      if (!o.pts) { if (o.dry) { paper.evap = 13; tip = null; } const u = Math.min(dt, job.t); job.t -= u; dt -= u; if (job.t <= 1e-6) job = null; continue; }
      if (job.t > 0) { const u = Math.min(dt, job.t); job.t -= u; dt -= u; const k = 1 - job.t / (job.lead || 1), [x, y] = o.pts[0]; tip = [job.from[0] + (x - job.from[0]) * k, job.from[1] + (y - job.from[1]) * k, 1]; if (job.t <= 1e-6) dab(x, y, o.r * o.pts[0][2], o, o.pts[0][3]); continue; }
      let go = dt * o.speed; dt = 0;
      while (go > 0) {
        const a = o.pts[job.i], b = o.pts[job.i + 1]; if (!b) { dt = go / o.speed; tip = [a[0], a[1], 0, o]; job = null; break; }
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, k = job.d / len, r = o.r * (a[2] + (b[2] - a[2]) * k), step = Math.max(.0004, r * SPACE);
        if (job.d + step > len) { job.over = (job.over || 0); const rest = len - job.d; go -= rest; job.i++; job.d = 0; job.miss = (job.miss || 0) + rest; if (job.miss >= step) { job.miss = 0; dab(b[0], b[1], o.r * b[2], o, b[3]); } continue; }
        job.d += step; go -= step; job.miss = 0; const t = job.d / len, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; dab(x, y, r, o, (a[3] ?? 1) + ((b[3] ?? 1) - (a[3] ?? 1)) * t); tip = [x, y, 0, o];
      }
    }
  }

  // ---- your brush ----
  let pig = 5, tool = 'paint', last = null, tilt = [0, 0], manualDry = 0;
  const mine = () => { const p = PIGMENTS[pig], v = +$('load').value / 100, w = +$('wet').value / 100; return { paint: tool === 'paint' ? p : { K: [0, 0, 0], g: 0 }, load: v, water: tool === 'sponge' ? 0 : tool === 'water' ? w * 1.4 : w, blot: tool === 'sponge' ? .8 : 0, rough: tool === 'paint' && w < .2 ? .75 - w * 2 : 0, r: +$('size').value / 1000 }; };
  const spot = e => { const r = $('paper').getBoundingClientRect(), H = r.height * (1 - 2 * MARGIN); return [(e.clientX - r.left - r.height * MARGIN) / H, (e.clientY - r.top - r.height * MARGIN) / H, e.pointerType === 'pen' ? .35 + e.pressure * 1.1 : 1]; };
  $('sheet').onpointerdown = e => { if (e.button) return; $('sheet').setPointerCapture(e.pointerId); if (busy) hold(true); paper.remember(); const p = spot(e), o = mine(); last = p; for (let i = 0; i < 4; i++) dab(p[0], p[1], o.r * p[2], o); tip = [...p, o]; buttons(); };
  $('sheet').onpointermove = e => { if (!last) return; const o = mine(); for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(v), step = Math.max(.0006, o.r * p[2] * SPACE); let d = Math.hypot(p[0] - last[0], p[1] - last[1]); while (d >= step) { const k = step / d; last = [last[0] + (p[0] - last[0]) * k, last[1] + (p[1] - last[1]) * k, p[2]]; dab(last[0], last[1], o.r * p[2], o); d -= step; } } tip = [...spot(e), o]; };
  $('sheet').onpointerup = $('sheet').onpointercancel = () => { last = null; if (!busy || held) tip = null; };
  $('wells').innerHTML = PIGMENTS.map(p => `<button aria-label="${p.name}" title="${p.name}" style="background:radial-gradient(circle at 42% 38%,${css(p.K.map(k => k * .55))},${css(p.K)} 62%,${css(p.K.map(k => k * 1.35))})"></button>`).join('');
  const choose = i => { pig = i; [...$('wells').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); $('pig').innerHTML = `${PIGMENTS[i].name}<span>${PIGMENTS[i].g >= .5 ? 'grainy' : 'smooth'}</span>`; };
  const use = t => { tool = t; $('tools').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); };
  [...$('wells').children].forEach((b, i) => { b.onclick = () => { choose(i); use('paint'); }; }); $('tools').onclick = e => e.target.dataset.t && use(e.target.dataset.t);
  $('subjects').innerHTML = SUBJECTS.map(s => `<button>${s.name}</button>`).join(''); [...$('subjects').children].forEach((b, i) => { b.onclick = () => paint(i); });
  $('hold').onclick = () => hold(!held); $('fast').onclick = () => { quick = !quick; $('fast').setAttribute('aria-pressed', quick); };
  $('undo').onclick = () => { paper.undo(); buttons(); }; $('dry').onclick = () => { manualDry = 1.6; };
  $('new').onclick = () => { busy = false; quiet(); paper.remember(); paper.clear(); $('say').textContent = 'A clean sheet. Choose a pigment and paint.'; $('bar').firstChild.style.width = 0; buttons(); };
  const setTilt = (x, y) => { const l = Math.max(1, Math.hypot(x, y)); tilt = [x / l, y / l]; if (Math.hypot(...tilt) < .15) tilt = [0, 0]; $('tilt').firstChild.style.transform = `translate(${tilt[0] * 30}px,${tilt[1] * 30}px)`; $('tilt').setAttribute('aria-valuetext', tilt[0] || tilt[1] ? `${Math.round(tilt[0] * 100)} right, ${Math.round(tilt[1] * 100)} down` : 'Flat'); };
  const aim = e => { const r = $('tilt').getBoundingClientRect(); setTilt((e.clientX - r.left - 46) / 34, (e.clientY - r.top - 46) / 34); };
  $('tilt').onpointerdown = e => { $('tilt').setPointerCapture(e.pointerId); aim(e); }; $('tilt').onpointermove = e => e.buttons && aim(e); $('tilt').ondblclick = () => setTilt(0, 0);
  $('tilt').onkeydown = e => { const d = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.25], ArrowDown: [0, .25] }[e.key]; if (d) { e.preventDefault(); setTilt(tilt[0] + d[0], tilt[1] + d[1]); } else if (e.key === 'Home') setTilt(0, 0); };
  addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !busy) { e.preventDefault(); $('undo').click(); } });

  // ---- frames ----
  let before = performance.now(), slow = 0, steps = RATE;
  function advance(n) { // n = sixtieths of a second
    paper.tilt = [tilt[0] * .3, -tilt[1] * .3];
    if (busy && !held) work(n / 60); else { paper.evap = manualDry > 0 ? 13 : 1; manualDry -= n / 60; }
    paper.step(steps);
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(50, now - before); before = now;
    slow = dt > 28 ? slow + 1 : Math.max(0, slow - 1); if (slow > 50 && steps > 2) { steps--; slow = 0; }
    for (let i = 0; i < (quick && busy ? 3 : 1); i++) advance(dt / 16.67);
    paper.draw(MARGIN);
    const b = $('brush'); b.style.opacity = tip ? 1 : 0;
    if (tip) { const H = $('paper').clientHeight, k = Math.max(.6, H / 760); b.style.transform = `translate(${(tip[0] * (1 - 2 * MARGIN) + MARGIN) * H}px,${(tip[1] * (1 - 2 * MARGIN) + MARGIN) * H}px) scale(${k})`; if (tip[3]) $('tip').setAttribute('fill', tip[3].blot ? '#d9c79a' : tip[3].paint.K.some(v => v) ? css(tip[3].paint.K.map(v => v * 1.2)) : '#9db4bd'); }
  }
  choose(5); use('paint'); paint(subject, saved.seed);
  requestAnimationFrame(frame);
  self.claude?.hot?.snapshot?.(() => ({ subject }));
  self.studio = { paper, paint, setTilt, finish(limit = 1e5) { let n = 0; while (busy && n++ < limit) { advance(1); if (n % 200 === 0) paper.gl.finish(); } return n; } };
  self.stats = () => ({ steps, busy, at, total });
}
const boot = saved => { try { start(saved || {}); } catch (e) { $('say').textContent = 'The paper could not start. ' + e.message; throw e; } };
if (self.claude?.hot?.ready) self.claude.hot.ready(boot); else boot(self.claude?.hot?.data);
