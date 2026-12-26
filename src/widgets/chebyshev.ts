/* ==========================================================================
   Chebyshev widgets:
     • explorer: T_n and U_n, the equal ripple on [−1, 1] and the steep
       growth outside it; interpolation at Chebyshev points against equally
       spaced points (Runge's phenomenon);
     • low-pass filter designer: Butterworth and Chebyshev type I, Bode plot,
       step response, poles, and the Sallen–Key circuit with part values.
   Numerics: src/numerics/chebyshev.ts, src/numerics/filters.ts
   ========================================================================== */
import { chebyshevFns as CH, filterFns as FL } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, bindCtl, clampTo, ctlHtml, type CtlSpec, legend, minus, sig, finder } from './chart';
import { bindDigits, digitsHtml, getDigits as digitsNow } from './digits';

const roHtml = (rows: (string | boolean)[][]) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const txt = (x: number, y: number, s: string, anchor = 'start', fill = 'var(--ink)', size = 15) => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="var(--sans)">${s}</text>`;

/* ====================================================================== */
/* Explorer                                                                */
/* ====================================================================== */
const ES: Record<string, CtlSpec> = {
  n: { key: 'n', label: 'Degree n', unit: '', min: 0, max: 30, step: 1 },
  x: { key: 'x', label: 'x', unit: '', min: -1.3, max: 1.3, step: 0.001 },
  m: { key: 'm', label: 'Interpolation points (n + 1)', unit: '', min: 3, max: 81, step: 1 },
};
const FUNS: Record<string, { label: string; f: (x: number) => number }> = {
  runge: { label: '1/(1 + 25x²) (Runge)', f: (x) => 1 / (1 + 25 * x * x) },
  abs: { label: '|x| (a kink)', f: Math.abs },
  exp: { label: 'eˣ sin 3x (smooth)', f: (x) => Math.exp(x) * Math.sin(3 * x) },
};

export const mountChebyshevExplorer: MountFn = (el, _p, ctx) => {
  const P = ctx.params;
  const topOf = () => (S.kind === 'U' ? Math.max(3, S.n + 1.5) : 3);
  const S = { n: Math.round(P.num('n', 5)), x: P.num('x', 0.5), m: Math.round(P.num('m', 13)), kind: P.str('k', 'T') === 'U' ? 'U' : 'T', fn: P.str('fn', 'runge') };
  if (!FUNS[S.fn]) S.fn = 'runge';
  el.innerHTML = `<div class="cols2">
      <div>
      <figure class="fig" data-dock="primary"><figcaption><span><b class="kt">T<sub>n</sub>(x)</b> · <span class="kd">equal ripple inside [−1, 1], steep outside</span> · tap to evaluate</span>${legend([['s1', 'T<sub>n</sub> or U<sub>n</sub>'], ['dotm', 'zeros']])}</figcaption><div style="position:relative"><svg class="chart chx" role="img" aria-label="Chebyshev polynomial on and beyond [−1, 1]"></svg><div class="tip"></div></div></figure>
      <figure class="fig" style="margin-top:14px"><figcaption><span><b>Interpolating a function</b> through n + 1 points</span>${legend([['sm', 'the function'], ['s1', 'through Chebyshev points'], ['sr', 'through equally spaced points']])}</figcaption><div style="position:relative"><svg class="chart chi" role="img" aria-label="Interpolation through Chebyshev points and through equally spaced points"></svg><div class="tip"></div></div></figure>
      </div>
      <div><div class="ctl">
        <div class="c"><label for="ch-k"><span>Kind</span></label><select id="ch-k"><option value="T">First kind Tₙ (cos nθ)</option><option value="U">Second kind Uₙ</option></select></div>
        ${ctlHtml(ES.n, 'ch')}${ctlHtml(ES.x, 'ch')}
        <div class="c"><label for="ch-fn"><span>Function to interpolate</span></label><select id="ch-fn">${Object.entries(FUNS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></div>
        ${ctlHtml(ES.m, 'ch')}</div>
        <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>
    </div>`;
  const q = finder(el);
  const kSel = q<HTMLSelectElement>('#ch-k'), fSel = q<HTMLSelectElement>('#ch-fn'); kSel.value = S.kind; fSel.value = S.fn;
  const save = () => P.set({ n: S.n, x: S.x, m: S.m, k: S.kind, fn: S.fn });
  clampTo(S, Object.values(ES));
  const syncs = Object.values(ES).map((sp) => bindCtl(el, sp, 'ch', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'x' ? v : Math.round(v); save(); draw(); }));
  kSel.addEventListener('change', () => { S.kind = kSel.value; save(); draw(); });
  fSel.addEventListener('change', () => { S.fn = fSel.value; save(); draw(); });
  const val = (n: number, x: number) => (S.kind === 'U' ? CH.chebU(n, x) : CH.chebT(n, x));
  const ch = new Chart(q('.chx'), {
    h: 250,
    pick: (v) => { S.x = Math.max(-1.3, Math.min(1.3, +v.toFixed(3))); syncs.forEach((f) => f()); save(); draw(); },
    hover: (v) => ({ x: v, pts: [{ y: Math.max(-topOf(), Math.min(topOf(), val(S.n, v))), cls: 'dot1' }], rows: [`x = ${sig(v, 4)}`, `${S.kind}<sub>${S.n}</sub> ${sig(val(S.n, v), 5)}`] }),
  }, q('.chx').nextElementSibling as HTMLElement);
  const ci = new Chart(q('.chi'), { h: 220 }, q('.chi').nextElementSibling as HTMLElement);
  function draw() {
    const xs = Array.from({ length: 701 }, (_, i) => -1.3 + (2.6 * i) / 700);
    const top = topOf();
    q('.kt').innerHTML = `${S.kind}<sub>n</sub>(x)`; q('.kd').textContent = S.kind === 'T' ? 'equal ripple inside [−1, 1], steep outside' : 'ripple growing towards ±1, where it reaches n + 1';
    const zeros = S.kind === 'U' ? Array.from({ length: S.n }, (_, k) => Math.cos(((k + 1) * Math.PI) / (S.n + 1))) : CH.chebZeros(S.n);
    ch.set({ xd: [-1.3, 1.3], yd: [-top, top], xl: 'x', series: [{ pts: xs.map((x) => [x, Math.max(-top * 1.2, Math.min(top * 1.2, val(S.n, x)))] as [number, number]), cls: 's1' }], dots: zeros.map((z) => ({ x: z, y: 0, cls: 'dotm', r: S.n > 15 ? 2 : 3 })), vlines: [{ x: -1, cls: 'cross' }, { x: 1, cls: 'cross' }, { x: S.x, cls: 'cross' }] });
    const d = digitsNow(), v = val(S.n, S.x);
    q('.big').innerHTML = `${S.kind}<sub>${S.n}</sub>(${sig(S.x, 6)}) = ${sig(v, d)}`;
    const inside = Math.abs(S.x) <= 1;
    q('dl').innerHTML = (inside ? `<dt>θ = arccos x</dt><dd>${sig(Math.acos(S.x), 6)} rad</dd><dt>Check</dt><dd>${S.kind === 'T' ? `cos nθ = ${sig(Math.cos(S.n * Math.acos(S.x)), d)}` : Math.abs(S.x) === 1 ? `limit of sin((n+1)θ)/sin θ: ${S.x < 0 ? '(−1)<sup>n</sup>' : ''}(n + 1) = ${sig(S.x ** S.n * (S.n + 1), d)}` : `sin((n+1)θ)/sin θ = ${sig(Math.sin((S.n + 1) * Math.acos(S.x)) / Math.sin(Math.acos(S.x)), d)}`}</dd>`
      : `<dt>Outside [−1, 1]</dt><dd>${S.kind === 'T' ? `|T<sub>n</sub>| = cosh(n arccosh |x|) = ${sig(Math.cosh(S.n * Math.acosh(Math.abs(S.x))), d)}` : '|U<sub>n</sub>| = (r<sup>n+1</sup> − r<sup>−n−1</sup>)/(r − 1/r), r = |x| + √(x² − 1)'}</dd>`)
      + `<dt>Leading coeff.</dt><dd>${S.n === 0 ? 1 : 2 ** (S.kind === 'T' ? S.n - 1 : S.n)}</dd>`
      + (S.n ? `<dt>Best monic max</dt><dd>2<sup>1−n</sup> = ${sig(2 ** (1 - S.n), 4)}, reached by T<sub>n</sub>/2<sup>n−1</sup></dd>` : '<dt>Best monic max</dt><dd>1 (the monic constant is 1)</dd>');
    // interpolation
    const f = FUNS[S.fn].f, n = S.m - 1, c = CH.chebCoefficients(f, n), eq = CH.equispacedInterpolant(f, n);
    const ys = xs.filter((x) => Math.abs(x) <= 1);
    const eqPts = ys.map((x) => [x, eq(x)] as [number, number]), lo = Math.min(...ys.map(f)), hi = Math.max(...ys.map(f)), pad = 0.3 * (hi - lo);
    ci.set({ xd: [-1, 1], yd: [lo - pad, hi + pad], xl: 'x', series: [{ pts: ys.map((x) => [x, f(x)] as [number, number]), cls: 'sm' }, { pts: eqPts.map(([x, y]) => [x, Math.max(lo - 2 * pad, Math.min(hi + 2 * pad, y))] as [number, number]), cls: 'sr' }, { pts: ys.map((x) => [x, CH.clenshaw(c, x)] as [number, number]), cls: 's1' }], dots: CH.chebExtrema(n).map((x) => ({ x, y: f(x), cls: 'dot1', r: 2.5 })) });
    const eC = CH.maxError(f, (x) => CH.clenshaw(c, x)), eE = CH.maxError(f, eq);
    q('dl').innerHTML += `<dt>Error, ${S.m} points</dt><dd>Chebyshev ${sig(eC, 2)}; equally spaced ${sig(eE, 2)}</dd>`;
  }
  draw();
  const undig = bindDigits(q('.evalbox'), draw);
  return () => { undig(); ch.destroy(); ci.destroy(); };
};

/* ====================================================================== */
/* Low-pass filter designer                                                */
/* ====================================================================== */
const FS: Record<string, CtlSpec> = {
  n: { key: 'n', label: 'Order n', unit: '', min: 1, max: 10, step: 1 },
  fc: { key: 'fc', label: 'Passband edge f<sub>p</sub>', unit: 'Hz', min: 1, max: 1e6, log: true },
  r: { key: 'r', label: 'Ripple (Chebyshev) / loss at f<sub>p</sub> (Butterworth)', unit: 'dB', min: 0.01, max: 3, log: true },
  fs: { key: 'fs', label: 'Stopband from f<sub>s</sub>', unit: 'Hz', min: 1, max: 1e7, log: true },
  as: { key: 'as', label: 'Required attenuation there', unit: 'dB', min: 6, max: 120, step: 1 },
};
type FSt = { kind: FL.Kind; n: number; fc: number; r: number; fs: number; as: number };
const FP: Record<string, FSt & { label: string }> = {
  adc: { label: 'Anti-aliasing for a 10 kHz ADC: 1 kHz signal, 40 dB at 5 kHz', kind: 'chebyshev', n: 3, fc: 1000, r: 1, fs: 5000, as: 40 },
  audio: { label: 'Audio: flat to 20 kHz, 60 dB by 40 kHz', kind: 'chebyshev', n: 8, fc: 20000, r: 0.1, fs: 40000, as: 60 },
  audioE: { label: 'Audio, elliptic: the same 0.1 dB to 20 kHz and 60 dB by 40 kHz', kind: 'elliptic', n: 6, fc: 20000, r: 0.1, fs: 40000, as: 60 },
  sensor: { label: 'Load-cell noise: 1 dB to 10 Hz, 40 dB at 30 Hz (Butterworth)', kind: 'butterworth', n: 5, fc: 10, r: 1, fs: 30, as: 40 },
};
const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
const nearestE24 = (v: number) => { const dec = 10 ** Math.floor(Math.log10(v)); let best = E24[0] * dec; for (const m of [...E24, 10]) { const c = m * dec; if (Math.abs(Math.log(c / v)) < Math.abs(Math.log(best / v))) best = c; } return best; };
const fmtC = (c: number) => (c >= 1e-6 ? `${sig(c * 1e6, 3)} µF` : c >= 1e-9 ? `${sig(c * 1e9, 3)} nF` : `${sig(c * 1e12, 3)} pF`);

/** Cascade of unity-gain Sallen–Key stages (and an RC section for odd order), with capacitor values for R = 10 kΩ. */
function circuitScene(st: { w0: number; Q: number }[], wp: number, R: number): string {
  const H = 190, n = st.length, cw = 200, y = 80;
  let g = '';
  g += `<line x1="10" x2="40" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/>${txt(10, y - 10, 'in', 'start', 'var(--ink)', 14)}`;
  st.forEach((s, i) => {
    const x0 = 40 + i * cw, real = Number.isNaN(s.Q), w0 = s.w0 * wp;
    if (real) {
      const C = 1 / (w0 * R);
      g += `<rect x="${x0 + 8}" y="${y - 7}" width="40" height="14" fill="none" stroke="var(--ink)" stroke-width="1.6"/><line x1="${x0}" x2="${x0 + 8}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/><line x1="${x0 + 48}" x2="${x0 + cw - 46}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/>`;
      // a follower buffers the RC, so the next stage does not load it
      const bx = x0 + cw - 46;
      g += `<path d="M${bx},${y - 22} L${bx},${y + 22} L${bx + 34},${y} Z" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.6"/><text x="${bx + 3}" y="${y + 4}" fill="var(--ink)" font-size="13" font-family="var(--sans)">×1</text><line x1="${bx + 34}" x2="${x0 + cw}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/>` + txt(bx + 17, y + 40, 'buffer', 'middle', 'var(--mute)', 13);
      g += `<line x1="${x0 + 66}" x2="${x0 + 66}" y1="${y}" y2="${y + 30}" stroke="var(--ink)" stroke-width="1.6"/><line x1="${x0 + 56}" x2="${x0 + 76}" y1="${y + 30}" y2="${y + 30}" stroke="var(--ink)" stroke-width="2"/><line x1="${x0 + 56}" x2="${x0 + 76}" y1="${y + 36}" y2="${y + 36}" stroke="var(--ink)" stroke-width="2"/><line x1="${x0 + 66}" x2="${x0 + 66}" y1="${y + 36}" y2="${y + 50}" stroke="var(--ink)" stroke-width="1.6"/>`;
      g += txt(x0 + 28, y - 14, 'R', 'middle', 'var(--ink)', 14) + txt(x0 + 66, y + 72, `C ${fmtC(C)}`, 'middle', 'var(--ink)', 15) + txt(x0 + 66, y + 90, `(${fmtC(nearestE24(C))})`, 'middle', 'var(--mute)', 14) + txt(x0 + 66, y + 108, `RC at ${sig(w0 / (2 * Math.PI), 3)} Hz`, 'middle', 'var(--mute)', 14);
    } else {
      const { Cf, Cg } = FL.sallenKey(w0, s.Q, R), ox = x0 + cw - 46;
      // two resistors, op-amp follower, feedback C over R2-to-output, ground C from the op-amp input
      g += `<line x1="${x0}" x2="${x0 + 6}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/><rect x="${x0 + 6}" y="${y - 6}" width="26" height="12" fill="none" stroke="var(--ink)" stroke-width="1.5"/><line x1="${x0 + 32}" x2="${x0 + 44}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/><rect x="${x0 + 44}" y="${y - 6}" width="26" height="12" fill="none" stroke="var(--ink)" stroke-width="1.5"/><line x1="${x0 + 70}" x2="${ox}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/>`;
      g += `<path d="M${ox},${y - 22} L${ox},${y + 22} L${ox + 34},${y} Z" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.6"/><text x="${ox + 3}" y="${y + 4}" fill="var(--ink)" font-size="13" font-family="var(--sans)">×1</text><line x1="${ox + 34}" x2="${x0 + cw}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1.6"/>`;
      // feedback capacitor from the node between the resistors to the output
      g += `<line x1="${x0 + 38}" x2="${x0 + 38}" y1="${y}" y2="${y - 36}" stroke="var(--ink)" stroke-width="1.4"/><line x1="${x0 + 38}" x2="${x0 + 50}" y1="${y - 36}" y2="${y - 36}" stroke="var(--ink)" stroke-width="1.4"/><line x1="${x0 + 50}" x2="${x0 + 50}" y1="${y - 44}" y2="${y - 28}" stroke="var(--ink)" stroke-width="2"/><line x1="${x0 + 56}" x2="${x0 + 56}" y1="${y - 44}" y2="${y - 28}" stroke="var(--ink)" stroke-width="2"/><line x1="${x0 + 56}" x2="${ox + 40}" y1="${y - 36}" y2="${y - 36}" stroke="var(--ink)" stroke-width="1.4"/><line x1="${ox + 40}" x2="${ox + 40}" y1="${y - 36}" y2="${y}" stroke="var(--ink)" stroke-width="1.4"/>`;
      // ground capacitor at the + input
      g += `<line x1="${ox - 8}" x2="${ox - 8}" y1="${y}" y2="${y + 28}" stroke="var(--ink)" stroke-width="1.4"/><line x1="${ox - 18}" x2="${ox + 2}" y1="${y + 28}" y2="${y + 28}" stroke="var(--ink)" stroke-width="2"/><line x1="${ox - 18}" x2="${ox + 2}" y1="${y + 34}" y2="${y + 34}" stroke="var(--ink)" stroke-width="2"/><line x1="${ox - 8}" x2="${ox - 8}" y1="${y + 34}" y2="${y + 46}" stroke="var(--ink)" stroke-width="1.4"/>`;
      g += txt(x0 + cw / 2, y - 52, `C<tspan font-size="11" dy="4">f</tspan><tspan dy="-4"> ${fmtC(Cf)} (${fmtC(nearestE24(Cf))})</tspan>`, 'middle', 'var(--ink)', 15);
      g += txt(x0 + cw / 2, y + 72, `C<tspan font-size="11" dy="4">g</tspan><tspan dy="-4"> ${fmtC(Cg)} (${fmtC(nearestE24(Cg))})</tspan>`, 'middle', 'var(--ink)', 15);
      g += txt(x0 + cw / 2, y + 92, `f₀ ${sig(w0 / (2 * Math.PI), 3)} Hz, Q ${sig(s.Q, 3)}`, 'middle', 'var(--mute)', 14);
    }
  });
  g += txt(40 + n * cw + 4, y - 10, 'out', 'start', 'var(--ink)', 14);
  const vb = 40 + n * cw + 40;
  // scrolls sideways rather than shrinking its labels below about 12 px
  return `<svg viewBox="0 0 ${vb} ${H}" style="display:block;width:max(100%, ${Math.round(vb * 0.85)}px);max-width:${vb * 1.3}px" role="img" aria-label="The filter as a cascade of Sallen–Key op-amp stages with capacitor values">${g}</svg>`;
}

