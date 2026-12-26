/** Numbers quoted on the pages added in version 0.24, computed again here so that a page and its widget cannot drift apart. */
import { describe, expect, it } from 'vitest';
import { FO_HALF, flashTest, foForFraction } from './laserFlash';
import { WIEN_B, bandContrast, bandExitance, bandFraction, bandReading } from './radiation';
import { fermiDirac } from './polylog';
import { clopperPearson, failureUpper, meanFactor, trialsNeeded, zCoverage } from './confidence';
import { tFactor } from './incbeta';
import { nuLocal, nuMean, thetaMean, thetaProfile } from './graetz';
import { kummerM } from './kummer';
import { dipole, match, resonantLength } from './dipole';
import { Ci, Cin, Si } from './sici';
import { beamRadius, peakIntensity, rayleigh, refocus, throughHole } from './laserBeam';
import { bernoulliB, currentIntegral, currentSquared, eulerMaclaurinCorrection, romberg, trapezoidN } from './bernoulli';
import { prolate } from './spheroidal';
import { amplitudeSpectrum, windowFigures, windowSamples } from './windows';
import { G0, froude, hullSpeed, transverseWavelength, waveHeightByAngle } from './shipWake';
import { pearceyAbs } from './pearcey';
import { gaussIntegrate } from './legendre';

/** Agreement with a printed value: `tol` is half a unit in its last figure, or a little more. */
const near = (x: number, printed: number, tol: number) => expect(Math.abs(x - printed), `${x} against ${printed}`).toBeLessThanOrEqual(tol);

describe('laser flash', () => {
  // α mm²/s, L mm, ρc MJ/(m³K), h, pulse ms → t½ ms, Parker, corrected
  const rows: [string, number, number, number, number, number, number, number, number, number, number][] = [
    ['stainless steel', 3.95, 2, 3.77, 10, 0.5, 141, 0.6, 3.95, 3.94, 0.005],
    ['at 1000 °C', 5.8, 2, 4.8, 420, 0.5, 93.3, 0.06, 5.95, 5.78, 0.005],
    ['copper', 117, 3, 3.44, 10, 2, 11.7, 0.06, 107, 116.8, 0.5],
    ['graphite', 73, 3, 1.23, 10, 0.3, 17.3, 0.06, 72.4, 72.9, 0.06],
  ];
  it('the table of examples', () => {
    for (const [name, a, L, rc, h, pulse, t, dt, parker, corr, d] of rows) {
      const al = a * 1e-6, u = (L / 1000) ** 2 / al, r = flashTest((h * L) / 1000 / (al * rc * 1e6), pulse / 1000 / u);
      expect(Math.abs(r.fo50 * u * 1000 - t), name).toBeLessThan(dt); near(a * r.parker, parker, d); near(a * r.corrected, corr, d);
    }
    const u = 0.002 ** 2 / 0.11e-6, r = flashTest((10 * 0.002) / (0.11e-6 * 1.73e6), 0.0005 / u);
    near(r.fo50 * u, 4.68, 0.005); near(0.11 * r.parker, 0.119, 0.0005); near(0.11 * r.corrected, 0.1096, 0.0001);
  });
  it('no loss at all is a legal setting', () => { const r = flashTest(0, 0); near(r.fo50, FO_HALF, 1e-9); near(r.parker, 1, 1e-8); near(r.corrected, 1, 0.002); });
  it('copper needs 10.7 ms; t₇₅/t₂₅ = 2.270', () => { near((FO_HALF * 0.003 ** 2) / 117e-6 * 1000, 10.7, 0.05); near(foForFraction(0.75) / foForFraction(0.25), 2.27, 0.0005); });
  it('a pulse of finite length: the average of the sharp-pulse curve over the pulse, compared with fine summation', () => {
    // no loss: rise(Fo) = average over τ of θ₄; half-rise found by bisection on a direct double sum
    const tau = 0.05, rise = (Fo: number) => { let s = 0; const N = 400; for (let i = 0; i < N; i++) { const f = Fo - ((i + 0.5) / N) * tau; if (f > 1e-4) { let v = 1; for (let n = 1; n < 60; n++) v += 2 * (n % 2 ? -1 : 1) * Math.exp(-n * n * Math.PI ** 2 * f); s += v / N; } } return s; };
    let a = 0.06, b = 0.4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (rise(m) < 0.5) a = m; else b = m; }
    near(flashTest(0, tau).fo50, a, 2e-5);
  });
});

