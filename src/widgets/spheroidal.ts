/* ==========================================================================
   Spheroidal wave function explorer, and windows for spectrum analysis
   Numerics: src/numerics/spheroidal.ts, src/numerics/windows.ts
   ========================================================================== */
import { spheroidalFns as SP, windowFns as WN, legendreFns as LG } from '../numerics';
import type { MountFn } from '../app/params';
import { Chart, minus, sig } from './chart';
import { getDigits } from './digits';
import { appKit, explorerKit, fig, warn } from './kit';

type Pt = [number, number];
const grid = (n: number, a: number, b: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------------- Explorer ---------------- */
let share: Pt[][] | null = null; // Λₙ against γ, n = 0…5: the same for every setting
export const mountSpheroidalExplorer: MountFn = (el, _p, ctx) => {
  const K = explorerKit(el, ctx, {
    prefix: 'sw', init: { n: 0, g: 6, x: 0.5 },
    specs: [{ key: 'n', label: 'Order n', unit: '', min: 0, max: 12, step: 1 }, { key: 'g', label: 'Parameter γ', unit: '', min: 0.01, max: 25 }, { key: 'x', label: 'Evaluate at x', unit: '', min: -1, max: 1, step: 0.01 }],
    a: { cls: 'wa', title: '<b>Ps<sub>n</sub>(x, γ²)</b> beside the Legendre polynomial it grows from', aria: 'Spheroidal wave function', lg: [['s1', 'Ps<sub>n</sub>'], ['sm dash', 'P<sub>n</sub>(x), γ = 0']] },
    b: { cls: 'wb', title: '<b>Share of the energy kept</b>, Λ<sub>n</sub>', aria: 'Energy concentration against gamma', lg: [['s1', 'chosen n'], ['sm thin', 'n = 0 to 5'], ['dotr', 'this γ']] },
  }, () => draw());
  const { S, q } = K;
  let P = SP.prolate(S.n, S.g);
  const A = new Chart(q('.wa'), { h: 260, pick: (v) => K.set({ x: +v.toFixed(2) }), hover: (v) => { const y = P.ps(v); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`x = ${v.toFixed(2)}`, `Ps ${sig(y, 5)}`] }; } }, K.tip('wa'));
  const B = new Chart(q('.wb'), { h: 260 }, K.tip('wb'));
  const curve = (n: number) => grid(50, 0, 25).map((g) => [g, g ? SP.prolate(n, g).Lambda : 0] as Pt);
  share ??= [0, 1, 2, 3, 4, 5].map(curve);
  function draw() {
    P = SP.prolate(S.n, S.g);
    const xs = grid(300, -1, 1), p = xs.map((x) => [x, P.ps(x)] as Pt), l = xs.map((x) => [x, LG.legendreP(S.n, x)] as Pt), m = Math.max(1, ...p.map((v) => Math.abs(v[1]))) * 1.08;
    A.set({ xd: [-1, 1], yd: [S.n === 0 ? 0 : -m, m], xl: 'x', series: [{ pts: l, cls: 'sm dash' }, { pts: p, cls: 's1' }], dots: [{ x: S.x, y: P.ps(S.x), cls: 'dotr' }] });
    share![S.n] ??= curve(S.n);
    B.set({ xd: [0, 25], yd: [0, 1.04], xl: 'γ = half-bandwidth × half-length', series: [...share!.slice(0, 6).filter((_, n) => n !== S.n).map((pts) => ({ pts, cls: 'sm thin' })), { pts: share![S.n], cls: 's1' }], dots: [{ x: S.g, y: P.Lambda, cls: 'dotr' }] });
    const d = getDigits(), out = 1 - P.Lambda;
    K.value(`Ps<sub>${S.n}</sub>(${minus(S.x)}, ${+(S.g * S.g).toPrecision(5)}) = ${sig(P.ps(S.x), d)}`, [
      ['Eigenvalue λ (DLMF 30.2.1)', sig(P.lambda, d)],
      ['Share of the energy kept, Λ', out < 1e-14 ? '1, to 14 digits' : out < 1e-3 ? `1 − ${sig(out, 2)}` : sig(P.Lambda, d)],
      ['How many are kept, 2γ/π', sig((2 * S.g) / Math.PI, 3)],
      ['Method', 'eigenvector of the three-term relation for the Legendre coefficients (DLMF 30.8.4)'],
      ['Accuracy', 'about 10<sup>−14</sup> (checked for γ ≤ 20, n ≤ 9)'],
    ]);
  }
  draw();
  return () => { K.undig(); A.destroy(); B.destroy(); };
};

