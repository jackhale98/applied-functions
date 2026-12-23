/* ==========================================================================
   Incomplete gamma widgets:
     • explorer: P(a, x) and Q(a, x), read as chi-squared and Poisson;
     • reliability demonstration test: test time from a requirement, the
       operating-characteristic curve, and simulated runs on a test bench;
     • spares: how many to stock so a fleet does not run out.
   Numerics: src/numerics/incgamma.ts, src/numerics/reliability.ts
   ========================================================================== */
import { incGammaFns as IG, reliabilityFns as RL } from '../numerics';
import { gamma } from '../numerics/gammafn';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 15, weight = 400) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="var(--sans)">${s}</text>`;
const pct = (p: number) => (p > 0.9995 ? '> 99.9' : sig(100 * p, 3)) + ' %';
const hrs = (h: number) => (h >= 1e5 || h < 100 ? sig(h, 3) : Math.round(h).toLocaleString('en-US')) + ' h';

/* ====================================================================== */
/* Explorer                                                                */
/* ====================================================================== */
const ES: Record<string, CtlSpec> = {
  a: { key: 'a', label: 'a (shape)', unit: '', min: 0.01, max: 1000, log: true },
  x: { key: 'x', label: 'x', unit: '', min: 0, max: 2000, step: 0.001 },
};
export const mountIncGammaExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const S = { a: P.num('a', 3), x: P.num('x', 2) };
  el.innerHTML = `<div class="cols2">
      <figure class="fig" data-dock="primary"><figcaption><span><b>P(a, x)</b> and <b>Q(a, x)</b> · tap to evaluate</span>${legend([['s1', 'P = lower tail'], ['sr', 'Q = upper tail']])}</figcaption><div style="position:relative"><svg class="chart igc" role="img" aria-label="Normalized incomplete gamma functions P and Q against x"></svg><div class="tip"></div></div></figure>
      <div><div class="ctl">${ctlHtml(ES.a, 'ig')}${ctlHtml(ES.x, 'ig')}
        <div class="quick" role="group" aria-label="Examples"><button type="button" data-a="1" data-x="2">a = 1: e⁻ˣ</button><button type="button" data-a="0.5" data-x="1">a = ½: erfc √x</button><button type="button" data-a="5" data-x="2.5">Poisson: ≤ 4 events, mean 2.5</button><button type="button" data-a="0.001" data-x="1">a = 0.001: Q tiny</button></div></div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = finder(el);
  const save = () => P.set({ a: S.a, x: S.x });
  clampTo(S, Object.values(ES));
  const syncs = Object.values(ES).map((sp) => bindCtl(el, sp, 'ig', () => (S as Record<string, number>)[sp.key], (v) => { (S as Record<string, number>)[sp.key] = v; save(); draw(); }));
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; S.a = +b.dataset.a!; S.x = +b.dataset.x!; syncs.forEach((f) => f()); save(); draw(); });
  const xMax = () => Math.max(4, S.a + 6 * Math.sqrt(S.a) + 4, S.x * 1.1);
  const ch = new Chart(q('.igc'), {
    h: 250,
    pick: (v) => { S.x = Math.max(0, +v.toPrecision(4)); syncs.forEach((f) => f()); save(); draw(); },
    hover: (v) => { if (v < 0) return null; const g = IG.gammaPQ(S.a, v); return { x: v, pts: [{ y: g.P, cls: 'dot1' }, { y: g.Q, cls: 'dotr' }], rows: [`x = ${sig(v, 4)}`, `P ${sig(g.P, 4)}`, `Q ${sig(g.Q, 4)}`] }; },
  }, q('.igc').nextElementSibling as HTMLElement);
  function draw() {
    const X = xMax(), xs = Array.from({ length: 301 }, (_, i) => (X * i) / 300), g = xs.map((x) => IG.gammaPQ(S.a, x));
    ch.set({ xd: [0, X], yd: [0, 1], xl: 'x', series: [{ pts: xs.map((x, i) => [x, g[i].Q] as [number, number]), cls: 'sr' }, { pts: xs.map((x, i) => [x, g[i].P] as [number, number]), cls: 's1' }], vlines: [{ x: S.x, cls: 'cross' }, ...(S.a < X ? [{ x: S.a, cls: 'cross', label: 'x = a' }] : [])] });
    const d = digitsNow(), v = IG.gammaPQ(S.a, S.x);
    q('.big').innerHTML = `P(${sig(S.a, 4)}, ${sig(S.x, 5)}) = ${sig(v.P, d)}`;
    const n = S.a - 1, intA = Math.abs(S.a - Math.round(S.a)) < 1e-12 && S.a >= 1;
    q('dl').innerHTML = `<dt>Q</dt><dd>${sig(v.Q, d)} ${S.x >= S.a + 1 || (S.a < 1 && S.x < 1.5) ? '(computed directly, not as 1 − P)' : '(as 1 − P: here P is the smaller, and is the one computed directly)'}</dd>`
      + `<dt>Chi-squared, ν = ${sig(2 * S.a, 4)}</dt><dd>Pr(χ² ≤ ${sig(2 * S.x, 4)}) = P</dd>`
      + (intA ? `<dt>Poisson, mean ${sig(S.x, 4)}</dt><dd>Pr(at most ${Math.round(n)} events) = Q</dd>` : '<dt>Poisson reading</dt><dd>when a is a whole number n + 1: Pr(N ≤ n) = Q</dd>')
      + `<dt>Method</dt><dd>${S.x === 0 ? 'exact' : S.a < 1 && S.x < 1.5 ? 'small-a series, P and Q each formed directly' : S.x < S.a + 1 ? 'series for P (DLMF 8.7.1)' : 'continued fraction for Q (DLMF 8.9.2)'}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ch.destroy(); };
};

/* ====================================================================== */
/* Reliability demonstration test                                          */
/* ====================================================================== */
const TS: Record<string, CtlSpec> = {
  mtbf: { key: 'mtbf', label: 'Required MTBF', unit: 'h', min: 10, max: 1e7, log: true },
  R: { key: 'R', label: 'Required reliability', unit: '%', min: 50, max: 99.99, step: 0.01 },
  tm: { key: 'tm', label: 'at mission time', unit: 'h', min: 1, max: 1e6, log: true },
  beta: { key: 'beta', label: 'Weibull shape β (1 = constant failure rate)', unit: '', min: 0.5, max: 5, step: 0.05 },
  C: { key: 'C', label: 'Confidence', unit: '%', min: 50, max: 99.9, step: 0.1 },
  c: { key: 'c', label: 'Failures allowed', unit: '', min: 0, max: 20, step: 1 },
  n: { key: 'n', label: 'Units on test', unit: '', min: 1, max: 200, step: 1 },
  k: { key: 'k', label: 'For the simulation: true life ÷ required', unit: '×', min: 0.3, max: 10, log: true },
};
type TSt = { mode: string; mtbf: number; R: number; tm: number; beta: number; C: number; c: number; n: number; k: number };
const TP: Record<string, TSt & { label: string }> = {
  nist: { label: 'NIST example: a tool, 400 h MTBF at 80 %, one failure allowed', mode: 'mtbf', mtbf: 400, R: 90, tm: 100, beta: 1, C: 80, c: 1, n: 1, k: 2 },
  elec: { label: 'Electronics: 10 000 h MTBF at 90 %, 20 units, no failures', mode: 'mtbf', mtbf: 10000, R: 90, tm: 1000, beta: 1, C: 90, c: 0, n: 20, k: 2 },
  gear: { label: 'Gearbox: B10 life 1000 h (90 % survive), β = 1.5, 10 units', mode: 'rel', mtbf: 4000, R: 90, tm: 1000, beta: 1.5, C: 90, c: 0, n: 10, k: 2 },
};

export const mountReliabilityTest: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = TP.elec;
  const S: TSt = { mode: P.str('mode', d0.mode) === 'rel' ? 'rel' : 'mtbf', mtbf: P.num('mtbf', d0.mtbf), R: P.num('R', d0.R), tm: P.num('tm', d0.tm), beta: P.num('beta', d0.beta), C: P.num('C', d0.C), c: Math.round(P.num('c', d0.c)), n: Math.round(P.num('n', d0.n)), k: P.num('k', d0.k) };
  let seed = 1;
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The test bench</b> · one simulated run of this plan: each row is a test position, red marks a failure (the unit is repaired and the clock runs on)</span></figcaption><div class="scene"></div><button type="button" class="ghost again" style="margin-top:6px">Run the test again</button></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Chance of passing</b> against the true life · the operating characteristic</span>${legend([['s1', 'this plan'], ['sm', 'no failures allowed, same confidence']])}</figcaption><div style="position:relative"><svg class="chart rtc" role="img" aria-label="Probability of passing the test against the true life relative to the requirement"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(TP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="rt-mode"><span>State the requirement as</span></label><select id="rt-mode"><option value="mtbf">a mean time between failures (MTBF)</option><option value="rel">reliability at a mission time (e.g. B10 life)</option></select></div>
      <div class="m-mtbf">${ctlHtml(TS.mtbf, 'rt')}</div><div class="m-rel">${ctlHtml(TS.R, 'rt')}${ctlHtml(TS.tm, 'rt')}</div>
      ${['beta', 'C', 'c', 'n', 'k'].map((k) => ctlHtml(TS[k], 'rt')).join('')}
      <p class="note">Assumes failures occur at random with the given shape, the test stops at the planned time, and a failed unit is repaired to the condition it had just before failing, so failures form a Poisson process. For β = 1 replacing it with a new unit is the same.</p><p class="note warnb" hidden style="color:var(--red)">With β ≠ 1 and failures allowed, this plan holds only for that kind of repair. Replacing worn-out units (β > 1) with new ones gives fewer failures than assumed, so the real confidence is lower than stated. Plans with no failures allowed are exact.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const mSel = q<HTMLSelectElement>('#rt-mode');
  const ints = new Set(['c', 'n']);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(TS));
  const syncs = Object.values(TS).map((sp) => bindCtl(el, sp, 'rt', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = ints.has(sp.key) ? Math.round(v) : v; save(); update(); }));
  const setAll = (o: TSt) => { Object.assign(S, o); syncs.forEach((f) => f()); mSel.value = S.mode; save(); update(); };
  mSel.addEventListener('change', () => { S.mode = mSel.value; save(); update(); });
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = TP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  q('.again').addEventListener('click', () => { seed++; update(); });
  const ch = new Chart(q('.rtc'), { h: 230, xf: (v) => `${sig(10 ** v, 2)}×`, hover: (lk) => { const k = 10 ** lk, p = cur(); return { x: lk, pts: [{ y: RL.planPass(p, S.n, S.beta, S.c, k * p.etaReq), cls: 'dot1' }], rows: [`true life ${sig(k, 3)}× required`, `passes ${pct(RL.planPass(p, S.n, S.beta, S.c, k * p.etaReq))}`] }; } }, q('.rtc').nextElementSibling as HTMLElement);
  function cur() {
    const Rm = S.mode === 'mtbf' ? NaN : S.R / 100;
    if (S.mode === 'mtbf') {
      // η from the MTBF: MTBF = η Γ(1 + 1/β); reliability at t = MTBF is then exp(−Γ(1+1/β)^β)
      const eta = S.mtbf / gamma(1 + 1 / S.beta);
      return RL.plan(Math.exp(-1), eta, S.beta, S.C / 100, S.n, S.c);
    }
    return RL.plan(Rm, S.tm, S.beta, S.C / 100, S.n, S.c);
  }
  function update() {
    (q('.m-mtbf') as HTMLElement).hidden = S.mode !== 'mtbf';
    (q('.m-rel') as HTMLElement).hidden = S.mode === 'mtbf';
    (q('.warnb') as HTMLElement).hidden = !(S.beta !== 1 && S.c > 0);
    const p = cur(), C = S.C / 100;
    const p0 = RL.plan(S.mode === 'mtbf' ? Math.exp(-1) : S.R / 100, S.mode === 'mtbf' ? S.mtbf / gamma(1 + 1 / S.beta) : S.tm, S.beta, C, S.n, 0);
    const lks = Array.from({ length: 241 }, (_, i) => Math.log10(0.3) + ((1 + Math.log10(1 / 0.3)) * i) / 240);
    ch.set({ xd: [Math.log10(0.3), 1], yd: [0, 1], xl: 'true life ÷ required (log scale)', yl: 'probability of passing', series: [{ pts: lks.map((lk) => [lk, RL.planPass(p0, S.n, S.beta, 0, 10 ** lk * p0.etaReq)] as [number, number]), cls: 'sm' }, { pts: lks.map((lk) => [lk, RL.planPass(p, S.n, S.beta, S.c, 10 ** lk * p.etaReq)] as [number, number]), cls: 's1' }], vlines: [{ x: 0, cls: 'cross', label: 'just meets it' }, { x: Math.log10(S.k), cls: 'cross' }], dots: [{ x: 0, y: 1 - C, cls: 'dotr', r: 4 }, { x: Math.log10(S.k), y: RL.planPass(p, S.n, S.beta, S.c, S.k * p.etaReq), cls: 'dot1', r: 4 }] });
    // simulated run
    const sim = RL.simulateTest(S.n, p.t, S.beta, S.k * p.etaReq, RL.mulberry32(seed * 7919 + S.n * 31 + S.c));
    const fails = sim.reduce((s, f) => s + f.length, 0), pass = fails <= S.c;
    q('.scene').innerHTML = bench(sim, p.t, pass, fails);
    const pk = RL.planPass(p, S.n, S.beta, S.c, S.k * p.etaReq);
    const days = p.t / 24;
    q('.key4').innerHTML = roHtml([
      ['Test time per unit', `${hrs(p.t)}<small> = ${sig(days, 3)} days round the clock</small>`, true],
      ['Total on test', `${hrs(p.total)}<small> (${S.n} unit${S.n > 1 ? 's' : ''})</small>`, true],
      [S.k >= 1 ? `A design ${sig(S.k, 2)}× better than required passes` : `A design with ${sig(S.k, 2)}× the required life passes`, pct(pk)],
      ['A design that only just meets it passes', pct(1 - C)],
    ]);
    const lowerIfC = S.beta === 1 ? RL.mtbfLower(p.total, S.c, C) : NaN;
    q('.rest').innerHTML = roHtml([
      ['Test factor ½χ²(1 − C; 2c + 2)', `${sig(p.factor, 4)} (NIST's table)`],
      [S.beta === 1 ? 'MTBF to demonstrate' : 'Characteristic life η to demonstrate', hrs(S.beta === 1 ? p.etaReq : p.etaReq)],
      ...(S.beta === 1 ? [['Lower bound if exactly c failures occur', `${hrs(lowerIfC)} (= the requirement)`]] : [['Demonstrated with ' + S.C + ' % confidence', `η ≥ ${hrs(p.etaReq)}`]]),
      ['This simulated run', `${fails} failure${fails === 1 ? '' : 's'}: ${pass ? 'passes' : 'fails'}`],
      ['If the true life is k× the requirement', `expected failures ${sig(S.n * Math.pow(p.t / (S.k * p.etaReq), S.beta), 3)}`],
    ]);
  }
  function bench(sim: number[][], t: number, pass: boolean, fails: number): string {
    const rows = Math.min(sim.length, 24), W = 640, top = 52, rh = Math.min(16, 260 / rows), x0 = 74, x1 = W - 16;
    const H = top + rows * rh + 40;
    let g = txt(10, 24, `${fails} failure${fails === 1 ? '' : 's'} (${S.c} allowed): <tspan font-weight="700" fill="${pass ? 'var(--blue)' : 'var(--red)'}">${pass ? 'PASS' : 'FAIL'}</tspan>`, 'start', 'var(--ink)', 16);
    g += txt(W - 10, 24, `true life ${sig(S.k, 2)}× required`, 'end', 'var(--mute)', 14);
    for (let i = 0; i < rows; i++) {
      const y = top + i * rh + rh / 2;
      g += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="var(--blue)" stroke-width="${Math.max(2, rh * 0.45)}" stroke-opacity="0.35" stroke-linecap="round"/>`;
      if (i % Math.ceil(rows / 8) === 0) g += txt(x0 - 8, y + 4, `unit ${i + 1}`, 'end', 'var(--mute)', 14);
      for (const f of sim[i]) { const x = x0 + ((x1 - x0) * f) / t, r = Math.max(3, rh * 0.32); g += `<path d="M${x - r},${y - r} L${x + r},${y + r} M${x - r},${y + r} L${x + r},${y - r}" stroke="var(--red)" stroke-width="2.2"/>`; }
    }
    const extra = sim.slice(rows).reduce((s, f) => s + f.length, 0);
    const yb = top + rows * rh + 16;
    g += `<line x1="${x0}" x2="${x1}" y1="${yb}" y2="${yb}" stroke="var(--rule)"/>` + txt(x0, yb + 18, '0 h', 'start', 'var(--mute)', 14) + txt(x1, yb + 18, hrs(t), 'end', 'var(--mute)', 14) + txt((x0 + x1) / 2, yb + 18, 'test time on each unit', 'middle', 'var(--mute)', 14);
    if (sim.length > rows) g += txt(10, top + rows * rh + 4, `+ ${sim.length - rows} more units (${extra} failure${extra === 1 ? '' : 's'})`, 'start', 'var(--mute)', 14);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Simulated test: one row per unit, crosses at failures" style="display:block">${g}</svg>`;
  }
  update();
  return () => { ch.destroy(); };
};