describe('thermal radiation in a band', () => {
  const um = 1e-6;
  it('the table: share, exitance, change per kelvin', () => {
    for (const [T, a, b, share, ds, M, dM, c] of [[303, 8, 14, 37.8, 0.05, 180.6, 0.5, 1.5], [303, 3, 5, 1.37, 0.005, 6.53, 0.005, 3.56], [673, 3, 5, 28.45, 0.05, 3310, 5, 0.81], [2700, 0.38, 0.78, 8.4, 0.05, 252e3, 500, 0.31], [5772, 0.38, 0.78, 46.5, 0.05, 29.3e6, 5e4, 0.08]]) {
      near(100 * bandFraction(a * um, b * um, T), share, ds); near(bandExitance(a * um, b * um, T), M, dM); near(100 * bandContrast(a * um, b * um, T), c, 0.005);
    }
    near(bandExitance(8 * um, 14 * um, 303) / bandExitance(3 * um, 5 * um, 303), 28, 0.5);
  });
  it('peak at 2898 µm·K with a quarter of the energy below it', () => { near(WIEN_B * 1e6, 2898, 0.5); near(bandFraction(1e-9, WIEN_B / 5000, 5000), 0.25, 0.001); });
  it('wrong emissivity: 34 K low at 0.9 µm, 207 K low at 8–14 µm, and bare aluminium at 80 °C reads 35 °C', () => {
    near(bandReading(0.85 * um, 0.95 * um, 1473, 0.7, 0.9, 293) - 1473, -34, 0.6); near(bandReading(8 * um, 14 * um, 1473, 0.7, 0.9, 293) - 1473, -207, 0.5);
    near(bandReading(8 * um, 14 * um, 353, 0.2, 0.95, 293) - 273.15, 35, 0.5);
  });
  it('the right emissivity gives the right temperature whatever the surroundings', () => { for (const Ts of [250, 293, 600]) expect(bandReading(8 * um, 14 * um, 400, 0.6, 0.6, Ts)).toBeCloseTo(400, 8); });
  it('the reading solves its own balance ε M(T) + (1 − ε) M(Ts)', () => {
    const [l, u, T, e, s, Ts] = [3 * um, 5 * um, 500, 0.5, 0.8, 300], M = (t: number) => bandExitance(l, u, t), r = bandReading(l, u, T, e, s, Ts);
    expect(s * M(r) + (1 - s) * M(Ts)).toBeCloseTo(e * M(T) + (1 - e) * M(Ts), 7);
  });
  it('electrons: F½(0) = 0.765, and e^x far below the band edge', () => { near(fermiDirac(0.5, 0), 0.765, 0.0005); near(fermiDirac(0.5, -3) / Math.exp(-3), 1, 0.02); });
});