/** Elliptic stages as blocks: each a notch biquad (zeros on the jω axis need more than a Sallen–Key low-pass). */
function blockScene(st: { w0: number; Q: number; wz?: number }[], wp: number): string {
  const n = st.length, bw = 150, gap = 26, W = 40 + n * (bw + gap) + 30, H = 150, y = 60;
  let g = `<line x1="8" x2="40" y1="${y + 30}" y2="${y + 30}" stroke="var(--ink)" stroke-width="1.6"/>${txt(8, y + 20, 'in', 'start', 'var(--ink)', 14)}`;
  st.forEach((s, i) => {
    const x0 = 40 + i * (bw + gap), hz = (w: number) => sig((w * wp) / (2 * Math.PI), 3);
    g += `<rect x="${x0}" y="${y}" width="${bw}" height="60" rx="6" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>`;
    if (Number.isNaN(s.Q)) g += txt(x0 + bw / 2, y + 26, 'RC + buffer', 'middle', 'var(--ink)', 14) + txt(x0 + bw / 2, y + 46, `${hz(s.w0)} Hz`, 'middle', 'var(--mute)', 13);
    else g += txt(x0 + bw / 2, y + 22, `notch biquad, Q ${sig(s.Q, 3)}`, 'middle', 'var(--ink)', 14) + txt(x0 + bw / 2, y + 40, `f₀ ${hz(s.w0)} Hz`, 'middle', 'var(--mute)', 13) + txt(x0 + bw / 2, y + 56, `notch f<tspan font-size="10" dy="3">z</tspan><tspan dy="-3"> ${hz(s.wz ?? NaN)} Hz</tspan>`, 'middle', 'var(--red)', 13);
    g += `<line x1="${x0 + bw}" x2="${x0 + bw + gap}" y1="${y + 30}" y2="${y + 30}" stroke="var(--ink)" stroke-width="1.6"/>`;
  });
  g += txt(W - 26, y + 20, 'out', 'start', 'var(--ink)', 14);
  g += txt(8, H - 12, 'each notch puts a zero of gain in the stopband: the dips in the gain plot', 'start', 'var(--mute)', 13);
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:max(100%, ${Math.round(W * 0.85)}px);max-width:${W * 1.3}px" role="img" aria-label="The elliptic filter as a cascade of notch biquad stages">${g}</svg>`;
}

