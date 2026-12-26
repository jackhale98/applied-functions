/* ==========================================================================
   Windows for spectrum analysis: samples, transforms, and the figures of merit
   used to choose one. A bin is fs/N, the spacing of an N-point FFT.
   ========================================================================== */
import { dpss } from './spheroidal';
import { kaiserWindow } from './kaiser';
import { gaussIntegrate } from './legendre';

export type WindowName = 'rect' | 'hann' | 'blackman-harris' | 'flat-top' | 'kaiser' | 'slepian';
/** Periodic cosine-sum windows (the form to use with an FFT); Kaiser takes β = πNW, which aims at the same ±NW bins as the Slepian window. */
export function windowSamples(name: WindowName, N: number, NW = 3): Float64Array {
  const cos = (a: number[]) => Float64Array.from({ length: N }, (_, i) => a.reduce((s, c, k) => s + (k % 2 ? -c : c) * Math.cos((2 * Math.PI * k * i) / N), 0));
  switch (name) {
    case 'rect': return new Float64Array(N).fill(1);
    case 'hann': return cos([0.5, 0.5]);
    case 'blackman-harris': return cos([0.35875, 0.48829, 0.14128, 0.01168]);
    case 'flat-top': return cos([0.21557895, 0.41663158, 0.277263158, 0.083578947, 0.006947368]);
    case 'kaiser': return kaiserWindow(N - 1, Math.PI * NW);
    case 'slepian': return dpss(N, NW);
  }
}
/** |Σ wₙ e^{−2πi f n}| at f in cycles per sample. */
export function windowGain(w: ArrayLike<number>, f: number): number {
  let re = 0, im = 0;
  const c = Math.cos(2 * Math.PI * f), s = Math.sin(2 * Math.PI * f);
  let cr = 1, ci = 0;
  for (let i = 0; i < w.length; i++) {
    if (i % 64 === 0) { cr = Math.cos(2 * Math.PI * f * i); ci = Math.sin(2 * Math.PI * f * i); }
    re += w[i] * cr; im -= w[i] * ci;
    const t = cr * c - ci * s; ci = cr * s + ci * c; cr = t;
  }
  return Math.hypot(re, im);
}
export interface WindowFigures { enbw: number; scallop: number; width6: number; nullAt: number; sidelobe: number; outside: number }
/**
 * enbw: noise bandwidth in bins; scallop: loss in dB for a tone half-way between bins; width6: full −6 dB width in bins;
 * nullAt: main-lobe edge (first minimum) in bins; sidelobe: highest side lobe in dB; outside: share of energy further than
 * `NW` bins from the centre.
 */
export function windowFigures(w: ArrayLike<number>, NW = 3): WindowFigures {
  const N = w.length; let s1 = 0, s2 = 0;
  for (let i = 0; i < N; i++) { s1 += w[i]; s2 += w[i] * w[i]; }
  const g = (bin: number) => windowGain(w, bin / N) / s1;
  let a = 0, b = 0.5; while (g(b) > 0.5) { a = b; b += 0.5; }
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (g(m) > 0.5) a = m; else b = m; }
  const width6 = a + b;
  // first minimum beyond the −6 dB point, then the highest value after it
  const step = 1 / 32; let x = a, prev = g(x);
  for (;;) { const y = g(x + step); if (y >= prev || x > N / 2) break; prev = y; x += step; }
  /** The extremum of sign·g between p and r, by thirds. */
  const peak = (p: number, r: number, sign: number) => { for (let i = 0; i < 40; i++) { const u = p + (r - p) / 3, v = r - (r - p) / 3; if (sign * g(u) < sign * g(v)) p = u; else r = v; } return (p + r) / 2; };
  const nullAt = peak(Math.max(a, x - step), x + step, -1); let top = 0, at = nullAt;
  const far = Math.min(N / 2, nullAt + 60);
  for (let u = nullAt; u <= far; u += 1 / 16) { const y = g(u); if (y > top) { top = y; at = u; } }
  top = Math.max(top, g(peak(Math.max(nullAt, at - 1 / 16), Math.min(N / 2, at + 1 / 16), 1)));
  // energy outside ±NW bins: 2∫ from NW/N to ½. The integrand is a trigonometric polynomial of degree N − 1, for which N + 24 Gauss points are exact to rounding
  const f0 = NW / N, out = f0 < 0.5 ? 2 * gaussIntegrate((f) => windowGain(w, f) ** 2, f0, 0.5, N + 24) : 0;
  return { enbw: (N * s2) / (s1 * s1), scallop: -20 * Math.log10(g(0.5)), width6, nullAt, sidelobe: 20 * Math.log10(top), outside: out / s2 };
}
/** In-place radix-2 FFT of length 2^m. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos((-2 * Math.PI * k) / len), wi = Math.sin((-2 * Math.PI * k) / len);
      for (let i = k; i < n; i += len) { const j = i + half, xr = re[j] * wr - im[j] * wi, xi = re[j] * wi + im[j] * wr; re[j] = re[i] - xr; im[j] = im[i] - xi; re[i] += xr; im[i] += xi; }
    }
  }
}
/** Amplitude spectrum of the windowed record, scaled so that a tone of amplitude A shows as A; zero-padded to `pad`. */
export function amplitudeSpectrum(x: ArrayLike<number>, w: ArrayLike<number>, pad: number): Float64Array {
  const re = new Float64Array(pad), im = new Float64Array(pad); let s = 0;
  for (let i = 0; i < w.length; i++) { re[i] = x[i] * w[i]; s += w[i]; }
  fft(re, im);
  return Float64Array.from({ length: pad / 2 + 1 }, (_, i) => ((i === 0 || i === pad / 2 ? 1 : 2) * Math.hypot(re[i], im[i])) / s);
}