describe('small samples', () => {
  it('table of t factors', () => { for (const [n, t, w, z] of [[3, 4.303, 2.48, 81.1], [5, 2.776, 1.24, 87.8], [10, 2.262, 0.72, 91.8], [30, 2.045, 0.37, 94]]) { near(tFactor(n - 1, 0.95), t, 0.0005); near(meanFactor(n, 0.95), w, 0.005); near(100 * zCoverage(n, 1.959964), z, 0.05); } });
  it('three coupons, 521 ± 9 MPa: 499 to 543', () => { near(521 - 9 * meanFactor(3, 0.95), 499, 0.5); near(521 + 9 * meanFactor(3, 0.95), 543, 0.5); });
  it('parts to test', () => { expect([trialsNeeded(0.1, 0.9), trialsNeeded(0.05, 0.95), trialsNeeded(0.01, 0.95), trialsNeeded(0.1, 0.9, 1), trialsNeeded(0.05, 0.95, 1), trialsNeeded(0.01, 0.95, 1)]).toEqual([22, 59, 299, 38, 93, 473]); near(failureUpper(0, 300, 0.95) * 300, 3, 0.02); });
  it('2 failures in 100: 0.24 % to 7.0 %; NIST: 4 in 20 at 90 % is 0.071 to 0.400', () => {
    const a = clopperPearson(2, 100, 0.95), b = clopperPearson(4, 20, 0.9);
    near(100 * a.lo, 0.24, 0.005); near(100 * a.hi, 7, 0.05); near(b.lo, 0.071354, 1e-6); near(b.hi, 0.401029, 1e-6);
  });
});

describe('laminar pipe', () => {
  const pipe = (ro: number, cp: number, k: number, mu: number, d: number, L: number, lmin: number, Ti: number, Tw: number) => {
    const D = d / 1000, Q = lmin / 60000, Re = (4 * ro * Q) / (Math.PI * D * mu), Pr = (cp * mu) / k, x = L / (D * Re * Pr);
    return { Re, Pr, x, Nu: nuMean(x), out: Tw + (Ti - Tw) * thetaMean(x), old: Tw + (Ti - Tw) * Math.exp(-4 * 3.6568 * x), entry: 0.0335 * D * Re * Pr, mc: ro * Q * cp };
  };
  it('the table of examples', () => {
    const oil = pipe(845, 2000, 0.13, 0.0177, 10, 3, 2, 70, 30);
    near(oil.Re, 203, 0.5); near(oil.Pr, 272, 0.5); near(oil.entry, 18.5, 0.05); near(oil.Nu, 8.7, 0.005); near(oil.out, 63.1, 0.05); near(oil.old, 66.9, 0.05); near(oil.mc * (70 - oil.out), 388, 1); near(oil.mc * (70 - oil.old), 172, 1);
    near(Math.log((70 - 30) / (oil.out - 30)) / (4 * 3.6568) / oil.x, 2.4, 0.05); // length needed if Nu were 3.66
    const g = pipe(1057, 3420, 0.398, 0.0022, 8, 2, 1, 30, 60); near(g.Re, 1270, 5); near(g.Nu, 7.07, 0.005); near(g.out, 37.6, 0.05); near(g.old, 34.2, 0.05); near(g.entry, 6.5, 0.05);
    const w = pipe(992, 4179, 0.631, 0.000653, 0.5, 0.05, 0.03, 25, 60); near(w.Re, 1930, 5); near(w.Nu, 6.77, 0.005); near(w.out, 34.7, 0.05); near(w.old, 30.6, 0.05); near(w.entry, 0.14, 0.001);
    const b = pipe(1050, 3617, 0.52, 0.0035, 3, 1.5, 0.15, 10, 40); near(b.Re, 318, 0.5); near(b.Nu, 4.43, 0.005); near(b.out, 30.4, 0.05); near(b.old, 28.3, 0.05); near(b.entry, 0.78, 0.005);
  });
  it('5 % above the final value at x* = 0.0335; Lévêque’s 1.077 near the inlet', () => { near(nuLocal(0.0335) / 3.6568, 1.05, 0.001); near(nuLocal(1e-8) * 1e-8 ** (1 / 3), 1.077, 0.004); near(nuMean(1e-7) / nuLocal(1e-7), 1.5, 0.005); });
  it('the profile joins on where the layer formula takes over from the series', () => {
    for (const r of [0, 0.5, 0.9, 0.95, 0.99]) near(thetaProfile(1.999e-4, r), thetaProfile(2.001e-4, r), 0.002); // the next term is of order (9x)^⅔ ≈ 0.015, with a small coefficient
    expect(thetaProfile(1e-5, 1)).toBeCloseTo(0, 12); expect(thetaProfile(1e-5, 0)).toBeCloseTo(1, 12);
  });
  it('the series terms at a = −20.5, x = 40 reach 10¹⁶', () => { let t = 1, m = 0; for (let s = 0; s < 150; s++) { t *= ((-20.5 + s) / (1 + s) ** 2) * 40; m = Math.max(m, Math.abs(t)); } near(Math.log10(m), 16.4, 0.05); near(kummerM(-20.5, 1, 40), -2.0166e7, 1e3); });
});

