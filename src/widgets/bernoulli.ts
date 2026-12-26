/* ==========================================================================
   Bernoulli number explorer, and the trapezoid rule (Euler–Maclaurin)
   Numerics: src/numerics/bernoulli.ts
   ========================================================================== */
import { bernoulliFns as BN } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, minus, sig } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, fig, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const p10 = (v: number) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`);

/* ---------------- Explorer ---------------- */
const lnFact = (n: number) => { let s = 0; for (let k = 2; k <= n; k++) s += Math.log(k); return s; };
export const mountBernoulliExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'bn', init: { n: 6, x: 0.25 },
    specs: [{ key: 'n', label: 'Index n', unit: '', min: 0, max: 60, step: 1 }, { key: 'x', label: 'Evaluate B<sub>n</sub>(x) at x', unit: '', min: -1, max: 2, step: 0.01 }],
    a: { cls: 'ba', title: '<b>The Bernoulli polynomial B<sub>n</sub>(x)</b> on 0 ≤ x ≤ 1', aria: 'Bernoulli polynomial', lg: [['s1', 'B<sub>n</sub>(x)'], ['dotr', 'x']] },
    b: { cls: 'bb', title: '<b>Size of B<sub>n</sub></b>, n even: small at first, then without limit', aria: 'Magnitude of Bernoulli numbers', lg: [['dot1', '|B<sub>n</sub>|'], ['sm dash', '2 n!/(2π)<sup>n</sup>']] },
  }, () => draw());
  const { S, q } = K;
  const A = new Chart(q('.ba'), { h: 260, pick: (v) => K.set({ x: +v.toFixed(2) }), hover: (v) => { const y = BN.bernoulliPoly(S.n, v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `B<sub>${S.n}</sub>(x) ${sig(y, 5)}`] }; } }, K.tip('ba'));
  const B = new Chart(q('.bb'), { h: 260, yf: p10 }, K.tip('bb'));
  function draw() {
    const xs = grid(200, 0, 1), p = xs.map((x) => [x, BN.bernoulliPoly(S.n, x)] as Pt), ys = p.map((v) => v[1]), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), pad = 0.08 * (hi - lo);
    A.set({ xd: [0, 1], yd: [lo - pad, hi + pad], xl: 'x', series: [{ pts: p, cls: 's1' }], dots: S.x >= 0 && S.x <= 1 ? [{ x: S.x, y: BN.bernoulliPoly(S.n, S.x), cls: 'dotr' }] : [] });
    const X = Math.max(20, S.n + 2), ev = Array.from({ length: Math.floor(X / 2) }, (_, i) => 2 * (i + 1)), asym = (n: number) => (Math.LN2 + lnFact(n) - n * Math.log(2 * Math.PI)) / Math.LN10, val = (n: number) => Math.log10(Math.abs(BN.bernoulliB(n)));
    B.set({ xd: [0, X], yd: [-2.2, Math.max(4, asym(ev[ev.length - 1]) + 0.5)], xl: 'n', series: [{ pts: ev.map((n) => [n, asym(n)] as Pt), cls: 'sm dash' }], dots: [...ev.map((n) => ({ x: n, y: val(n), cls: 'dot1', r: 3.5 })), ...(S.n >= 2 && S.n % 2 === 0 ? [{ x: S.n, y: val(S.n), cls: 'dotr', r: 5 }] : [])] });
    const d = getDigits(), f = BN.bernoulliFraction(S.n), whole = f.q === 1n, frac = `${minus(String(f.p))}${whole ? '' : `/${f.q}`}`;
    K.value(`B<sub>${S.n}</sub> = ${frac}${whole || f.p === 0n ? '' : ` = ${sig(BN.bernoulliB(S.n), d)}`}<br>B<sub>${S.n}</sub>(${minus(S.x)}) = ${sig(BN.bernoulliPoly(S.n, S.x), d)}`, [
      ['Euler–Maclaurin’s Bₙ/n!', S.n >= 2 && S.n % 2 === 0 ? sig(BN.bernoulliB(S.n) / Math.exp(lnFact(S.n)), d) : 'used for even n only'],
      ['Even n: B<sub>n</sub> and ζ(n)', S.n >= 2 && S.n % 2 === 0 ? `ζ(${S.n}) = ${sig((Math.abs(BN.bernoulliB(S.n)) / 2) * Math.exp(S.n * Math.log(2 * Math.PI) - lnFact(S.n)), d)}` : S.n > 1 ? 'every odd B<sub>n</sub> after B₁ is 0' : '—'],
      ['Method', 'exact fractions in whole-number arithmetic from the recurrence'],
      ['Accuracy', 'B<sub>n</sub> exact; B<sub>n</sub>(x) about 10<sup>−12</sup> of the larger of |B<sub>n</sub>| and |B<sub>n</sub>(x)|'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- The trapezoid rule ---------------- */
interface Job { label: string; f: (x: number) => number; a: number; b: number; exact: number; ends: number[] | null; note: string; xl: string }
const TWO = 2 * Math.PI;
type TS = { job: string; N: number; w: number; p0: number };
const start: TS = { job: 'exp', N: 8, w: 1, p0: 0 };
const JOBS: [string, string][] = [['exp', 'eˣ from 0 to 1'], ['wave', 'i² of a rectifier current'], ['bell', 'Bell curve, −5 to 5'], ['sqrt', '√x from 0 to 1']];
export const mountTrapezoid: MountFn = (el, _p, ctx) => {
  const K = appKit<TS>(el, ctx, {
    prefix: 'tz', init: start,
    presets: {
      exp: { label: 'A smooth curve, 8 steps', v: {} },
      rms: { label: 'RMS of a rectifier current: one whole period, 16 samples', v: { job: 'wave', N: 16 } },
      cut: { label: 'The same meter, window 10 % too long', v: { job: 'wave', N: 16, w: 1.1 } },
      bell: { label: 'A bell curve: twelve steps are plenty', v: { job: 'bell', N: 12 } },
      root: { label: 'A square root: corrections fail', v: { job: 'sqrt', N: 16 } },
    },
    selects: [{ key: 'job', label: 'What is being integrated', options: JOBS }],
    specs: [
      { key: 'N', label: 'Steps N', unit: '', min: 1, max: 256, step: 1 },
      { key: 'w', label: 'Window, in periods of the current', unit: '', min: 0.5, max: 3, step: 0.01 },
      { key: 'p0', label: 'Window starts at', unit: '°', min: 0, max: 360, step: 1 },
    ],
    figs: [
      fig({ cls: 'tp', title: '<b>The curve and its trapezoids</b>', aria: 'Integrand with the trapezoids drawn', lg: [['s1', 'curve'], ['s2', 'straight pieces'], ['dot1', 'samples']] }, true),
      fig({ cls: 'te', title: '<b>Error against number of steps</b>, both scales logarithmic', aria: 'Error against number of steps', lg: [['s1', 'trapezoid rule'], ['s2', 'after one correction'], ['s3', 'after two'], ['dotm', 'Romberg'], ['dotr', 'now']], dock: true, note: '' }),
    ].join(''),
    note: 'Errors are absolute, computed in ordinary double precision, so nothing falls below about 10<sup>−16</sup>.',
  }, () => update());
  const { S, q } = K;
  const own = ['w', 'p0'].map((k) => q(`#tz-${k}-n`).closest('.c') as HTMLElement);
  const jobOf = (): Job => {
    switch (S.job) {
      case 'wave': { const a = (S.p0 * Math.PI) / 180, b = a + TWO * S.w, r = BN.currentIntegral(a, b); return { label: 'i²', f: BN.currentSquared, a, b, exact: r.integral, ends: r.ends, xl: 'phase, radians', note: Math.abs(S.w - Math.round(S.w)) < 1e-9 ? 'Over whole periods every correction is zero: the two ends are the same point of the wave. The error is not small by a power of the step; it vanishes as soon as there are more than 14 samples a period (and with 9, 11 or 13, because i² has only even harmonics).' : 'The window is not a whole number of periods, so the ends differ and the ordinary h² error is back.' }; }
      case 'bell': return { label: 'bell', f: (x) => Math.exp(-x * x), a: -5, b: 5, exact: 1.7724538509027912, ends: [-20, -1880, -161200].map((c) => c * Math.exp(-25)), xl: 'x', note: 'Every derivative is nearly zero at both ends, so there is nothing to correct, and the error falls faster than any power of the step.' };
      case 'sqrt': return { label: '√x', f: Math.sqrt, a: 0, b: 1, exact: 2 / 3, ends: null, xl: 'x', note: 'The slope at 0 is infinite, so the correction h²[f′(b) − f′(a)]/12 does not exist. The error falls only as h^1.5, and Romberg’s table, which assumes h², gains little.' };
      default: return { label: 'eˣ', f: Math.exp, a: 0, b: 1, exact: Math.E - 1, ends: [Math.E - 1, Math.E - 1, Math.E - 1], xl: 'x', note: 'The first correction uses only the slopes at the two ends, h²[f′(b) − f′(a)]/12, and turns an h² error into an h⁴ error.' };
    }
  };
  let J = jobOf();
  const errs = (N: number) => { const h = (J.b - J.a) / N, T = BN.trapezoidN(J.f, J.a, J.b, N); return [T - J.exact, ...(J.ends ? [1, 2].map((m) => T - BN.eulerMaclaurinCorrection(J.ends!.slice(0, m), h) - J.exact) : [])]; };
  const lg = (v: number) => Math.log10(Math.max(1e-17, Math.abs(v)));
  const P = new Chart(q('.tp'), { h: 230, hover: (v) => ({ x: v, pts: [{ y: J.f(v), cls: 'dot1' }], rows: [`${J.xl.split(',')[0]} ${sig(v, 3)}`, sig(J.f(v), 4)] }) }, K.tip('tp'));
  const n2 = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(2 ** Math.round(v)) : '');
  const E = new Chart(q('.te'), { h: 280, xf: n2, yf: p10, hover: (v) => { const N = Math.max(1, Math.round(2 ** v)), e = errs(N); return { x: Math.log2(N), pts: e.map((u) => ({ y: lg(u), cls: 'dot1' })), rows: [`${N} steps`, ...e.map((u, i) => `${['trapezoid', 'one correction', 'two'][i]} ${sig(Math.abs(u), 2)}`)] }; } }, K.tip('te'));
  const rom = (N: number) => { let odd = N, r = 1; while (odd % 2 === 0) { odd /= 2; r++; } const t = BN.romberg(J.f, J.a, J.b, r, odd); return { v: t[r - 1].value, rows: r }; };
  const Ns = [...new Set(grid(180, 0, 8).map((v) => Math.round(2 ** v)))];
  function update() {
    J = jobOf();
    const wave = S.job === 'wave'; own.forEach((e) => { e.hidden = !wave; });
    const N = S.N, h = (J.b - J.a) / N, xs = grid(400, J.a, J.b), pts = xs.map((x) => [x, J.f(x)] as Pt), node = grid(N, J.a, J.b).map((x) => [x, J.f(x)] as Pt), top = Math.max(...pts.map((p) => p[1]));
    P.set({ xd: [J.a, J.b], yd: [0, top * 1.08], xl: J.xl, series: [{ pts, cls: 's1' }, { pts: node, cls: 's2' }], areas: [{ pts: node, cls: 'fillb' }], dots: N <= 64 ? node.map(([x, y]) => ({ x, y, cls: 'dot1', r: N > 32 ? 2.5 : 3.5 })) : [] });
    const e = Ns.map(errs), nLine = J.ends ? 3 : 1, cls = ['s1', 's2', 's3'];
    const rs = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ x: k, y: lg(rom(2 ** k).v - J.exact), cls: 'dotm', r: 3.5 })), now = errs(N);
    E.set({ xd: [0, 8], yd: [-17, Math.max(1, Math.ceil(lg(e[0][0])))], xl: 'steps N', yl: 'error', series: Array.from({ length: nLine }, (_, i) => ({ pts: Ns.map((n, j) => [Math.log2(n), lg(e[j][i])] as Pt), cls: cls[i] })).reverse(), dots: [...rs, { x: Math.log2(N), y: lg(now[0]), cls: 'dotr', r: 5 }] });
    q('.te-n').textContent = J.note;
    const T = now[0] + J.exact, r = rom(N), er = (v: number) => (Math.abs(v) < 2e-16 ? 'below 2 × 10⁻¹⁶' : sig(v, 3)), first = J.ends ? BN.eulerMaclaurinCorrection(J.ends.slice(0, 1), h) : NaN;
    if (wave) {
      const rms = Math.sqrt(T / (J.b - J.a)), tr = Math.sqrt(0.73), off = 100 * (rms / tr - 1), tiny = Math.abs(off) < 1e-10;
      K.readouts([
        ['RMS from these samples', `${sig(rms, 6)}${Math.abs(off) > 0.1 ? warn(`(${off > 0 ? '+' : '−'}${sig(Math.abs(off), 2)} %)`) : ''}`, true],
        ['True RMS of the current, √(½Σa²)', sig(tr, 6), true],
        ['Error of the sum itself', tiny ? 'none to rounding' : er(now[0])],
        ['Samples in one period', sig(N / S.w, 3)],
      ], [
        ['Error foretold by h²[f′(b) − f′(a)]/12', Math.abs(first) < 1e-14 ? '0<small> (the ends match)</small>' : er(first)],
        ['Mean square over this window, exactly', sig(J.exact / (J.b - J.a), 6)],
        ['Mean square over whole periods', '0.73'],
        ['Harmonics in the current', '1st 1, 3rd −0.6, 5th 0.3, 7th −0.1'],
        ['Highest frequency in i²', '14 × the mains frequency'],
      ]);
    } else {
      K.readouts([
        ['Trapezoid sum', sig(T, 10), true],
        ['Its error', er(now[0]), true],
        ['Error foretold by h²[f′(b) − f′(a)]/12', J.ends ? er(first) : `—${warn('f′ is infinite at an end')}`],
        ['Error after that correction', J.ends ? er(now[1]) : '—'],
      ], [
        ['Exact value', sig(J.exact, 12)],
        ['Step h', sig(h, 4)],
        ['Error after two corrections', J.ends ? er(now[2]) : '—'],
        ['Romberg’s table from the same samples', r.rows > 1 ? `error ${er(r.v - J.exact)}<small> (${r.rows - 1} halving${r.rows > 2 ? 's' : ''})</small>` : '—<small> (needs an even number of steps)</small>'],
        ['Simpson’s rule from the same samples', N % 2 ? '—<small> (needs an even number of steps)</small>' : `error ${er((4 * T - BN.trapezoidN(J.f, J.a, J.b, N / 2)) / 3 - J.exact)}`],
      ]);
    }
  }
  update();
  return () => { P.destroy(); E.destroy(); };
};