/* ====================================================================== */
/* Spares                                                                  */
/* ====================================================================== */
const SS: Record<string, CtlSpec> = {
  N: { key: 'N', label: 'Units in service', unit: '', min: 1, max: 10000, log: true },
  h: { key: 'h', label: 'Operating hours per unit per year', unit: 'h', min: 10, max: 8760, log: true },
  mtbf: { key: 'mtbf', label: 'MTBF', unit: 'h', min: 100, max: 1e7, log: true },
  T: { key: 'T', label: 'Time until the stock can be replenished', unit: 'months', min: 0.25, max: 120, log: true },
  fill: { key: 'fill', label: 'Chance of not running out', unit: '%', min: 50, max: 99.99, step: 0.01 },
};
type SSt = { N: number; h: number; mtbf: number; T: number; fill: number };
const SP: Record<string, SSt & { label: string }> = {
  pumps: { label: 'Plant: 200 pumps, 4000 h a year, MTBF 20 000 h, restock yearly', N: 200, h: 4000, mtbf: 20000, T: 12, fill: 95 },
  remote: { label: 'Remote station: 12 controllers running continuously, MTBF 50 000 h, resupply every 6 months', N: 12, h: 8760, mtbf: 50000, T: 6, fill: 99 },
  ship: { label: 'Ship on a 3-month voyage: 4 radar transmitters, MTBF 5000 h', N: 4, h: 8760, mtbf: 5000, T: 3, fill: 95 },
};
export const mountSpares: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = SP.pumps;
  const S: SSt = { N: Math.round(P.num('N', d0.N)), h: P.num('h', d0.h), mtbf: P.num('mtbf', d0.mtbf), T: P.num('T', d0.T), fill: P.num('fill', d0.fill) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span><b>The spares shelf</b> · stock this many to cover the period</span></figcaption><div class="scene"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Chance of running out</b> against the number stocked</span>${legend([['s1', 'Poisson demand'], ['sr dash', 'your target']])}</figcaption><div style="position:relative"><svg class="chart spc" role="img" aria-label="Probability of running out of spares against the number stocked, log scale"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(SP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      ${Object.values(SS).map((s) => ctlHtml(s, 'sp')).join('')}
      <p class="note">Failures at a constant rate across the fleet, every failure uses one spare, and nothing comes back from repair within the period.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(SS));
  const syncs = Object.values(SS).map((sp) => bindCtl(el, sp, 'sp', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'N' ? Math.round(v) : v; save(); update(); }));
  const setAll = (o: SSt) => { Object.assign(S, o); syncs.forEach((f) => f()); save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = SP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  const ch = new Chart(q('.spc'), { h: 220, ylog: true }, q('.spc').nextElementSibling as HTMLElement);
  function update() {
    const m = (S.N * S.h * (S.T / 12)) / S.mtbf, target = S.fill / 100, r = RL.spares(m, target);
    const sMax = Math.max(r.s + 3, Math.ceil(m + 4 * Math.sqrt(m) + 3));
    const pts: [number, number][] = [];
    // a large demand is spread over a narrow band round its mean: show that band, at no more than about 400 stock levels
    const s0 = m > 400 ? Math.max(0, Math.floor(Math.min(r.s, m - 4 * Math.sqrt(m)))) : 0, every = Math.max(1, Math.ceil((sMax - s0) / 400));
    for (let s = s0; s <= sMax; s += every) pts.push([s, Math.max(1e-12, IG.poissonSf(s, m))]);
    // a staircase: the stock-out probability is constant between whole numbers of spares
    const stair: [number, number][] = []; pts.forEach(([s, p]) => { stair.push([s - 0.5, p], [s + every - 0.5, p]); });
    const yMin = Math.max(1e-6, Math.min(1e-3, 0.1 * (1 - target), pts[pts.length - 1][1]));
    ch.set({ xd: [s0 - 0.5, sMax + 0.5], yd: [yMin, 1], xl: 'spares stocked', yl: 'chance of running out', series: [{ pts: [[s0 - 0.5, 1 - target], [sMax + 0.5, 1 - target]], cls: 'sr dash' }, { pts: stair.map(([x, y]) => [x, Math.max(yMin, y)] as [number, number]), cls: 's1' }], dots: [{ x: r.s, y: Math.max(yMin, IG.poissonSf(r.s, m)), cls: 'dot1', r: 4.5 }] });
    q('.scene').innerHTML = shelf(r.s, m);
    q('.key4').innerHTML = roHtml([
      ['Spares to stock', `${r.s}`, true],
      ['Chance of running out with that', pct(IG.poissonSf(r.s, m)), true],
      ['Expected failures in the period', sig(m, 3)],
      ['Stocking only the expected number', `${Math.round(m)} spares run out ${pct(IG.poissonSf(Math.round(m), m))} of the time`],
    ]);
  }
  function shelf(s: number, m: number): string {
    const W = 480, big = s <= 60, per = big ? 15 : 30, box = big ? 24 : 12, step = big ? 30 : 15, shown = Math.min(s, 150);
    const shelves = Math.max(1, Math.ceil(shown / per)), sh = box + 14, H = 34 + shelves * sh + 30;
    let g = txt(4, 20, `${s} spare${s === 1 ? '' : 's'} for about ${sig(m, 3)} expected failures`, 'start', 'var(--ink)', 17);
    let k = 0;
    for (let row = 0; row < shelves; row++) {
      const yb = 34 + (row + 1) * sh;
      g += `<rect x="4" y="${yb}" width="${per * step + 8}" height="4" fill="var(--mute)" opacity="0.6"/>`;
      for (let i = 0; i < per && k < shown; i++, k++) {
        const x = 10 + i * step, used = k < Math.round(m);
        g += `<rect x="${x}" y="${yb - box}" width="${box}" height="${box}" rx="2" fill="${used ? 'var(--blue)' : 'var(--panel)'}" fill-opacity="${used ? 0.55 : 1}" stroke="var(--blue)" stroke-width="1.5"/>`;
      }
    }
    if (s > 150) g += txt(W - 4, 20, `(first 150 of ${s})`, 'end', 'var(--mute)', 14);
    g += txt(4, H - 6, 'filled: the expected number used · outlined: safety stock for the bad years', 'start', 'var(--mute)', 14);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="A shelf of spare parts" style="display:block;max-width:640px">${g}</svg>`;
  }
  update();
  return () => { ch.destroy(); };
};