describe('dipole', () => {
  const c = 299.792458, at = (f: number, l: number, d: number, Z: number) => { const r = dipole((l * f) / c, ((d / 2000) * f) / c); return { ...r, ...match(r.R, r.X, Z) }; };
  it('the table of antennas', () => {
    const half = at(145, 1.034, 3, 50), cut = at(145, 0.98, 3, 50), fm = at(98, 1.45, 10, 75), short = at(14.2, 2, 3, 50);
    near(half.R, 73.1, 0.05); near(half.X, 42.7, 0.05); near(half.swr, 2.19, 0.005); near(half.lossDb, 0.65, 0.005);
    near(cut.R, 62.7, 0.05); near(cut.X, -9.7, 0.05); near(cut.swr, 1.33, 0.005); near(cut.lossDb, 0.09, 0.005);
    near(fm.R, 62.7, 0.05); near(fm.X, -1.7, 0.05); near(fm.swr, 1.2, 0.005); near(short.R, 1.8, 0.05); near(short.X, -2150, 5); near(short.lossDb, 41, 0.5); expect(short.swr).toBeGreaterThan(5e4);
    const a = (0.0015 * 145) / c, l = resonantLength(a); near((l * c) / 145, 0.99, 0.0005); near(dipole(l, a).R, 64.5, 0.05);
  });
  it('gain: 2.15 dBi, 1.8 for a short one, a maximum of 5.2 near 1¼ wavelengths', () => {
    near(10 * Math.log10(4 / Cin(2 * Math.PI)), 2.15, 0.005); near(10 * Math.log10(dipole(0.095, 1e-5).D), 1.8, 0.05);
    const D = [1.1, 1.2, 1.25, 1.27, 1.3, 1.4].map((l) => 10 * Math.log10(dipole(l, 1e-5).D)); near(Math.max(...D), 5.2, 0.05); expect(D.indexOf(Math.max(...D))).toBe(3);
  });
  it('values printed for checking notation; the Gibbs overshoot 8.95 %', () => { near(Ci(1), 0.3374, 5e-5); near(Cin(1), 0.2398, 5e-5); near(100 * (Si(Math.PI) / Math.PI - 0.5), 8.95, 0.005); near(Si(Math.PI) / (Math.PI / 2), 1.18, 0.005); near(143 / c, 0.477, 0.0005); });
});

