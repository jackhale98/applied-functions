import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { dpss, prolate, tridiagonalEigen } from './spheroidal';
import { amplitudeSpectrum, fft, windowFigures, windowGain, windowSamples } from './windows';
import { legendreP, gaussIntegrate } from './legendre';

const R = ref as unknown as { prolate: number[][]; dpss: [number, number, number, number[]][] };
describe('prolate spheroidal wave functions against mpmath (50 digits)', () => {
  it('eigenvalue, energy concentration and function values, γ up to 20', () => {
    for (const [g, n, chi, L, v, v1] of R.prolate) { const p = prolate(n, g); expect(Math.abs(p.lambda + g * g - chi) / chi).toBeLessThan(1e-14); expect(Math.abs(p.Lambda / L - 1), `Λ ${n} ${g}`).toBeLessThan(1e-13); expect(Math.abs(p.ps(0.3) - v)).toBeLessThan(1e-13); expect(Math.abs(p.ps(1) - v1)).toBeLessThan(1e-13); }
  });
  it('γ → 0 gives Legendre polynomials and λ = n(n + 1)', () => { for (const n of [0, 1, 4]) { const p = prolate(n, 1e-4); expect(p.lambda).toBeCloseTo(n * (n + 1), 6); expect(p.ps(0.4)).toBeCloseTo(legendreP(n, 0.4), 6); } });
  it('normalized like Legendre polynomials (DLMF 30.4.6), and orthogonal', () => { const a = prolate(1, 6), b = prolate(3, 6); expect(gaussIntegrate((x) => a.ps(x) ** 2, -1, 1, 60)).toBeCloseTo(2 / 3, 12); expect(Math.abs(gaussIntegrate((x) => a.ps(x) * b.ps(x), -1, 1, 60))).toBeLessThan(1e-12); });
  it('its own Fourier transform: ∫e^{iγxt}ps(t)dt = μ ps(x), Λ = γμ²/2π', () => { const g = 4, p = prolate(0, g), F = (x: number) => gaussIntegrate((t) => Math.cos(g * x * t) * p.ps(t), -1, 1, 60), mu = F(0) / p.ps(0); expect(F(0.8) / p.ps(0.8)).toBeCloseTo(mu, 12); expect((g * mu * mu) / (2 * Math.PI)).toBeCloseTo(p.Lambda, 12); });
});
describe('windows', () => {
  it('Slepian sequences and their leakage against mpmath', () => { for (const [N, NW, out, half] of R.dpss) { const w = dpss(N, NW); half.forEach((v, i) => expect(Math.abs(w[i] - v), `${N} ${NW} ${i}`).toBeLessThan(1e-13)); expect(Math.abs(windowFigures(w, NW).outside / out - 1)).toBeLessThan(1e-7); } });
  it('tridiagonal eigenvector satisfies the matrix equation', () => { const d = [2, 3, 1, 5], e = [1, -0.5, 0.2], r = tridiagonalEigen(d, e, 0), v = r.vector; for (let i = 0; i < 4; i++) expect(Math.abs(d[i] * v[i] + (i ? e[i - 1] * v[i - 1] : 0) + (i < 3 ? e[i] * v[i + 1] : 0) - r.value * v[i])).toBeLessThan(1e-13); });
  it('published figures: rectangular −13.3 dB and 3.92 dB scalloping, Hann 1.50 bins and −31.5 dB, Blackman–Harris 2.00 bins and −92 dB, flat-top 0.01 dB', () => {
    const f = (n: Parameters<typeof windowSamples>[0]) => windowFigures(windowSamples(n, 64), 3);
    expect(f('rect').enbw).toBeCloseTo(1, 12); expect(f('rect').sidelobe).toBeCloseTo(-13.27, 1); expect(f('rect').scallop).toBeCloseTo(3.92, 2);
    expect(f('hann').enbw).toBeCloseTo(1.5, 10); expect(f('hann').sidelobe).toBeCloseTo(-31.5, 1); expect(f('blackman-harris').enbw).toBeCloseTo(2.004, 2); expect(f('blackman-harris').sidelobe).toBeCloseTo(-92, 0); expect(f('flat-top').scallop).toBeLessThan(0.011);
  });
  it('no window of the same length keeps more energy inside ±NW bins than the Slepian one', () => { for (const N of [32, 64]) for (const NW of [2, 3, 4]) { const best = windowFigures(windowSamples('slepian', N, NW), NW).outside; for (const n of ['rect', 'hann', 'blackman-harris', 'flat-top', 'kaiser'] as const) expect(windowFigures(windowSamples(n, N, NW), NW).outside).toBeGreaterThan(best); } });
  it('FFT against the direct sum; a sine on a bin shows its amplitude whatever the window', () => {
    const N = 32, x = Float64Array.from({ length: N }, (_, i) => Math.sin(1 + i * i)), re = x.slice(), im = new Float64Array(N); fft(re, im);
    for (const k of [0, 3, 17]) { let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.cos((2 * Math.PI * k * i) / N); b -= v * Math.sin((2 * Math.PI * k * i) / N); }); expect(re[k]).toBeCloseTo(a, 11); expect(im[k]).toBeCloseTo(b, 11); }
    for (const n of ['rect', 'hann', 'slepian'] as const) { const s = Float64Array.from({ length: 64 }, (_, i) => 0.7 * Math.sin((2 * Math.PI * 10 * i) / 64)); expect(amplitudeSpectrum(s, windowSamples(n, 64), 64)[10]).toBeCloseTo(0.7, 3); }
    expect(windowGain(windowSamples('rect', 64), 0)).toBeCloseTo(64, 11);
  });
});
