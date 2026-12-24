// Pigments, and the four subjects as lists of brush strokes. Paper is 1.5 wide and 1 high, y down.
export const PIGMENTS = [ // optical density at full strength for red, green, blue light; how much the grains settle in the paper
  { id: 'lemon', name: 'Lemon yellow', K: [.02, .2, 2.3], g: .1 }, { id: 'ochre', name: 'Yellow ochre', K: [.3, .75, 2.1], g: .5 },
  { id: 'scarlet', name: 'Scarlet', K: [.06, 2.0, 2.2], g: .1 }, { id: 'rose', name: 'Rose', K: [.14, 2.0, .85], g: .05 },
  { id: 'sienna', name: 'Burnt sienna', K: [.65, 1.65, 2.4], g: .7 }, { id: 'ultra', name: 'Ultramarine', K: [2.5, 1.65, .32], g: .9 },
  { id: 'cerulean', name: 'Cerulean', K: [2.1, .7, .22], g: .8 }, { id: 'sap', name: 'Sap green', K: [1.7, .75, 1.95], g: .3 },
  { id: 'indigo', name: 'Indigo', K: [2.6, 2.0, 1.2], g: .25 }, { id: 'sepia', name: 'Sepia', K: [1.95, 2.15, 2.4], g: .5 },
];
const BY = Object.fromEntries(PIGMENTS.map(p => [p.id, p]));
export const blend = parts => { const K = [0, 0, 0]; let g = 0, sum = 0; for (const [id, a] of Object.entries(parts)) { BY[id].K.forEach((v, i) => { K[i] += v * a; }); g += BY[id].g * a; sum += a; } return { K, g: sum ? g / sum : 0 }; };

export const SUBJECTS = [{ id: 'lake', name: 'Mountain lake' }, { id: 'harbour', name: 'Evening sea' }, { id: 'poppies', name: 'Poppies' }, { id: 'winter', name: 'Winter moon' }];