export const mountLowpass: MountFn = (el, _p, ctx) => {
  const P = ctx.params, d0 = FP.adc;
  const kn = P.str('kind', d0.kind);
  const S: FSt = { kind: (kn === 'butterworth' || kn === 'elliptic' ? kn : 'chebyshev'), n: Math.round(P.num('n', d0.n)), fc: P.num('fc', d0.fc), r: P.num('r', d0.r), fs: P.num('fs', d0.fs), as: P.num('as', d0.as) };
  el.innerHTML = `<div class="inst"><div class="figs">
      <figure class="fig"><figcaption><span class="circap"></span></figcaption><div class="scene scroll" style="overflow-x:auto"></div></figure>
      <figure class="fig" data-dock="primary" style="margin-top:18px"><figcaption><span><b>Gain</b> against frequency (Bode plot)</span>${legend([['s1', 'this filter'], ['sm', 'the other two types, same order'], ['sr dash', 'stopband requirement']])}</figcaption><div style="position:relative"><svg class="chart lpg" role="img" aria-label="Filter gain in decibels against log frequency"></svg><div class="tip"></div></div></figure>
      <dl class="readouts key4"></dl><details class="more"><summary>More outputs</summary><dl class="readouts rest"></dl></details>
      <figure class="fig" style="margin-top:18px"><figcaption><span><b>Step response</b> and <b>poles</b></span>${legend([['s1', 'this filter'], ['sm', 'the other types'], ['dotr', 'poles of this filter'], ['dot1', 'its zeros (elliptic)']])}</figcaption><div style="position:relative"><svg class="chart lps" role="img" aria-label="Step response"></svg><div class="tip"></div></div><div style="position:relative;margin-top:8px"><svg class="chart lpp" role="img" aria-label="Pole positions in the s-plane"></svg><div class="tip"></div></div></figure>
    </div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(FP).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
      <div class="c"><label for="lp-kind"><span>Type</span></label><select id="lp-kind"><option value="butterworth">Butterworth (maximally flat)</option><option value="chebyshev">Chebyshev type I (equal ripple)</option><option value="elliptic">Elliptic / Cauer (ripple in both bands)</option></select></div>
      ${Object.values(FS).map((s) => ctlHtml(s, 'lp')).join('')}
      <button type="button" class="ghost mk">Use the lowest order that meets the stopband</button><p class="note mknote" hidden></p>
      <p class="note">Ideal op-amps and exact part values. Real stages need an op-amp with gain-bandwidth well above f₀·Q, and 1–2 % capacitors for high-Q stages.</p>
      <button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el);
  const kSel = q<HTMLSelectElement>('#lp-kind'); kSel.value = S.kind;
  const save = () => P.set({ ...S });
  clampTo(S, Object.values(FS));
  const syncs = Object.values(FS).map((sp) => bindCtl(el, sp, 'lp', () => (S as unknown as Record<string, number>)[sp.key], (v) => { (S as unknown as Record<string, number>)[sp.key] = sp.key === 'n' ? Math.round(v) : v; save(); update(); }));
  kSel.addEventListener('change', () => { S.kind = kSel.value as FL.Kind; save(); update(); });
  const setAll = (o: FSt) => { Object.assign(S, o); syncs.forEach((f) => f()); kSel.value = S.kind; save(); update(); };
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const { label: _l, ...p } = FP[b.dataset.p!]; setAll(p); });
  q('.reset').addEventListener('click', () => { const { label: _l, ...p } = d0; setAll(p); });
  q('.mk').addEventListener('click', () => {
    if (S.fs <= S.fc) return;
    const need = FL.minOrder(S.kind, S.r, S.as, S.fs / S.fc), note = q('.mknote');
    note.hidden = need <= 10; note.textContent = need > 10 ? `This needs order ${need}; the designer stops at 10. Try another type, a wider transition or less attenuation.` : '';
    setAll({ ...S, n: Math.max(1, Math.min(10, need)) });
  });
  const lt = (v: number) => (Math.abs(v - Math.round(v)) > 1e-9 ? '' : `10<tspan dy="-5" font-size="10">${minus(Math.round(v))}</tspan>`);
  // Butterworth is specified by its loss r at f_p: its −3 dB point is f_p × k
  const norm = (kind: FL.Kind) => (kind === 'butterworth' ? FL.butterworth3dB(S.n, S.r) : 1);
  // the elliptic design is made for this stopband edge: selectivity f_p/f_s (kept below 1)
  const spec = (kind: FL.Kind): FL.Spec => ({ kind, n: S.n, rippleDb: S.r, sel: Math.min(0.999, S.fc / S.fs) });
  const NAME: Record<FL.Kind, string> = { butterworth: 'Butterworth', chebyshev: 'Chebyshev', elliptic: 'Elliptic' };
  const KINDS: FL.Kind[] = ['butterworth', 'chebyshev', 'elliptic'];
  const gain = (kind: FL.Kind, f: number) => FL.gainDb(spec(kind), (f / S.fc) / norm(kind));
  const cg = new Chart(q('.lpg'), { h: 250, xf: lt, hover: (lf) => { const f = 10 ** lf; return { x: lf, pts: [{ y: Math.max(-120, gain(S.kind, f)), cls: 'dot1' }], rows: [`${sig(f, 3)} Hz`, ...KINDS.map((k) => `${k === S.kind ? '<b>' : ''}${NAME[k]} ${sig(gain(k, f), 3)} dB${k === S.kind ? '</b>' : ''}`)] }; } }, q('.lpg').nextElementSibling as HTMLElement);
  const cs = new Chart(q('.lps'), { h: 190 }, q('.lps').nextElementSibling as HTMLElement);
  const cp = new Chart(q('.lpp'), { h: 190 }, q('.lpp').nextElementSibling as HTMLElement);
  function update() {
    const others = KINDS.filter((k) => k !== S.kind);
    const lf0 = Math.log10(S.fc) - 1.5, lf1 = Math.log10(Math.max(S.fc * 30, S.fs * 3)), lfs = Array.from({ length: 400 }, (_, i) => lf0 + ((lf1 - lf0) * i) / 399);
    const line = (k: FL.Kind) => lfs.map((lf) => [lf, Math.max(-125, gain(k, 10 ** lf))] as [number, number]);
    cg.set({ xd: [lf0, lf1], yd: [-Math.max(80, S.as + 20, S.kind === 'elliptic' ? Math.ceil(-Math.max(...lfs.map((lf) => 10 ** lf).filter((f) => f > S.fs).map((f) => gain('elliptic', f))) / 20) * 20 + 20 : 0), 5], xl: 'frequency (Hz, log scale)', yl: 'gain (dB)', series: [...others.map((k) => ({ pts: line(k), cls: 'sm' })), { pts: [[Math.log10(S.fs), -S.as], [lf1, -S.as]], cls: 'sr dash' }, { pts: line(S.kind), cls: 's1' }], vlines: [{ x: Math.log10(S.fc), cls: 'cross', label: 'fₚ' }, { x: Math.log10(S.fs), cls: 'cross', label: 'fₛ' }] });
    const wp = 2 * Math.PI * S.fc;
    const stg = FL.stages(spec(S.kind)).map((s) => ({ w0: s.w0 * norm(S.kind), Q: s.Q, wz: s.wz }));
    q('.circap').innerHTML = S.kind === 'elliptic' ? '<b>The circuit</b> · one notch biquad per pole pair (each sets f₀, Q and a notch frequency f<sub>z</sub>), plus a buffered RC for odd order' : '<b>The circuit</b> · unity-gain Sallen–Key stages (each op-amp a ×1 follower), every R = 10 kΩ, nearest E24 capacitor in brackets';
    q('.scene').innerHTML = S.kind === 'elliptic' ? blockScene(stg, wp) : circuitScene(stg, wp, 10e3);
    const sr = (k: FL.Kind) => { const r = FL.stepResponse(spec(k), 30 * norm(k) ** -1 + 10, 3000); const sc = norm(k) * wp; const g0 = FL.dcGain(spec(k)); return r.t.map((t, i) => [(t / sc) * 1000, r.y[i] / g0] as [number, number]); };
    const a = sr(S.kind), tEnd = a[a.length - 1][0];
    cs.set({ xd: [0, tEnd], yd: [0, 1.4], xl: 'time (ms)', yl: 'output', series: [...others.map((k) => ({ pts: sr(k).filter(([t]) => t <= tEnd), cls: 'sm' })), { pts: a, cls: 's1' }] });
    const ps = FL.poles(spec(S.kind)).map((p) => ({ re: p.re * norm(S.kind), im: p.im * norm(S.kind) })), po = others.flatMap((k) => FL.poles(spec(k)).map((p) => ({ re: p.re * norm(k), im: p.im * norm(k) })));
    const zs = FL.zeros(spec(S.kind));
    const R0 = Math.max(1.3, ...ps.map((p) => Math.hypot(p.re, p.im)), ...po.map((p) => Math.hypot(p.re, p.im)), zs.length ? Math.min(...zs) : 0) * 1.1;
    const far = zs.filter((z) => z >= R0);
    cp.set({ xd: [-R0, 0.3 * R0], yd: [-R0, R0], texts: far.length ? [{ x: -0.96 * R0, y: 0.88 * R0, s: `beyond this plot: zeros at ${far.map((z) => `±${sig(z, 3)}j`).join(', ')}` }] : [], xl: 'Re s / ωₚ (red: this filter)', yl: 'Im s / ωₚ', series: [], dots: [...po.map((p) => ({ x: p.re, y: p.im, cls: 'dotm', r: 3 })), ...ps.map((p) => ({ x: p.re, y: p.im, cls: 'dotr', r: 4 })), ...zs.filter((z) => z < R0).flatMap((z) => [{ x: 0, y: z, cls: 'dot1', r: 4 }, { x: 0, y: -z, cls: 'dot1', r: 4 }])] });
    const gs = gain(S.kind, S.fs), ok = S.fs > S.fc, need = ok ? FL.minOrder(S.kind, S.r, S.as, S.fs / S.fc) : NaN;
    const over = Math.max(...a.map(([, y]) => y)) - 1;
    q('.key4').innerHTML = roHtml([
      [`Attenuation at f<sub>s</sub> = ${sig(S.fs, 3)} Hz`, `${sig(-gs, 3)}<small>dB</small> ${-gs >= S.as ? '✓ meets it' : '✗ short of ' + sig(S.as, 3) + ' dB'}`, true],
      ['Lowest order that meets it', Number.isFinite(need) ? `${need} (${others.map((k) => `${NAME[k]} ${FL.minOrder(k, S.r, S.as, S.fs / S.fc)}`).join(', ')})` : '— (f<sub>s</sub> must exceed f<sub>p</sub>)', true],
      ['Step overshoot', `${sig(100 * Math.max(0, over), 3)} %`],
      S.kind === 'elliptic' ? ['Stages needed', `${stg.filter((s) => !Number.isNaN(s.Q)).length} notch biquads${stg.some((s) => Number.isNaN(s.Q)) ? ' + a buffered RC' : ''} (1–4 op-amps each, by circuit)`] : ['Op-amps needed', String(stg.filter((s) => !Number.isNaN(s.Q)).length + (stg.some((s) => Number.isNaN(s.Q)) ? 1 : 0))],
    ]);
    const f3 = crossing();
    q('.rest').innerHTML = roHtml([
      ['Stages (f₀, Q)', stg.map((s) => (Number.isNaN(s.Q) ? `RC at ${sig((s.w0 * wp) / (2 * Math.PI), 3)} Hz` : `${sig((s.w0 * wp) / (2 * Math.PI), 3)} Hz, Q ${sig(s.Q, 3)}${s.wz ? `, notch ${sig((s.wz * wp) / (2 * Math.PI), 4)} Hz` : ''}`)).join('; ')],
      ...(S.kind === 'elliptic' && ok ? [['Stopband floor', `at least ${sig(FL.ellipticDesign(S.n, S.r, Math.min(0.999, S.fc / S.fs)).As, 4)} dB everywhere above f<sub>s</sub> (equal ripple)`]] : []),
      ['−3 dB frequency', f3 > 0 ? `${sig(f3 * S.fc, 4)} Hz` : 'never reaches −3 dB'],
      ['Passband edge definition', S.kind !== 'butterworth' ? `gain ripples between 0 and −${sig(S.r, 3)} dB up to f<sub>p</sub>` : `−${sig(S.r, 3)} dB at f<sub>p</sub> (−3 dB at ${sig(norm('butterworth'), 4)} f<sub>p</sub>)`],
      ['DC gain', S.kind !== 'butterworth' && S.n % 2 === 0 ? `plotted −${sig(S.r, 3)} dB (even order starts at the bottom of the ripple); the unity-gain circuit drawn above gives 0 dB, so its ripple sits between 0 and +${sig(S.r, 3)} dB` : '0 dB'],
    ]);
    /** First frequency (in units of f_p) where the gain falls through −3 dB; 0 if it never does (an elliptic filter with a shallow stopband). */
    function crossing() {
      const N = 4000, at = (i: number) => 0.01 * 1e4 ** (i / N), low = (u: number) => gain(S.kind, u * S.fc) <= -3.0103;
      for (let i = 1; i <= N; i++) if (low(at(i))) { let lo = at(i - 1), hi = at(i); for (let k = 0; k < 60; k++) { const m = Math.sqrt(lo * hi); if (low(m)) hi = m; else lo = m; } return hi; }
      return 0;
    }
  }
  update();
  return () => { cg.destroy(); cs.destroy(); cp.destroy(); };
};
