import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { struveHSeries, beamHalfAngle, directivityRoot, piston, pistonDirectivity, pistonImpedance, struveH, struveHInfo, struveKfn, struveL } from './struve';
import { besselJY } from './besselY';
import { gamma } from './gammafn';

const R = ref as unknown as { struve: { H: number[][]; L: number[][]; piston: number[][]; dir: number[][] } };

describe('Struve H_ν against mpmath (40 digits)', () => {
  // H_½ = √(2/πx)(1 − cos x) touches zero at x = 2πk, so the error is measured against
  // max(|H|, |Y|): the size of the two terms that the Y + K branch adds.
  it('H_ν, 0 ≤ ν ≤ 10, x from 0.001 to 500: within 5e-13 of max(|H|, |Y|)', () => {
    let worst = 0;
    for (const [nu, x, h, y] of R.struve.H) {
      const e = Math.abs(struveH(nu, x) - h) / Math.max(Math.abs(h), Math.abs(y), 1e-300);
      expect(e, `H ${nu} ${x}`).toBeLessThan(x > 100 ? 5e-13 : 1e-13); // beyond x ≈ 100 the error is Y_ν's own (Hankel expansion)
      worst = Math.max(worst, e);
    }
    expect(R.struve.H.length).toBe(180);
    expect(worst).toBeGreaterThan(0);
  });
  it('H_ν relative error below 5e-13 wherever ν ≥ 1 (H is then positive, DLMF 11.4.13)', () => {
    for (const [nu, x, h] of R.struve.H) if (nu >= 1) expect(Math.abs(struveH(nu, x) - h) / h, `H ${nu} ${x}`).toBeLessThan(5e-13);
  });
  it('series and Y + K agree to 1e-13 where both are accurate (series loss 10–1000)', () => {
    let n = 0;
    for (const nu of [0, 1, 2.5, 7, 10]) {
      for (let x = 2; x < 40; x += 0.37) {
        const s = struveHInfo(nu, x), y = besselJY(nu, x).Y;
        if (s.loss < 10 || s.loss > 1000) continue;
        const yk = y + struveKfn(nu, x);
        expect(Math.abs(yk - s.value) / Math.max(Math.abs(s.value), Math.abs(y)), `${nu} ${x}`).toBeLessThan(1e-13);
        n++;
      }
    }
    expect(n).toBeGreaterThan(15);
  });
  it('the cancellation trap: at x = 30 the series’ largest term is 1.2 × 10¹² times H₀, and summed in doubles it keeps about 4 digits', () => {
    const h = R.struve.H.find(([nu, x]) => nu === 0 && x === 30)![2], r = struveHSeries(0, 30);
    expect(r.mx / Math.abs(h)).toBeGreaterThan(1.1e12); expect(r.mx / Math.abs(h)).toBeLessThan(1.3e12);
    const e = Math.abs(r.s - h) / Math.abs(h); expect(e).toBeGreaterThan(1e-6); expect(e).toBeLessThan(1e-3);
    expect(Math.abs(struveH(0, 30) - h) / Math.abs(h)).toBeLessThan(1e-14);
    expect(h).toBeLessThan(0); // H₀ is not positive everywhere: 11.4.13 needs ν ≥ ½
    expect(h).toBeCloseTo(besselJY(0, 30).Y + 2 / (Math.PI * 30), 3); // leading term of 11.6.1: K₀ ≈ 2/(πx)
  });
  it('elementary case H_½ = √(2/πx)(1 − cos x) (DLMF 11.4.5)', () => {
    for (const x of [0.3, 2, 7, 19, 50]) expect(struveH(0.5, x)).toBeCloseTo(Math.sqrt(2 / (Math.PI * x)) * (1 - Math.cos(x)), 13);
  });
  it('recurrence 11.4.23 and H₀′ = 2/π − H₁ (11.4.32)', () => {
    for (const [nu, x] of [[1, 3], [2.5, 11], [4, 30], [1.5, 0.8]]) {
      const lhs = struveH(nu - 1, x) + struveH(nu + 1, x), rhs = ((2 * nu) / x) * struveH(nu, x) + (x / 2) ** nu / (Math.sqrt(Math.PI) * gamma(nu + 1.5));
      expect(Math.abs(lhs - rhs) / Math.abs(rhs), `${nu} ${x}`).toBeLessThan(1e-13);
    }
    for (const x of [0.5, 5, 25]) {
      const h = 1e-5, d = (struveH(0, x + h) - struveH(0, x - h)) / (2 * h);
      expect(d).toBeCloseTo(2 / Math.PI - struveH(1, x), 8);
    }
  });
  it('large x: K₁ = H₁ − Y₁ → 2/π (DLMF 11.6.1 leading term), and H stays finite far out', () => {
    expect(struveKfn(1, 1e4)).toBeCloseTo(2 / Math.PI, 7);
    for (const x of [2000, 1e5]) expect(Number.isFinite(struveH(1, x)) && Number.isFinite(struveH(0, x))).toBe(true);
    expect(struveH(1, 1.01e5)).toBeNaN(); // beyond Y_ν's implemented range
  });
  it('parity for integer order: H_n(−x) = (−1)^{n+1} H_n(x)', () => {
    expect(struveH(0, -3)).toBe(-struveH(0, 3));
    expect(struveH(1, -3)).toBe(struveH(1, 3));
    expect(struveH(0.5, -3)).toBeNaN();
  });
});