describe('laser beams', () => {
  it('the table of beams', () => {
    for (const [lam, w0, z, zR, dz, D, dD] of [[632.8, 0.4, 10, 0.79, 0.005, 10.1, 0.05], [650, 0.5, 100, 1.21, 0.005, 83, 0.5], [1070, 5, 0.5, 73, 0.5, 10, 0.05], [1550, 50, 4e6, 5067, 50, 79e3, 500]]) {
      const r = rayleigh(w0 / 1000, lam * 1e-9); near(r, zR, dz); near(2000 * beamRadius(z, w0 / 1000, r), D, dD);
    }
  });
  it('cutting head: 20 µm, 1.2 GW/cm², ±0.31 mm; 86.5 % and 98.9 % through a hole; 0.0125 W/cm²', () => {
    const f = refocus(0.005, 0.5, 0.15, 1070e-9); near(2e6 * f.w0, 20.4, 0.05); near(peakIntensity(0, 0, f.w0, 2000) / 1e13, 1.2, 0.05); near(f.zR * 1000, 0.31, 0.005);
    near(1 - throughHole(0, 0, 1, 1), 0.135, 0.0005); near(1 - throughHole(0, 0, 1.5, 1), 0.011, 0.0002);
    near(peakIntensity(0, 0, beamRadius(10, 0.0004, rayleigh(0.0004, 632.8e-9)), 0.005) / 1e4, 0.0125, 0.00005);
  });
  it('a lens after a long path: the new waist against the ABCD law', () => {
    const [w0, z, f, lam] = [4e-4, 10, 0.1, 632.8e-9], zR = rayleigh(w0, lam), r = refocus(w0, z, f, lam), m2 = 1 / ((1 - z / f) ** 2 + (zR / f) ** 2);
    near(r.w0 / (w0 * Math.sqrt(m2)), 1, 1e-9);
  });
});

describe('trapezoid rule', () => {
  it('eˣ with 8 steps: 1.3e-3, 3e-7, 1e-10, 5e-14; Romberg 2e-10', () => {
    const E = Math.E - 1, T = trapezoidN(Math.exp, 0, 1, 8), e = [E, E, E], r = (k: number) => Math.abs((T - (k ? eulerMaclaurinCorrection(e.slice(0, k), 1 / 8) : 0)) / E - 1);
    near(r(0), 1.3e-3, 5e-5); near(r(1), 3.4e-7, 1e-8); near(r(2), 1.3e-10, 5e-12); expect(r(3)).toBeLessThan(1e-13); near(Math.abs(romberg(Math.exp, 0, 1, 4)[3].value / E - 1), 2e-10, 1e-11);
  });
  it('the meter: RMS from 16, 15 and 8 samples, and over 1.1 periods', () => {
    const rms = (n: number, w: number) => Math.sqrt(trapezoidN(currentSquared, 0, 2 * Math.PI * w, n) / (2 * Math.PI * w)), t = Math.sqrt(0.73);
    near(t, 0.8544, 5e-5); expect(rms(16, 1)).toBeCloseTo(t, 14); expect(rms(15, 1)).toBeCloseTo(t, 14); near(rms(8, 1), 0.6708, 5e-5); near(rms(16, 1.1), 0.8655, 5e-5); near(rms(256, 1.1), 0.8695, 5e-5);
    near(Math.sqrt(currentIntegral(0, 2.2 * Math.PI).integral / (2.2 * Math.PI)), 0.8695, 5e-5);
  });
  it('bell curve: 12 steps 1e-6, 16 steps 2e-11; √x: error falls as h^1.5', () => {
    const b = (n: number) => Math.abs(trapezoidN((x) => Math.exp(-x * x), -5, 5, n) / 1.7724538509027912 - 1), s = (n: number) => 1 - 1.5 * trapezoidN(Math.sqrt, 0, 1, n);
    near(b(12), 1.3e-6, 1e-7); near(b(16), 1.8e-11, 1e-12); near(Math.log2(s(64) / s(256)) / 2, 1.5, 0.02); near(bernoulliB(50) / 1e24, 7.5, 0.005);
  });
});