/* ---------------- Windows for spectrum analysis ---------------- */
type W = WN.WindowName;
const NAMES: Record<W, string> = { rect: 'None (rectangular)', hann: 'Hann', 'blackman-harris': 'Blackman–Harris', 'flat-top': 'Flat-top', kaiser: 'Kaiser', slepian: 'Slepian (DPSS)' };
const ORDER: W[] = ['rect', 'hann', 'blackman-harris', 'flat-top', 'kaiser', 'slepian'];
type SS = { win: string; N: string; NW: number; fs: number; f1: number; f2: number; db: number };
const gear: SS = { win: 'slepian', N: '256', NW: 3, fs: 10000, f1: 1020, f2: 1400, db: -60 };
export const mountSpectrumWindows: MountFn = (el, _p, ctx) => {
  const K = appKit<SS>(el, ctx, {
    prefix: 'wn', init: gear,
    presets: {
      gear: { label: 'Gear tone 1000 times weaker than the motor tone', v: {} },
      none: { label: 'The same record without a window', v: { win: 'rect' } },
      hann: { label: 'With the usual Hann window', v: { win: 'hann' } },
      close: { label: 'Two equal tones 60 Hz apart: a window can hide one', v: { f2: 1080, db: 0, win: 'blackman-harris' } },
      flat: { label: 'Reading an amplitude to 0.1 %: flat-top', v: { win: 'flat-top', f2: 2500, db: -40 } },
    },
    selects: [{ key: 'win', label: 'Window', options: ORDER.map((k) => [k, NAMES[k]]) }, { key: 'N', label: 'Samples in the record', options: ['64', '128', '256', '512', '1024'].map((v) => [v, v]) }],
    specs: [
      { key: 'NW', label: 'Slepian and Kaiser: half-width kept, in bins', unit: '', min: 1, max: 6, step: 0.25 },
      { key: 'fs', label: 'Sampling rate', unit: 'Hz', min: 100, max: 1e6, log: true },
      { key: 'f1', label: 'Strong tone', unit: 'Hz', min: 1, max: 500000, log: true },
      { key: 'f2', label: 'Weak tone', unit: 'Hz', min: 1, max: 500000, log: true },
      { key: 'db', label: 'Weak tone relative to the strong one', unit: 'dB', min: -120, max: 0, step: 1 },
    ],
    figs: [
      fig({ cls: 'as', title: '<b>The spectrum you would see</b>', aria: 'Amplitude spectrum of two tones', lg: [['s1', 'with this window'], ['sm thin', 'without a window'], ['dotr', 'the two true tones']], dock: true, note: '' }, true),
      fig({ cls: 'wt', title: '<b>The window itself</b> over the record', aria: 'Window shape', lg: [['s1', 'chosen'], ['sm dash', 'Hann']] }),
      `<p class="small mute" id="sw-cap" style="margin:16px 0 6px">Every window at this length. One bin is the sampling rate ÷ the number of samples.</p><div style="overflow-x:auto"><table class="wtable fit wtab" aria-labelledby="sw-cap"><thead><tr><th scope="col">Window</th><th scope="col">Highest side lobe, dB</th><th scope="col">Lobe edge, bins</th><th scope="col">Noise width, bins</th><th scope="col">Worst reading, dB</th><th scope="col">Energy beyond the chosen width</th></tr></thead><tbody></tbody></table></div>`,
    ].join(''),
    note: 'Two pure, steady tones and no noise. The spectrum is computed with extra zeros after the record, which draws the curve between the bins but adds no resolution.',
  }, () => update());
  const { S, q } = K;
  let res: { w: Float64Array; pad: number } | null = null, seen = '';
  const A = new Chart(q('.as'), { h: 290, hover: (v) => { if (!res) return null; const i = Math.round((v / S.fs) * res.pad), y = 20 * Math.log10(Math.max(1e-9, res.w[Math.min(res.w.length - 1, i)])); return { x: v, pts: [{ y, cls: 'dot1' }], rows: [`${sig(v, 4)} Hz`, `${sig(y, 3)} dB`] }; } }, K.tip('as'));
  const B = new Chart(q('.wt'), { h: 180 }, K.tip('wt'));
  let figs: Record<W, WN.WindowFigures>, wins: Record<W, Float64Array>;
  function update() {
    const N = +S.N, win = S.win as W, key = `${N}/${S.NW}`;
    if (seen !== key) {
      wins = Object.fromEntries(ORDER.map((k) => [k, WN.windowSamples(k, N, S.NW)])) as typeof wins;
      figs = Object.fromEntries(ORDER.map((k) => [k, WN.windowFigures(wins[k], S.NW)])) as typeof figs; seen = key;
    }
    const fN = S.fs / 2, alias = (f: number) => Math.abs(f - S.fs * Math.round(f / S.fs)), f1 = alias(S.f1), f2 = alias(S.f2), amp = 10 ** (S.db / 20), w = wins[win];
    const x = Float64Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * f1 * i) / S.fs + 0.6) + amp * Math.cos((2 * Math.PI * f2 * i) / S.fs + 1.9));
    const pad = Math.max(4096, 8 * N), a = WN.amplitudeSpectrum(x, w, pad), r = WN.amplitudeSpectrum(x, wins.rect, pad), db = (v: number) => 20 * Math.log10(Math.max(v, 1e-9)), floor = Math.min(-80, S.db - 35);
    res = { w: a, pad };
    const pts = (s: Float64Array) => Array.from(s, (v, i) => [(i * S.fs) / pad, db(v)] as Pt);
    A.set({ xd: [0, fN], yd: [floor, 8], xl: 'frequency, Hz', yl: 'dB', series: [{ pts: pts(r), cls: 'sm thin' }, { pts: pts(a), cls: 's1' }], dots: [{ x: f1, y: 0, cls: 'dotr' }, { x: f2, y: S.db, cls: 'dotr' }] });
    q('.as-n').innerHTML = [['strong', S.f1, f1], ['weak', S.f2, f2]].filter(([, f, g]) => f !== g).map(([name, f, g]) => warn(`The ${name} tone, ${sig(+f, 4)} Hz, is above half the sampling rate. It appears at a false frequency, ${sig(+g, 4)} Hz.`)).join(' ');
    const shape = (k: W) => { const v = wins[k], m = Math.max(...v); return Array.from(v, (y, i) => [i, y / m] as Pt); };
    B.set({ xd: [0, N], yd: [Math.min(0, ...shape(win).map((p) => p[1])) * 1.1, 1.05], xl: 'sample', series: [...(win === 'hann' ? [] : [{ pts: shape('hann'), cls: 'sm dash' }]), { pts: win === 'rect' ? [[0, 0], ...shape('rect'), [N, 1], [N, 0]] as Pt[] : shape(win), cls: 's1' }] });
    q('.wtab tbody').innerHTML = ORDER.map((k) => { const g = figs[k]; return `<tr${k === win ? ' style="font-weight:600"' : ''}><th scope="row" style="text-align:left">${NAMES[k]}</th><td>${minus(g.sidelobe.toFixed(1))}</td><td>${g.nullAt.toFixed(2)}</td><td>${g.enbw.toFixed(2)}</td><td>${minus((-g.scallop).toFixed(2))}</td><td>${sig(g.outside, 2)}</td></tr>`; }).join('');
    // leak of the strong tone at the weak one: the highest it gets within half a bin, relative to the strong tone
    const sep = Math.abs(f2 - f1) / (S.fs / N), g0 = WN.windowGain(w, 0), near = Math.max(...grid(16, sep - 0.5, sep + 0.5).map((b) => WN.windowGain(w, b / N) / g0)), leak = db(near), F = figs[win], apart = S.db < -6 ? F.nullAt : F.width6, fused = sep < apart, seenIt = !fused && leak < S.db - 3;
    const bin = S.fs / N, at = Math.min(N / 2 - 1, Math.max(1, Math.round(f1 / bin))), read = 100 * (WN.amplitudeSpectrum(x, w, N)[at] - 1), z = Math.abs(read) < 5e-3;
    const need = Math.ceil((apart * S.fs) / Math.max(1e-9, Math.abs(f2 - f1)));
    K.readouts([
      ['Can you see the weak tone?', seenIt ? 'Yes' : `No${warn(fused ? '(inside the main lobe of the strong one)' : '(under the leakage of the strong one)')}`, true],
      ['Leakage of the strong tone there', `${sig(leak, 3)} dB<small> (weak tone: ${minus(S.db)} dB)</small>`, true],
      ['Strong tone, read at the nearest bin', z ? 'exact' : `${read < 0 ? '−' : '+'}${sig(Math.abs(read), 2)} %${Math.abs(read) > 5 ? warn(sep < F.nullAt + 0.5 && S.db > -30 ? '(the other tone adds to it)' : f1 < F.nullAt * bin ? '(too close to zero frequency)' : '(between two bins)') : ''}`],
      ['Bin spacing, sampling rate ÷ N', `${sig(bin, 3)} Hz<small> (record of ${sig((1000 * N) / S.fs, 3)} ms)</small>`],
    ], [
      ['Distance between the tones', `${sig(sep, 3)} bins`],
      ['Main-lobe edge of this window', `${sig(F.nullAt, 3)} bins = ${sig(F.nullAt * bin, 3)} Hz`],
      ['Samples needed to part two peaks this close', `${need}<small> (you have ${N}${!fused && !seenIt ? '; it is the leakage that hides the weak tone' : ''})</small>`],
      ['Noise bandwidth', `${sig(F.enbw * bin, 3)} Hz`],
      ['Energy beyond the chosen width, against the least possible', `${sig(F.outside / figs.slepian.outside, 3)} ×`],
    ]);
  }
  update();
  return () => { A.destroy(); B.destroy(); };
};