describe('modified Struve L_ν against mpmath', () => {
  it('L_ν to 1e-14 relative, x up to 600', () => {
    for (const [nu, x, l] of R.struve.L) expect(Math.abs(struveL(nu, x) - l) / l, `L ${nu} ${x}`).toBeLessThan(1e-14);
  });
  it('L_½ = √(2/πx)(cosh x − 1) (DLMF 11.4.7)', () => {
    for (const x of [0.3, 2, 9]) expect(struveL(0.5, x) / (Math.sqrt(2 / (Math.PI * x)) * (Math.cosh(x) - 1))).toBeCloseTo(1, 13);
  });
});

describe('baffled piston', () => {
  it('R₁ and X₁ against mpmath (1 − 2J₁(2ka)/2ka and 2H₁(2ka)/2ka), including tiny ka', () => {
    for (const [ka, r1, x1] of R.struve.piston) {
      const z = pistonImpedance(ka);
      expect(Math.abs(z.R1 - r1) / r1, `R ${ka}`).toBeLessThan(2e-13);
      expect(Math.abs(z.X1 - x1) / x1, `X ${ka}`).toBeLessThan(2e-13);
    }
  });
  it('limits: R₁ ≈ (ka)²/2, X₁ ≈ 8ka/3π at low ka; R₁ → 1, X₁ ≈ 2/(πka) at high ka', () => {
    const lo = pistonImpedance(0.01), hi = pistonImpedance(1000);
    expect(lo.R1 / (0.01 ** 2 / 2)).toBeCloseTo(1, 4);
    expect(lo.X1 / ((8 * 0.01) / (3 * Math.PI))).toBeCloseTo(1, 4);
    expect(hi.R1).toBeCloseTo(1, 4);
    // X₁ ripples about 2/(πka) by the Y₁ term, √(2/(π·2ka)) relative to 2/π
    expect(Math.abs(hi.X1 / (2 / (Math.PI * 1000)) - 1)).toBeLessThan((Math.PI / 2) * Math.sqrt(2 / (Math.PI * 2000)) * 1.05);
  });
  it('X₁ peaks at ka ≈ 1.32 (0.693), and the radiation mass at low ka is 8ρa³/3', () => {
    let best = 0, kab = 0;
    for (let ka = 0.5; ka < 1.5; ka += 0.001) { const x = pistonImpedance(ka).X1; if (x > best) { best = x; kab = ka; } }
    expect(kab).toBeCloseTo(1.32, 2);
    expect(best).toBeCloseTo(0.6928, 4);
    const p = piston(0.065, 10, 1e-3, 1.204, 343.2);
    expect(p.mrad / ((8 * 1.204 * 0.065 ** 3) / 3)).toBeCloseTo(1, 3);
  });
  it('directivity roots against mpmath: −3 dB u = 1.616, −6 dB u = 2.215', () => {
    for (const [lev, u] of R.struve.dir) expect(directivityRoot(lev)).toBeCloseTo(u, 10);
    expect(directivityRoot(0.5)).toBeCloseTo(2.215, 3);
    expect(directivityRoot(Math.SQRT1_2)).toBeCloseTo(1.616, 3);
    expect(pistonDirectivity(0)).toBe(1);
  });
  it('power from the impedance equals the far-field intensity integrated over the half-space', () => {
    for (const ka of [0.1, 1, 3, 8]) {
      const a = 0.05, c = 343.2, rho = 1.204, f = (ka * c) / (2 * Math.PI * a), xi = 1e-5, p = piston(a, f, xi, rho, c);
      // W = ∫ |p(θ)|²/(2ρc) r² 2π sin θ dθ over 0..π/2, with |p(θ)| = pAxis D(ka sin θ) at r = 1 m
      const n = 4000; let s = 0;
      for (let i = 0; i < n; i++) { const th = ((i + 0.5) / n) * (Math.PI / 2); s += pistonDirectivity(ka * Math.sin(th)) ** 2 * Math.sin(th); }
      const W = ((p.pAxis1m ** 2 / (2 * rho * c)) * 2 * Math.PI * s * (Math.PI / 2)) / n;
      expect(W / p.power).toBeCloseTo(1, 5);
    }
  });
  it('page numbers: woofer, tweeter, parking sensor, sonar', () => {
    const air = [1.204, 343.2] as const, water = [998, 1482] as const;
    const wo = piston(0.065, 100, 1e-3, ...air);
    expect(wo.ka).toBeCloseTo(0.119, 3);
    expect(20 * Math.log10(wo.pAxis1m / Math.SQRT2 / 20e-6)).toBeCloseTo(91.0, 1);
    expect(wo.R1).toBeCloseTo(0.007064, 6);
    expect(wo.mrad * 1000).toBeCloseTo(0.88, 2);   // grams of air added to the cone
    expect(beamHalfAngle(wo.ka, 0.5)).toBeNull();
    const w3 = piston(0.065, 3000, 1e-5, ...air);
    expect(w3.ka).toBeCloseTo(3.57, 2);
    expect((beamHalfAngle(w3.ka, 0.5)! * 180) / Math.PI).toBeCloseTo(38.35, 1);
    const tw = piston(0.0125, 10000, 1e-5, ...air);
    expect(tw.ka).toBeCloseTo(2.29, 2);
    expect((beamHalfAngle(tw.ka, 0.5)! * 180) / Math.PI).toBeCloseTo(75.45, 1);
    const ps = piston(0.007, 40000, 1e-6, ...air);
    expect(ps.ka).toBeCloseTo(5.13, 2);
    expect((beamHalfAngle(ps.ka, 0.5)! * 180) / Math.PI).toBeCloseTo(25.6, 1);
    const so = piston(0.05, 50000, 1e-7, ...water);
    expect(so.ka).toBeCloseTo(10.6, 1);
    expect((beamHalfAngle(so.ka, 0.5)! * 180) / Math.PI).toBeCloseTo(12.06, 1);
    expect(so.Q).toBeCloseTo(114.2, 1);
    expect(20 * Math.log10(so.pAxis1m / Math.SQRT2 / 1e-6)).toBeCloseTo(198.8, 1); // source level re 1 µPa at 1 m
    expect(so.Rrad / (998 * 1482 * Math.PI * 0.05 ** 2)).toBeCloseTo(0.984, 3);
    expect(wo.Q).toBeCloseTo(2.005, 3);
    expect(wo.power * 1000).toBeCloseTo(7.65, 2);         // mW
    expect(wo.mrad * 1000).toBeCloseTo(0.878, 3);         // g
    expect(so.power).toBeCloseTo(5.64, 2);                // W
    expect(10 * Math.log10(so.Q)).toBeCloseTo(20.58, 2);
    expect((998 * 1482) / (1.204 * 343.2)).toBeCloseTo(3580, -1);
    expect(20 * Math.log10(20)).toBeCloseTo(26.0, 1);
    const sea = piston(0.05, 50000, 1e-7, 1025, 1500);
    expect(20 * Math.log10(sea.pAxis1m / Math.SQRT2 / 1e-6)).toBeCloseTo(199.0, 1);
    expect(sea.power).toBeCloseTo(5.86, 2);
    expect(10 * Math.log10(w3.Q)).toBeCloseTo(11.1, 1);
  });
});
