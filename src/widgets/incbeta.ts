/* ==========================================================================
   Incomplete beta function explorer, and confidence limits from small samples
   Numerics: src/numerics/incbeta.ts, src/numerics/confidence.ts
   ========================================================================== */
import { incBetaFns as IB, confidenceFns as CF } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, legend, sig } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
export const mountIbetaExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'ib', init: { a: 3, b: 8, x: 0.3 },
    specs: [{ key: 'a', label: 'Parameter a', unit: '', min: 0.5, max: 100, log: true }, { key: 'b', label: 'Parameter b', unit: '', min: 0.5, max: 100, log: true }, { key: 'x', label: 'Evaluate at x', unit: '', min: 0, max: 1, step: 0.001 }],
    a: { cls: 'ia', title: '<b>I<sub>x</sub>(a, b)</b>, from 0 to 1', aria: 'Regularized incomplete beta function', lg: [['s1', 'I<sub>x</sub>(a, b)'], ['sm dash', 'I<sub>x</sub>(b, a)']] },
    b: { cls: 'ibb', title: '<b>The integrand</b> x<sup>a−1</sup>(1 − x)<sup>b−1</sup>/B(a, b); the shaded area is I<sub>x</sub>', aria: 'Beta density with the area up to x shaded' },
  }, () => draw());
  const { S, q } = K;
  const dens = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.exp(IB.lnBetaKernel(S.a, S.b, x, 1 - x)) / (x * (1 - x)));
  const A = new Chart(q('.ia'), { h: 260, pick: (v) => K.set({ x: +v.toFixed(3) }), hover: (v) => { const y = IB.ibeta(S.a, S.b, v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(3)}`, `I ${sig(y, 5)}`] }; } }, K.tip('ia'));
  const B = new Chart(q('.ibb'), { h: 260, pick: (v) => K.set({ x: +v.toFixed(3) }) }, K.tip('ibb'));
  function draw() {
    const xs = grid(300, 0, 1);
    A.set({ xd: [0, 1], yd: [0, 1.03], xl: 'x', series: [{ pts: xs.map((x) => [x, IB.ibeta(S.b, S.a, x)] as Pt), cls: 'sm dash' }, { pts: xs.map((x) => [x, IB.ibeta(S.a, S.b, x)] as Pt), cls: 's1' }], dots: [{ x: S.x, y: IB.ibeta(S.a, S.b, S.x), cls: 'dotr' }] });
    const eps = 1e-3, ds = grid(400, eps, 1 - eps).map((x) => [x, dens(x)] as Pt), top = Math.max(...ds.filter(([x]) => x > 0.02 && x < 0.98).map((p) => p[1]));
    B.set({ xd: [0, 1], yd: [0, top * 1.1], xl: 'x', series: [{ pts: ds, cls: 's1' }], areas: S.x > eps ? [{ pts: ds.filter(([x]) => x <= S.x).concat([[S.x, dens(S.x)]]), cls: 'fillb' }] : [], vlines: [{ x: S.x, cls: 'cross' }] });
    const d = getDigits(), r = IB.ibetaTails(S.a, S.b, S.x), rows: [string, string][] = [['Upper part 1 − I = I<sub>1−x</sub>(b, a)', sig(r.q, d)]];
    if (Number.isInteger(S.a) && Number.isInteger(S.b)) rows.push(['As a chance', `of ${S.a} or more successes in ${S.a + S.b - 1} trials, each with probability ${S.x}`]);
    if (S.x > 0 && S.x < 1) rows.push(['Same number as an F test', `F = ${sig((S.b * S.x) / (S.a * (1 - S.x)), 4)} with ${+(2 * S.a).toPrecision(4)} and ${+(2 * S.b).toPrecision(4)} degrees of freedom`]);
    rows.push(['Median: x where I = ½', sig(IB.ibetaInv(S.a, S.b, 0.5).x, d)], ['Accuracy', 'about 10<sup>−13</sup>, relative, in either tail (checked for a, b up to 10⁴)']);
    K.value(`I<sub>${S.x}</sub>(${S.a}, ${S.b}) = ${sig(r.p, d)}`, rows);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Confidence from small samples ---------------- */
type CS = { mode: string; n: number; C: number; m: number; s: number; N: number; k: number; p: number };
const coupons: CS = { mode: 'mean', n: 3, C: 95, m: 521, s: 9, N: 59, k: 0, p: 5 };
const ROWS = 60;
export const mountConfidence: MountFn = (el, _p, ctx) => {
  const K = appKit<CS>(el, ctx, {
    prefix: 'cf', init: coupons,
    presets: {
      c3: { label: 'Three tensile coupons, 521 ± 9 MPa', v: {} },
      c10: { label: 'Ten coupons, the same scatter', v: { n: 10 } },
      s59: { label: '59 parts tested, none failed: “95/95”', v: { mode: 'pass' } },
      s22: { label: '22 parts, none failed: “90/90”', v: { mode: 'pass', N: 22, C: 90, p: 10 } },
      s2: { label: '2 failures in 100', v: { mode: 'pass', N: 100, k: 2, p: 5 } },
    },
    selects: [{ key: 'mode', label: 'Kind of test', options: [['mean', 'Measured values: the mean'], ['pass', 'Pass or fail: failure rate']] }],
    specs: [
      { key: 'C', label: 'Confidence', unit: '%', min: 50, max: 99.9, step: 0.1 },
      { key: 'n', label: 'Readings n', unit: '', min: 2, max: 60, step: 1 },
      { key: 'm', label: 'Average of the readings', unit: '', min: -100000, max: 100000 },
      { key: 's', label: 'Their standard deviation s', unit: '', min: 0.001, max: 10000, log: true },
      { key: 'N', label: 'Parts tested', unit: '', min: 1, max: 1000, step: 1 },
      { key: 'k', label: 'Parts failed', unit: '', min: 0, max: 50, step: 1 },
      { key: 'p', label: 'Failure rate you must rule out', unit: '%', min: 0.1, max: 50, log: true },
    ],
    figs: `<div class="mean">
      <figure class="fig" data-dock="primary"><figcaption><span><b>${ROWS} imaginary repeats of your test</b> · each bar is one interval, in units of the true scatter; red bars miss the true mean</span><button type="button" class="ghost again" style="min-height:32px">New repeats</button></figcaption>
        <p class="small mute ct" style="margin:0 0 4px"></p><div style="position:relative"><svg class="chart st" role="img" aria-label="Simulated confidence intervals with the t factor"></svg></div>
        <p class="small mute cz" style="margin:10px 0 4px"></p><div style="position:relative"><svg class="chart sz" role="img" aria-label="The same samples with the normal factor"></svg></div></figure>
      <figure class="fig" style="margin-top:16px"><figcaption><span><b>What the shortcut really delivers</b> · confidence of x̄ ± z·s/√n</span>${legend([['s1', 'true confidence'], ['sm dash', 'claimed'], ['dotr', 'your n']])}</figcaption><div style="position:relative"><svg class="chart cv" role="img" aria-label="True confidence of the normal interval against the number of readings"></svg><div class="tip"></div></div></figure></div>
      <div class="pass">
      <figure class="fig"><figcaption><span><b>Chance of a result this good</b> · at most this many failures, if the true failure rate were p</span>${legend([['s1', 'your test'], ['dotr', 'upper limit on p']])}</figcaption><div style="position:relative"><svg class="chart oc" role="img" aria-label="Probability of the result against true failure rate"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:16px"><figcaption><span><b>Parts to test</b> to rule out that failure rate, against failures allowed</span>${legend([['s1', 'parts needed'], ['dotr', 'failures you had']])}</figcaption><div style="position:relative"><svg class="chart nn" role="img" aria-label="Number of parts needed against failures allowed"></svg><div class="tip"></div></div></figure></div>`,
    note: 'Measured values: the readings are independent and roughly normal. Pass or fail: parts are drawn at random from the population you want to speak about, and the number tested was fixed beforehand.',
  }, () => update());
  const { S, q } = K;
  // each kind of test shows only its own controls
  const wrap = (key: string) => q(`#cf-${key}-n`).closest('.c') as HTMLElement;
  const own: Record<string, HTMLElement[]> = { mean: ['n', 'm', 's'].map(wrap), pass: ['N', 'k', 'p'].map(wrap) };
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let rows: { n: number; r: CF.SampleRow[] } = { n: 0, r: [] };
  q('.again').addEventListener('click', () => { rows = { n: 0, r: [] }; update(); });
  const T = new Chart(q('.st'), { h: 150, ny: 3 }), Z = new Chart(q('.sz'), { h: 150, ny: 3 });
  const V = new Chart(q('.cv'), { h: 220, hover: (v) => { const n = Math.round(v), y = 100 * CF.zCoverage(n, CF.zFactor(S.C / 100)); return { x: n, pts: [{ y, cls: 'dot1' }], rows: [`${n} readings`, `${sig(y, 3)} %, not ${S.C} %`] }; } }, K.tip('cv'));
  const O = new Chart(q('.oc'), { h: 260, hover: (v) => { const y = 100 * IB.binomCdf(Math.min(S.k, S.N), S.N, v / 100); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`true rate ${sig(v, 3)} %`, `chance ${sig(y, 3)} %`] }; } }, K.tip('oc'));
  const N = new Chart(q('.nn'), { h: 220, hover: (v) => { const k = Math.round(v), y = CF.trialsNeeded(S.p / 100, S.C / 100, k); return { x: k, pts: [{ y, cls: 'dot1' }], rows: [`${k} failure${k === 1 ? '' : 's'} allowed`, `${y} parts`] }; } }, K.tip('nn'));
  function update() {
    const mean = S.mode === 'mean', C = S.C / 100;
    if (S.k > S.N) { K.set({ k: S.N }); return; } // sets the control too, and comes back here
    q('.mean').hidden = !mean; q('.pass').hidden = mean;
    own.mean.forEach((e) => { e.hidden = !mean; }); own.pass.forEach((e) => { e.hidden = mean; });
    if (mean) {
      if (rows.n !== S.n) rows = { n: S.n, r: CF.simulateMeans(S.n, ROWS, rnd) };
      const z = CF.zFactor(C), kt = CF.meanFactor(S.n, C), kz = z / Math.sqrt(S.n), t = kt * Math.sqrt(S.n);
      const draw = (c: Chart, f: number, lim: number) => {
        let miss = 0;
        c.set({ xd: [0, ROWS + 1], yd: [-lim, lim], xl: 'repeat', yl: 'true mean = 0', series: rows.r.map((r, i) => { const bad = Math.abs(r.mean) > f * r.s; if (bad) miss++; return { pts: [[i + 1, r.mean - f * r.s], [i + 1, r.mean + f * r.s]] as Pt[], cls: bad ? 'sr' : 's3' }; }) });
        return miss;
      };
      const ks = rows.r.map((r) => Math.abs(r.mean) + kt * r.s).sort((a, b) => a - b), lim = Math.max(1, ks[Math.floor(0.9 * ROWS)]);
      const a = draw(T, kt, lim), b = draw(Z, kz, lim);
      q('.ct').innerHTML = `With the t factor, ${sig(t, 4)}: <b>${a} of ${ROWS} miss</b> (${sig(ROWS * (1 - C), 2)} expected).`;
      q('.cz').innerHTML = `The same readings with the normal factor, ${sig(z, 3)}: <b>${b} of ${ROWS} miss</b> (${sig(ROWS * (1 - CF.zCoverage(S.n, z)), 2)} expected).`;
      const ns = Array.from({ length: 29 }, (_, i) => i + 2), cov = ns.map((n) => [n, 100 * CF.zCoverage(n, z)] as Pt);
      V.set({ xd: [2, 30], yd: [Math.min(cov[0][1], S.C) - 4, 100], xl: 'readings n', yl: '%', series: [{ pts: [[2, S.C], [30, S.C]], cls: 'sm dash' }, { pts: cov, cls: 's1' }], dots: S.n <= 30 ? [{ x: S.n, y: 100 * CF.zCoverage(S.n, z), cls: 'dotr' }] : [] });
      let n2 = S.n; while (CF.meanFactor(n2, C) > kt / 2) n2++;
      const h = kt * S.s, fmt = (v: number) => { const dp = Math.max(0, 2 - Math.floor(Math.log10(h || 1)) - 1); return v.toFixed(Math.min(8, dp)).replace('-', '−'); };
      K.readouts([
        [`${S.C} % interval for the mean`, `${fmt(S.m - h)} to ${fmt(S.m + h)}<small> (${fmt(S.m)} ± ${fmt(h)})</small>`, true],
        ['Factor on s/√n: Student’s t', `${sig(t, 4)}<small> (${S.n - 1} degree${S.n === 2 ? '' : 's'} of freedom)</small>`, true],
        [`With ${sig(z, 3)} instead, the real confidence is`, `${sig(100 * CF.zCoverage(S.n, z), 3)} %${S.C - 100 * CF.zCoverage(S.n, z) > 2 ? warn(`not ${S.C} %`) : ''}`],
        ['Readings to halve the interval (same s)', String(n2)],
      ], [
        ['Standard error s/√n', sig(S.s / Math.sqrt(S.n), 4)],
        ['Interval ÷ standard deviation, t/√n', sig(kt, 4)],
        ['Mean at least (one-sided)', fmt(S.m - (CF.meanFactor(S.n, 2 * C - 1) || 0) * S.s)],
        ['Incomplete beta function behind it', `I<sub>ν/(ν+t²)</sub>(ν/2, ½) = ${sig(IB.tTwoSided(S.n - 1, t), 3)} at ν = ${S.n - 1}`],
      ]);
    } else {
      const k = S.k, n = S.N, up = CF.failureUpper(k, n, C), two = CF.clopperPearson(k, n, C), p = S.p / 100, xm = Math.min(100, Math.max(100 * up * 2, S.p * 1.6));
      O.set({ xd: [0, xm], yd: [0, 118], yticks: [0, 25, 50, 75, 100], xl: 'true failure rate p, %', yl: 'chance, %', series: [{ pts: grid(200, 0, xm).map((v) => [v, 100 * IB.binomCdf(k, n, v / 100)] as Pt), cls: 's1' }], vlines: [{ x: S.p, cls: 'cross', label: `to rule out: ${sig(S.p, 3)} %` }], dots: [{ x: 100 * up, y: 100 * (k >= n ? 1 : 1 - C), cls: 'dotr' }] });
      const ks = Array.from({ length: Math.max(6, k + 3) }, (_, i) => i), need = ks.map((i) => [i, CF.trialsNeeded(p, C, i)] as Pt), nk = CF.trialsNeeded(p, C, k), ok = n >= nk;
      N.set({ xd: [0, ks.length - 1], yd: [0, need[need.length - 1][1] * 1.08], xl: 'failures allowed', yl: 'parts', series: [{ pts: need, cls: 's1' }], dots: [...need.map(([x, y]) => ({ x, y, cls: 'dot1', r: 3 })), { x: k, y: nk, cls: 'dotr', r: 5 }] });
      K.readouts([
        [`Failure rate is below (${S.C} % confidence)`, `${sig(100 * up, 3)} %`, true],
        [`Does this rule out ${sig(S.p, 3)} %?`, ok ? 'Yes' : `No${warn(`needs ${nk} parts with ${k} failure${k === 1 ? '' : 's'}`)}`, true],
        ['Observed rate', `${sig((100 * k) / n, 3)} %`],
        ['Parts needed with no failure at all', String(CF.trialsNeeded(p, C))],
      ], [
        [`Two-sided ${S.C} % interval (Clopper–Pearson)`, `${sig(100 * two.lo, 3)} % to ${sig(100 * two.hi, 3)} %`],
        ['Reliability shown, 1 − p', `${sig(100 * (1 - up), 4)} %`],
        ['Rule of three, 3/n (95 %, no failures)', k === 0 && S.C === 95 ? `${sig(Math.min(100, 300 / n), 3)} %` : 'does not apply'],
        ['Incomplete beta function behind it', `I<sub>1−p</sub>(n − k, k + 1) = ${sig(k >= n ? 1 : IB.ibetaTails(k + 1, n - k, up).q, 3)}`],
      ]);
    }
  }
  update();
  return () => { [T, Z, V, O, N].forEach((c) => c.destroy()); };
};