export function compose(id, seed) {
  let s = seed >>> 0 || 1; const rnd = (a = 1, b) => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 >>> 0; const v = ((s ^ s >>> 13) >>> 0) / 4294967296; return b === undefined ? v * a : a + v * (b - a); };
  const ops = [], say = t => ops.push({ say: t }), dry = (t = 1) => ops.push({ dry: t }), wait = t => ops.push({ wait: t });
  // water: film depth; load: pigment strength; rough: dry-brush threshold; blot: 0..1 lifts paint
  const stroke = (pts, r, paint, o = {}) => ops.push({ pts, r, paint: paint ? blend(paint) : { K: [0, 0, 0], g: 0 }, water: .5, load: 1, rough: 0, blot: 0, speed: 1.7, ...o, load: (o.load ?? 1) * .62 });
  const EDGE = .035;
  const wave = (n, amp, f = 1) => { const p = Array.from({ length: n }, () => [rnd(6.28), rnd(.7, 1.3)]); return x => p.reduce((a, [ph, k], i) => a + Math.sin(x * f * k * 2 ** i * 2.1 + ph) * amp / 1.75 ** i, 0); };
  const line = (x0, y0, x1, y1, n = 12, wob = 0) => { const w = wave(3, wob, 3); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + w(t * 2), 1]; }); };
  const band = (y0, y1, r, paint, o = {}) => { const pts = []; let d = rnd() < .5; for (let y = y0; y <= y1 + 1e-6; y += r * 1.25) { const t = (y - y0) / Math.max(1e-6, y1 - y0), [p, q] = o.ramp || [1, 1], l = line(EDGE + r + rnd(.045), y, 1.5 - EDGE - r - rnd(.045), y + rnd(-.012, .012), 10, o.wob ?? .006).map(v => [...v, p + (q - p) * t]); pts.push(...(d ? l : l.reverse())); d = !d; } stroke(pts, r, paint, { speed: 3.4, ...o }); };
  // a mountain or hill: draw the ridge with a small brush, then pull the paint down and fade it with clean water
  function ridge(f, depth, paint, load, o = {}) {
    const x0 = o.x0 ?? EDGE + rnd(.01, .04), x1 = o.x1 ?? 1.5 - EDGE - rnd(.01, .04), step = .006, top = []; for (let x = x0; x <= x1; x += step) top.push([x, f(x) + .007, rnd(.7, 1.15)]);
    stroke(top, .0085, paint, { load: load * .8, water: .4, speed: 1.9 });
    const layers = 4; for (let k = 0; k < layers; k++) { const r = depth / layers * .72, y = k * depth / layers + r * .95, pts = []; for (let x = x0; x <= x1; x += .02) pts.push([x, f(x) + y + rnd(-.004, .004), 1]); if (k % 2) pts.reverse(); stroke(pts, r, paint, { load: load * (1 - k / layers) ** 1.3 * .82, water: .42 + k * .05, speed: 2.8 }); }
  }
  function pine(x, base, h, paint, load, lean = 0) {
    stroke([[x, base, .9], [x + lean * .5, base - h * .5, .7], [x + lean, base - h, .35]], Math.max(.0022, h * .012), paint, { load, water: .32, speed: 1.2 });
    const n = Math.max(7, Math.round(12 + h * 34));
    for (const side of [-1, 1]) { const pts = []; for (let i = 0; i < n; i++) { const t = (i + rnd(.2, .8)) / n, w = h * (.012 + .17 * t ** .8) * rnd(.5, 1.12), y = base - h * (1 - t * .92), cx = x + lean * (1 - t); pts.push([cx, y, .8], [cx + side * w * .55, y + w * .16, 1.1], [cx + side * w, y + w * .4, .3], [cx + side * w * .4, y + w * .3, .8]); } stroke(pts, h * .0115 + .0012, paint, { load, water: .3, speed: .55 + h * 1.9 }); }
  }
  const birds = (x, y, n, sc, paint) => { for (let i = 0; i < n; i++) { const bx = x + rnd(-.12, .12), by = y + rnd(-.05, .05), w = sc * rnd(.7, 1.2); stroke([[bx - w, by - w * .35, .5], [bx - w * .4, by - w * .5, 1], [bx, by, .9], [bx + w * .45, by - w * .55, 1], [bx + w, by - w * .3, .4]], .0026, paint, { load: 1.1, water: .25, speed: .45 }); } };

  if (id === 'lake') {
    const H = rnd(.55, .6), warm = rnd() < .5 ? { rose: .3, ochre: .22 } : { scarlet: .16, lemon: .28 };
    say('Clean water first, so that the sky has soft edges'); band(.07, H, .07, null, { water: .42 });
    say('A cool sky into the wet paper'); band(.08, .36, .055, { ultra: .5, cerulean: .4 }, { water: .26, load: .62, ramp: [1, .12] });
    say('Warm light above the horizon'); band(.34, H, .05, warm, { water: .24, load: .85, ramp: [.15, 1] });
    say('Lift clouds with a dry sponge'); for (let i = 0; i < 4; i++) { const x = rnd(.1, 1.3), y = rnd(.12, .32), w = rnd(.12, .26); stroke(line(x, y, x + w, y - rnd(.01), 8, .012), rnd(.018, .034), null, { blot: .4, water: 0, speed: .5 }); }
    dry(1);
    const m = (y, a, f, sharp) => { const w = wave(5, a, f), u = wave(4, sharp, f * 6); return x => y + w(x) - Math.abs(u(x)) * 1.2; };
    say('Far mountains, thin paint'); ridge(m(H - .19, .05, 1.5, .02), .19, { ultra: .5, rose: .16, cerulean: .2 }, .5); dry(.8);
    say('Nearer mountains, stronger paint'); ridge(m(H - .115, .035, 2.1, .014), .13, { ultra: .5, indigo: .3, rose: .08 }, .75); dry(.8);
    say('A forest on the far shore'); const shore = m(H - .035, .012, 2.5, .003); for (let x = .075; x < 1.43; x += rnd(.012, .03)) pine(x, shore(x) + .02, rnd(.035, .09), { indigo: .5, sap: .45 }, 1); ridge(shore, .04, { indigo: .4, sap: .5 }, .9); dry(.7);
    say('The lake: one wet wash that repeats the sky'); band(H + .05, .93, .05, { cerulean: .4, ultra: .35 }, { water: .5, load: .75, ramp: [.2, 1] }); band(H + .05, H + .17, .035, warm, { water: .2, load: .5, ramp: [1, .3] });
    say('Reflections, painted while the lake is wet'); for (let x = .08; x < 1.42; x += rnd(.022, .05)) { const l = rnd(.07, .17); stroke([[x, H + .02, 1], [x + rnd(-.004, .004), H + .02 + l * .6, .8], [x, H + .02 + l, .35]], rnd(.011, .018), { indigo: .5, sap: .4 }, { load: .62, water: .16, speed: 1.1 }); }
    band(.84, .93, .045, { indigo: .4, ultra: .4 }, { water: .18, load: .6, ramp: [.3, 1] }); wait(1.6);
    say('Wipe out some light on the water'); for (let i = 0; i < 7; i++) { const x = rnd(.1, 1.1), y = rnd(H + .1, .9); stroke(line(x, y, x + rnd(.1, .35), y, 6, .001), rnd(.002, .004), null, { blot: .7, water: 0, speed: 1.2 }); }
    dry(1);
    say('Dark pines close to us'); const left = rnd() < .5, X = v => left ? v : 1.5 - v, dark = { indigo: .6, sap: .75, sienna: .15 };
    const bank = []; for (let x = .06; x < .72; x += .012) bank.push([X(x), .955 - .1 * Math.max(0, 1 - x / .72) ** .7 + rnd(-.004, .004), 1]); stroke(bank, .02, dark, { load: 1, water: .4, speed: 1.4 }); stroke(bank.map(([x, y]) => [x, Math.min(.94, y + .035), 1]), .026, { sap: .6, sienna: .4, indigo: .2 }, { load: .9, water: .4, speed: 1.6 });
    for (const [x, h] of [[.13, .66], [.225, .44], [.31, .53], [.385, .27], [.45, .19], [.53, .12]]) pine(X(x + rnd(-.012, .012)), .875 + x * .1, h * rnd(.92, 1.08), dark, 1.35, rnd(-.008, .008));
    say('A small red boat'); const bx = X(rnd(.92, 1.1)), by = H + .17; stroke([[bx - .034, by - .004, .5], [bx - .02, by + .004, 1], [bx + .02, by + .004, 1], [bx + .036, by - .005, .5]], .0062, { scarlet: 1.1 }, { load: 1.7, water: .3, speed: .3 }); stroke([[bx - .002, by - .006, 1], [bx - .001, by - .022, .7]], .0042, { sepia: 1 }, { water: .25, speed: .2 }); stroke(line(bx - .025, by + .02, bx + .025, by + .021, 5, .001), .0035, { scarlet: .5, indigo: .3 }, { load: .7, water: .2, speed: .3 });
    birds(X(.95), .2, 5, .013, { sepia: 1 });
  }

  if (id === 'harbour') {
    const H = .56, sx = rnd(.5, 1.0), sy = H - rnd(.1, .15);
    say('Wet the whole sheet'); band(.08, .94, .07, null, { water: .42 });
    say('Yellow light around the sun'); band(.26, H + .02, .05, { lemon: .6, ochre: .2 }, { water: .24, load: .62, ramp: [.35, 1] }); band(H + .06, .74, .045, { lemon: .4, scarlet: .12 }, { water: .2, load: .6, ramp: [1, .4] });
    say('Orange and rose run into it'); band(.17, .42, .05, { scarlet: .4, rose: .3 }, { water: .22, load: .62, ramp: [1, .1] }); band(.66, .84, .045, { scarlet: .25, rose: .35 }, { water: .18, load: .55, ramp: [.3, 1] });
    say('Violet at the top and in the deep water'); band(.08, .26, .05, { ultra: .6, rose: .4 }, { water: .26, load: .8, ramp: [1, .1] }); band(.76, .93, .045, { ultra: .7, rose: .4 }, { water: .26, load: .95, ramp: [.15, 1] });
    say('Clouds, wet in wet'); for (let i = 0; i < 6; i++) { const x = rnd(.08, .95), y = rnd(.13, .33), w = rnd(.2, .42); for (let k = 0; k < 3; k++) stroke(line(x + rnd(.1), y + k * .011, x + w - rnd(.12), y + k * .011, 10, .005), rnd(.009, .02), { ultra: .5, rose: .45, sienna: .2 }, { water: .1, load: .36, speed: 1 }); }
    say('Lift the sun'); stroke(Array.from({ length: 26 }, (_, i) => [sx + Math.cos(i * .8) * .0012 * i * .5, sy + Math.sin(i * .8) * .0012 * i * .5, 1]), .034, null, { blot: .5, water: 0, speed: .12 }); wait(1); stroke([[sx, sy, 1], [sx + .003, sy, 1], [sx, sy + .002, 1]], .033, null, { blot: .9, water: 0, speed: .02 });
    dry(1);
    say('Distant headlands'); const w1 = wave(4, .016, 2.6), dir = rnd() < .5; const land = (reach, y, a) => x => { const t = dir ? x / reach : (1.5 - x) / reach; return H + .004 - Math.max(0, 1 - t) ** .6 * y + w1(x * a) * Math.max(0, 1 - t); };
    ridge(land(1.0, .1, 1), .05, { ultra: .5, rose: .4 }, .6, dir ? { x1: .98 } : { x0: .52 }); dry(.7); ridge(land(.55, .085, 2), .045, { indigo: .5, rose: .3 }, .95, dir ? { x1: .53 } : { x0: .97 }); dry(.7);
    say('Waves with a nearly dry brush'); for (let i = 0; i < 60; i++) { const t = (i / 60) ** 1.25, y = H + .02 + t * .36, w = rnd(.05, .16) * (1 + t * 1.6), x = rnd(.05, 1.42 - w); if (Math.abs(x + w / 2 - sx) < .05 + t * .1 && rnd() < .75) continue; stroke(line(x, y, x + w, y + rnd(-.003, .003), 8, .002 + t * .003), .0022 + t * .008, t > .5 ? { ultra: .7, rose: .3, indigo: .3 } : { ultra: .5, rose: .4 }, { load: .55 + t * .35, water: .16, rough: rnd(.3, .5), speed: 2 }); }
    dry(.6);
    say('Boats against the light'); const boat = (x, y, k) => { const d = { sepia: .75, indigo: .8 }; stroke([[x - .062 * k, y - .012 * k, .45], [x - .045 * k, y, .9], [x, y + .004 * k, 1], [x + .042 * k, y, .9], [x + .066 * k, y - .016 * k, .35]], .0105 * k, d, { water: .36, speed: .4 }); stroke([[x + .004 * k, y, 1], [x + .006 * k, y - .2 * k, .6]], .0024 * k + .0006, d, { water: .25, speed: .5 });
      const sail = (a, b, h, p, l) => { const E = [[a, 0], [.01, h], [b, 0], [a, 0]].map(([u, v]) => [x + u * k, y - (v + .022) * k, 1]); stroke(E, .0026 * k + .0006, p, { load: l * .8, water: .34, speed: .7 }); const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push([x + (a * t + .012 * (1 - t)) * k, y - (h * (1 - t) + .022) * k, .5], [x + (b * t + .012 * (1 - t)) * k, y - (h * (1 - t) + .022) * k, .5]); } stroke(pts, .0042 * k, p, { load: l * .72, water: .36, speed: 1.4 }); }; sail(.012, .066, .17, { sienna: .7, scarlet: .35 }, 1.1); sail(-.05, .001, .14, { sienna: .5, rose: .3, ultra: .2 }, .8);
      for (let i = 0; i < 9; i++) { const yy = y + (.022 + i * .016) * k, w = .05 * k * (1 - i / 12) * rnd(.5, 1.1), c = x + rnd(-.01, .01) * k; stroke(line(c - w, yy, c + w, yy + .001, 5, .002), .0032 * k, i > 1 && rnd() < .5 ? { sienna: .8, rose: .3 } : d, { load: .8 - i * .05, water: .22, speed: .9 }); } };
    const bx = sx + (sx > .75 ? -.36 : .36); boat(bx, H + .17, 1.45); boat(sx + (sx > .75 ? .2 : -.2), H + .045, .5); boat(sx + (sx > .75 ? .33 : -.31), H + .03, .34); birds(bx - .05, .24, 6, .015, { sepia: 1, indigo: .3 });
  }

  if (id === 'poppies') {
    say('Wet the paper unevenly'); band(.09, .92, .08, null, { water: .45 });
    say('Drop in soft greens and yellows'); for (let i = 0; i < 8; i++) { const y = .3 + i * .078, x = rnd(.1, .5); stroke(line(x, y, x + rnd(.5, .9), y + rnd(-.05, .05), 10, .03), rnd(.05, .075), i < 3 ? { lemon: .4, cerulean: .2 } : { sap: .45, lemon: .4 }, { load: .22 + i * .05, water: .3, speed: 2.4 }); }
    for (let i = 0; i < 58; i++) { const y = .13 + .78 * rnd() ** .65, x = rnd(.1, 1.4), r = rnd(.025, .07); stroke([[x, y, 1], [x + rnd(-.05, .05), y + rnd(-.02, .05), .9]], r, [{ lemon: .5, sap: .2 }, { sap: .5, lemon: .2 }, { cerulean: .4, lemon: .12 }, { sap: .4, ultra: .25 }][rnd(4) | 0], { load: .4 + y * .75, water: .26, speed: .5 }); }
    say('Far poppies, out of focus'); for (let i = 0; i < 12; i++) { const x = rnd(.1, 1.4), y = rnd(.24, .52); stroke([[x, y, 1], [x + .012, y + .003, .8]], rnd(.014, .026), { scarlet: .7, rose: .15 }, { load: 1, water: .16, speed: .15 }); }
    say('Clean water makes blooms'); for (let i = 0; i < 9; i++) { const x = rnd(1.5), y = rnd(.05, .95); stroke([[x, y, 1], [x + .004, y, 1]], rnd(.008, .018), null, { water: 1.1, speed: .03 }); }
    wait(1.2); dry(1);
    const heads = []; for (const [x, y, k] of [[.36, .36, 1.12], [.86, .27, 1.3], [1.19, .47, .95], [.61, .57, .8], [.15, .6, .68], [1.4, .27, .62], [1.0, .67, .58]]) heads.push([x + rnd(-.05, .05), y + rnd(-.035, .035), k * rnd(.92, 1.08)]);
    say('Stems and grass'); const stem = { sap: .8, indigo: .25 };
    for (const [x, y, k] of heads) { const b = Math.max(.1, Math.min(1.4, x + rnd(-.13, .13))), rootY = rnd(.88, .93), pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([x + (b - x) * t * t + Math.sin(t * 3) * .012, y + .03 * k + (rootY - y) * t, .8 + t * .5]); } stroke(pts, .0042 * k + .001, stem, { load: .95, water: .3, speed: .9 }); }
    for (let i = 0; i < 44; i++) { const x = rnd(.08, 1.42), b = rnd(.88, .955), h = rnd(.12, .42), l = rnd(-.1, .1); stroke([[x, b, .7], [x + l * .12, b - h * .25, 1.2], [x + l * .4, b - h * .6, .9], [x + l, b - h, .25]], rnd(.003, .0065), [{ sap: .7, indigo: .2 }, { sap: .6, lemon: .35 }, { sap: .5, sienna: .25 }][rnd(3) | 0], { load: rnd(.45, .95), water: .3, speed: 1.7 }); }
    dry(.7);
    for (const [x, y, k] of heads.sort((a, b) => a[2] - b[2])) {
      say('Petals: pale scarlet, then strong paint into the wet edge'); const n = rnd() < .5 ? 4 : 5, a0 = rnd(6.28), R = .1 * k, sq = rnd(.6, .86), deep = rnd(.75, 1.05);
      const petal = (a, load, back) => { const size = rnd(.82, 1.16), pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = (t - .5) * (n === 4 ? 2.3 : 1.8), e = size + .07 * Math.sin(u * 9 + a * 5); pts.push([x + Math.cos(a + u * .62) * R * e * (back ? 1 : .88), y + Math.sin(a + u * .62) * R * sq * e * (back ? 1 : .88), .7 + .3 * Math.cos(u * 2)]); } stroke(pts, .021 * k, { scarlet: .95, rose: .12 }, { load: load, water: .36, speed: .8 });
        const fill = []; for (let i = 0; i <= 10; i++) { const u = (i / 10 - .5) * 1.2; fill.push([x + Math.cos(a + u * .5) * R * .74, y + Math.sin(a + u * .5) * R * sq * .74, 1], [x + Math.cos(a + u * .4) * R * .28, y + Math.sin(a + u * .4) * R * sq * .28, .9]); } stroke(fill, .017 * k, { scarlet: .8, lemon: .22 }, { load: load * .34, water: .34, speed: 1.3 }); };
      for (let i = 0; i < n; i++) petal(a0 + i * 6.283 / n + rnd(-.12, .12), (i % 2 ? .34 : .62) * deep, i % 2 === 0);
      const folds = []; for (let i = 0; i < 13; i++) { const a = a0 + rnd(6.28), q = rnd(.5, .85); folds.push([[x + Math.cos(a) * R * .25, y + Math.sin(a) * R * .25 * sq, 1], [x + Math.cos(a + .06) * R * q, y + Math.sin(a + .06) * R * q * sq, .4]]); } for (const f of folds) stroke(f, .0042 * k, { scarlet: .8, rose: .5, indigo: .08 }, { load: .45, water: .1, speed: .8 });
      stroke([[x, y, 1], [x + .008 * k, y + .002, 1], [x - .006 * k, y + .004 * k, 1]], .0165 * k, { indigo: .9, sepia: .8 }, { load: 1, water: .22, speed: .12 });
      wait(.2);
    }
    dry(.8); say('Black stamens around each seed head');
    for (const [x, y, k] of heads) for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + rnd(.3), q = rnd(.03, .045) * k; stroke([[x + Math.cos(a) * q, y + Math.sin(a) * q * .8, 1.2], [x + Math.cos(a) * (q + .002), y + Math.sin(a) * (q + .002) * .8, 1.2]], .0034 * k, { sepia: 1, indigo: .6 }, { water: .22, speed: .06 }); }
    say('A few splashes'); for (let i = 0; i < 16; i++) { const x = rnd(1.5), y = rnd(.1, .95), r = .0015 + rnd() ** 3 * .006; stroke([[x, y, 1], [x + .001, y, 1]], r, rnd() < .5 ? { scarlet: .9 } : { sap: .8 }, { load: .8, water: .4, speed: .02 }); }
  }

  if (id === 'winter') {
    const mx = rnd(.4, 1.1), my = rnd(.2, .28), G = .74, hill = wave(4, .022, 1.4), snow = x => G + hill(x);
    const ring = (r0, r1, n) => { const pts = []; for (let r = r0; r <= r1; r += .02) for (let i = 0; i <= n; i++) { const a = i / n * 6.283; pts.push([mx + Math.cos(a) * r, my + Math.sin(a) * r, 1]); } return pts; };
    say('Wet the sky, but keep the moon dry'); const sky = (y0, y1, r, paint, o) => { for (let y = y0; y < y1; y += r * .8) { const d = Math.abs(y - my), gap = d < .058 + r ? Math.sqrt((.058 + r) ** 2 - d * d) : 0, segs = gap ? [[EDGE + r + rnd(.03), mx - gap], [mx + gap, 1.5 - EDGE - r - rnd(.03)]] : [[EDGE + r + rnd(.03), 1.5 - EDGE - r - rnd(.03)]]; for (const [a, b] of segs) if (b > a) { const pts = line(a, y, b, y, 14, 0).map(([x, yy]) => [x, Math.min(yy, snow(x) - r - .003), 1]); stroke(pts, r, paint, { speed: 3.6, ...o }); } } };
    sky(.07, G + .05, .036, null, { water: .34 }); stroke(ring(.062 + .012, .09, 40), .0125, null, { water: .4, speed: 1.5 });
    say('Night blue, darker away from the moon'); sky(.07, G + .05, .034, { indigo: .35, ultra: .5 }, { water: .19, load: .56 }); stroke(ring(.075, .085, 40), .0135, { ultra: .3, cerulean: .2 }, { water: .3, load: .5, speed: 1.5 });
    for (const x of [mx > .75 ? .3 : 1.2, mx > .75 ? .42 : 1.08]) for (let y = .1; y < .5; y += .09) stroke(line(x - .2, y, x + .2, y + .01, 8, .01), .05, { indigo: .7, rose: .08 }, { water: .14, load: .3, speed: 1.6 });
    band(.075, .09, .035, { indigo: .8 }, { water: .16, load: .6 });
    say('A forest in the mist, while the sky is wet'); for (let x = .07; x < 1.43; x += rnd(.025, .05)) { const h = rnd(.1, .2); stroke([[x, snow(x) - .035, 1.3], [x + rnd(-.003, .003), snow(x) - h, .3]], .0125, { indigo: .7, sap: .2 }, { load: .75, water: .12, speed: .9 }); }
    dry(1);
    say('Blue shadows on white snow'); for (let i = 0; i < 9; i++) { const y = rnd(.03, .17), x = rnd(.07, .8), w = rnd(.3, .6), pts = []; for (let t = 0; t <= 1; t += .05) pts.push([x + w * t, snow(x + w * t) + y + Math.sin(t * 3.1) * .012, Math.sin(t * 3.1) + .15]); stroke(pts, rnd(.01, .022), { ultra: .4, cerulean: .25, rose: .07 }, { load: .42, water: .42, speed: 1.6 }); stroke(pts.map(([a, b, r]) => [a, b + .022, r]), .014, null, { water: .4, speed: 1.8 }); }
    dry(.8);
    say('Pines with snow at their feet'); for (let i = 0; i < 10; i++) { const x = i < 5 ? rnd(.09, .33) : rnd(1.17, 1.41); pine(x, snow(x) + rnd(-.005, .03), rnd(.16, .34), { indigo: .75, sap: .45, sepia: .1 }, 1.3); }
    say('A bare tree beside the moon'); const bark = { sepia: .9, indigo: .55 }, limbs = [];
    const grow = (x, y, a, len, r, d) => { const pts = [[x, y, 1]]; let b = a; for (let i = 1; i <= 6; i++) { b += rnd(-.13, .13) + (a > -1.57 ? -.015 : .015); x += Math.cos(b) * len / 6; y += Math.sin(b) * len / 6; pts.push([x, y, 1 - i * .055]); if (d && i > 2 && rnd() < .55) limbs.push([x, y, b + (rnd() < .5 ? -1 : 1) * rnd(.45, .95), len * rnd(.45, .68), r * .5, Math.min(1, d - 1)]); } stroke(pts, r, bark, { load: 1, water: r > .006 ? .36 : .28, speed: .55 + (4 - d) * .4 }); if (d) { limbs.push([x, y, b + rnd(.2, .5), len * rnd(.6, .78), r * .66, d - 1], [x, y, b - rnd(.2, .5), len * rnd(.6, .78), r * .66, d - 1]); } };
    const tx = mx + (mx > .75 ? -.2 : .2); limbs.push([tx, snow(tx) + .055, -1.57 + (mx > .75 ? -.1 : .1), .235, .0145, 4]); while (limbs.length) grow(...limbs.shift());
    say('Its shadow and a fence'); const dx = mx > .75 ? -1 : 1; stroke([[tx, snow(tx) + .06, .9], [tx + dx * .12, snow(tx) + .1, 1], [tx + dx * .34, snow(tx) + .15, .5]], .0095, { ultra: .5, indigo: .3 }, { load: .6, water: .36, speed: .8 });
    let last; for (let i = 0; i < 8; i++) { const x = tx - dx * (.16 + i * .075), y = snow(x) + .1 - i * .006, h = .06 - i * .003; if (x < -.02 || x > 1.52) break; stroke([[x, y, 1], [x + .002, y - h, .8]], .0036, bark, { water: .28, speed: .35 }); if (last) for (const q of [.35, .75]) stroke(line(last[0], last[1] - last[2] * q, x, y - h * q, 5, .002), .0017, bark, { water: .22, speed: .7 }); last = [x, y, h]; }
    birds(mx + (mx > .75 ? -.35 : .35), .16, 3, .012, bark);
  }
  dry(1); ops.push({ end: true });
  return ops;
}