describe('spheroidal functions and windows', () => {
  it('γ = 4 keeps 99.6, 91, 52 and 11 %', () => { [99.6, 91, 52, 11].forEach((v, n) => near(100 * prolate(n, 4).Lambda, v, n ? 0.5 : 0.05)); });
  it('the table of windows, N = 256, ±3 bins', () => {
    for (const [w, w6, sl, nb, sc] of [['rect', 1.21, -13, 1, 3.92], ['hann', 2, -31, 1.5, 1.42], ['blackman-harris', 2.67, -92, 2, 0.83], ['flat-top', 4.58, -93, 3.77, 0.01], ['kaiser', 2.4, -70, 1.8, 1.01], ['slepian', 2.36, -70, 1.77, 1.05]] as const) {
      const f = windowFigures(windowSamples(w, 256, 3), 3); near(f.width6, w6, 0.006); near(f.sidelobe, sl, 0.55); near(f.enbw, nb, 0.006); near(f.scallop, sc, 0.006);
    }
    const out = (w: 'rect' | 'hann' | 'slepian' | 'kaiser') => windowFigures(windowSamples(w, 256, 3), 3).outside; near(out('slepian'), 1.3e-7, 6e-9); near(out('hann'), 6e-5, 5e-7); near(out('rect'), 0.034, 0.0005); expect(out('kaiser') / out('slepian')).toBeLessThan(2);
  });
  it('gear tone 60 dB down at 1400 Hz: lost without a window, clear with one', () => {
    const N = 256, fs = 1e4, k = Math.round((1400 / fs) * 4096), x = Float64Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * 1020 * i) / fs));
    const near1400 = (w: 'rect' | 'hann' | 'blackman-harris' | 'slepian') => { const a = amplitudeSpectrum(x, windowSamples(w, N, 3), 4096); let m = 0; for (let j = k - 10; j <= k + 10; j++) m = Math.max(m, a[j]); return 20 * Math.log10(m); };
    near(near1400('rect'), -30.7, 0.1); expect(near1400('hann')).toBeLessThan(-68); expect(near1400('blackman-harris')).toBeLessThan(-90); expect(near1400('slepian')).toBeLessThan(-75);
  });
});

describe('wakes and the cusp', () => {
  const kn = 1852 / 3600;
  it('the table of boats', () => {
    for (const [L, V, Fr, dF, lam, dl, hull, dh] of [[0.35, 1.4, 0.39, 0.005, 0.33, 0.005, 1.4, 0.05], [10, 7, 0.36, 0.005, 8.3, 0.05, 7.7, 0.05], [300, 22, 0.21, 0.005, 82, 0.5, 42, 0.5], [40, 35, 0.91, 0.005, 208, 0.5, 15.4, 0.05], [6, 30, 2, 0.05, 153, 0.5, 5.9, 0.05]]) {
      near(froude(V * kn, L), Fr, dF); near(transverseWavelength(V * kn), lam, dl); near(hullSpeed(L) / kn, hull, dh);
    }
    near(Math.sqrt(G0 / (2 * Math.PI)) / kn, 2.43, 0.005); near(1 / Math.sqrt(2 * Math.PI), 0.4, 0.002);
  });
  it('highest waves at 17.5°, 7° and 4.5° for Froude numbers 1, 2 and 3', () => {
    const deg = Array.from({ length: 57 }, (_, i) => i / 2);
    for (const [F, a] of [[1, 17.5], [2, 7], [3, 4.5]]) { const h = waveHeightByAngle(1 / (4 * F * F), 20 * Math.PI, deg.map((d) => (d * Math.PI) / 180)); near(deg[h.indexOf(Math.max(...h))], a, 0.01); }
  });
  it('Pearcey: 1.813 at the tip, brightest 2.635 at y = −2.20', () => {
    near(pearceyAbs(0, 0), 1.813, 0.0005); near(pearceyAbs(0, -2.2), 2.635, 0.0005); expect(pearceyAbs(0, -2.2)).toBeGreaterThan(Math.max(pearceyAbs(0, -2.1), pearceyAbs(0, -2.3), pearceyAbs(0.1, -2.2)));
  });
  it('Planck’s curve integrates to σT⁴ (the π⁴/15 of the zeta page)', () => near(gaussIntegrate((x) => x ** 3 / Math.expm1(x), 0, 60, 80), Math.PI ** 4 / 15, 1e-10));
});
