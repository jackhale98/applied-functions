import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference2.json';
import { nomeOfS, sOfNome, theta, thetaImages, thetaQ, thetaSeries, type ThetaIndex } from './theta';
import { clarkTaylor, flashProfile, flashRear, FO_HALF, foForFraction, lossModel, rearCurve, rearWithLoss } from './laserFlash';
import { ellipK } from './elliptic';
import { gaussIntegrate } from './legendre';

const R = ref as unknown as { theta: [ThetaIndex, number, number, number][]; flash: number[][]; flashLoss: number[][] };

describe('theta functions against mpmath (50 digits)', () => {
  it('θ₁…θ₄ for q = e^{−πs}, s from 0.005 (q = 0.984) to 5: within 5e-12', () => {
    for (const [j, z, s, v] of R.theta) expect(Math.abs(theta(j, z, s) - v) / Math.max(Math.abs(v), 1e-3 * Math.min(1, 1 / Math.sqrt(s))), `${j} ${z} ${s}`).toBeLessThan(5e-12);
    expect(R.theta.length).toBe(216);
  });
  it('the q-series and the image series agree where both work, s = 0.4 to 2.5', () => {
    for (let s = 0.4; s <= 2.5; s += 0.1) for (const z of [0, 0.4, 1.1, Math.PI / 2, 3]) {
      expect(Math.abs(thetaSeries(3, z, s).value - thetaImages(z, s, false).value)).toBeLessThan(1e-14);
      expect(Math.abs(thetaSeries(2, z, s).value - thetaImages(z, s, true).value)).toBeLessThan(1e-14);
      expect(Math.abs(thetaSeries(4, z, s).value - thetaImages(z + Math.PI / 2, s, false).value)).toBeLessThan(1e-14);
    }
  });
  it('Jacobi’s identities: θ₂⁴ + θ₄⁴ = θ₃⁴ at z = 0, and θ₃(0)² = 2K/π', () => {
    for (const s of [0.05, 0.3, 1, 2]) {
      const [a, b, c] = [2, 3, 4].map((j) => theta(j as ThetaIndex, 0, s));
      expect(Math.abs(a ** 4 + c ** 4 - b ** 4) / b ** 4).toBeLessThan(1e-13);
      const k = (a / b) ** 2; // the modulus, DLMF 22.2.2
      if (k < 0.999) expect(Math.abs(b * b - (2 * ellipK(k)) / Math.PI) / (b * b)).toBeLessThan(1e-12);
    }
  });
  it('heat equation: ∂θ₃/∂(πs) = ¼ ∂²θ₃/∂z²', () => {
    const h = 1e-3;
    for (const [z, s] of [[0.3, 0.1], [1, 0.5], [0, 0.05]]) {
      const dt = (theta(3, z, s + h * s) - theta(3, z, s - h * s)) / (2 * h * s * Math.PI), zz = (theta(3, z + h, s) - 2 * theta(3, z, s) + theta(3, z - h, s)) / (h * h);
      expect(Math.abs(dt - zz / 4)).toBeLessThan(2e-4 * Math.max(1, Math.abs(dt)));
    }
  });
  it('plate cooled on both faces: surface flux θ₂(0, q) and the temperature as an integral of θ₁, q = e^{−π²Fo}', () => {
    for (const Fo of [0.05, 0.4]) {
      const s = Math.PI * Fo, slab = (xi: number) => { let v = 0; for (let n = 0; n < 40; n++) v += ((4 / Math.PI) * (n % 2 ? -1 : 1) * Math.exp(-(((n + 0.5) * Math.PI) ** 2) * Fo) * Math.cos((n + 0.5) * Math.PI * xi)) / (2 * n + 1); return v; };
      for (const xi of [0, 0.3, 0.8]) expect(gaussIntegrate((u) => theta(1, (Math.PI * u) / 2, s), xi, 1, 60)).toBeCloseTo(slab(xi), 12);
      expect(theta(2, 0, s)).toBeCloseTo((slab(1 - 1e-6) - slab(1)) / 1e-6, 5);
    }
  });
  it('nome conversions', () => { expect(nomeOfS(sOfNome(0.3))).toBeCloseTo(0.3, 14); expect(thetaQ(3, 0, 0)).toBe(1); expect(thetaQ(3, 0, 0.5)).toBeCloseTo(2.1289368272118774, 13); });
});

describe('laser flash', () => {
  it('times to reach 10 to 99 % of the final rise', () => { for (const [p, fo] of R.flash) expect(Math.abs(foForFraction(p / 100) - fo) / fo).toBeLessThan(1e-13); });
  it('Parker’s constant 0.1388: α = 0.1388 L²/t½, often written 1.38 L²/(π² t½)… = 1.370/π²', () => { expect(FO_HALF).toBeCloseTo(0.138785, 6); expect(FO_HALF * Math.PI ** 2).toBeCloseTo(1.3698, 4); });
  it('energy is conserved: the mean of the profile over the thickness is 1 at any time', () => {
    for (const Fo of [0.002, 0.02, 0.2]) { let s = 0; const N = 4000; for (let i = 0; i < N; i++) s += flashProfile((i + 0.5) / N, Fo) / N; expect(Math.abs(s - 1)).toBeLessThan(1e-6); }
    expect(flashProfile(1, 0.1)).toBeCloseTo(flashRear(0.1), 14);
  });
  it('with surface loss: against the 50-digit sums', () => { for (const [Bi, Fo, v] of R.flashLoss) expect(Math.abs(rearWithLoss(lossModel(Bi), Fo) - v)).toBeLessThan(1e-12); });
  it('loss solution satisfies an energy balance: small Bi decays as e^{−2Bi·Fo}', () => { const m = lossModel(0.01); expect(m.beta[0] ** 2).toBeCloseTo(0.02, 4); expect(rearCurve(m).peak).toBeLessThan(1); expect(rearCurve(m).peak).toBeGreaterThan(0.95); });
  it('Clark and Taylor’s correction recovers the true diffusivity within 1.1 % for Bi up to 1, where Parker’s formula is up to 40 % high', () => {
    let worst = 0;
    for (const Bi of [0.01, 0.05, 0.1, 0.3, 0.5, 1]) {
      const c = rearCurve(lossModel(Bi)), parker = FO_HALF / c.foAt(0.5), fixed = parker * clarkTaylor(c.foAt(0.75) / c.foAt(0.25));
      expect(parker).toBeGreaterThan(1); worst = Math.max(worst, Math.abs(fixed - 1));
    }
    expect(worst).toBeLessThan(0.0105);
    const one = rearCurve(lossModel(1)); expect(FO_HALF / one.foAt(0.5)).toBeCloseTo(1.398, 3);
    const none = rearCurve(lossModel(0)); expect(clarkTaylor(none.foAt(0.75) / none.foAt(0.25))).toBeCloseTo(1, 2);
  });
});
