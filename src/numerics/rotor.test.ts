import { describe, expect, it } from 'vitest';
import * as R from './rotor';

const fan = { L: 1.2, d: 0.05, E: 207e9, rho: 7850, m: 60, zeta: 0.02 };
describe('Jeffcott rotor', () => {
  it('whirl: r/e = 1/(2ζ) at the critical speed with the deflection 90° behind the heavy spot; → 1 and 180° far above (self-centring); → 0 in phase far below', () => {
    expect(R.whirl(1, 0.02).amp).toBeCloseTo(25, 12); expect(R.whirl(1, 0.02).phase).toBeCloseTo(Math.PI / 2, 12);
    expect(R.whirl(100, 0.02).amp).toBeCloseTo(1, 3); expect(R.whirl(100, 0.02).phase).toBeCloseTo(Math.PI, 3);
    expect(R.whirl(0.01, 0.02).amp).toBeCloseTo(1e-4, 7);
  });
  it('the whirl solves the equations of motion m z″ + c z′ + k z = m e Ω² e^{iΩt} (complex check)', () => {
    for (const ratio of [0.5, 0.97, 1.3, 3]) {
      const k = R.shaftK(fan), wn = Math.sqrt(k / fan.m), W = ratio * wn, c = 2 * fan.zeta * fan.m * wn;
      const w = R.whirl(ratio, fan.zeta);
      // z = A e^{i(Ωt − φ)} with A = amp·e: (k − mΩ² + icΩ) A e^{−iφ} = m e Ω²
      const re = (k - fan.m * W * W) * Math.cos(-w.phase) - c * W * Math.sin(-w.phase), im = (k - fan.m * W * W) * Math.sin(-w.phase) + c * W * Math.cos(-w.phase);
      expect(re * w.amp).toBeCloseTo(fan.m * W * W, 6); expect(im * w.amp / (fan.m * W * W)).toBeCloseTo(0, 10);
    }
  });
  it('Dunkerley (a lower bound) and Rayleigh with the static deflection shape (an upper bound) bracket the first critical within 0.2 % for the fan', () => {
    const ms = fan.rho * Math.PI * (fan.d / 2) ** 2 * fan.L;
    const rayleigh = Math.sqrt(R.shaftK(fan) / (fan.m + (17 / 35) * ms));
    expect(R.dunkerley(fan)).toBeLessThan(rayleigh);
    expect(rayleigh / R.dunkerley(fan) - 1).toBeLessThan(0.002);
  });
  it('page numbers: fan critical 1526 rpm (disc alone 1637, shaft alone 4201); at 1480 rpm 97 % of critical, 13.3× amplification, 40.6 µm G 6.3 eccentricity, 542 µm whirl', () => {
    expect(R.rpm(R.dunkerley(fan))).toBeCloseTo(1525.6, 1); expect(R.rpm(R.discOmega(fan))).toBeCloseTo(1637.4, 1); expect(R.rpm(R.shaftOmega(fan))).toBeCloseTo(4201.2, 1);
    const W = (1480 * 2 * Math.PI) / 60, ratio = W / R.dunkerley(fan), w = R.whirl(ratio, 0.02), e = R.isoEccentricity(6.3, W);
    expect(ratio).toBeCloseTo(0.970, 3); expect(w.amp).toBeCloseTo(13.34, 2); expect(e * 1e6).toBeCloseTo(40.65, 2); expect(w.amp * e * 1e6).toBeCloseTo(542.3, 1);
    const st = { ...fan, d: 0.06 }, r2 = W / R.dunkerley(st);
    expect(R.rpm(R.dunkerley(st))).toBeCloseTo(2135.8, 1); expect(r2).toBeCloseTo(0.693, 3); expect(R.whirl(r2, 0.02).amp).toBeCloseTo(0.922, 3);
    const W3 = (3000 * 2 * Math.PI) / 60, r3 = W3 / R.dunkerley(fan);
    expect(R.whirl(r3, 0.02).amp).toBeCloseTo(1.35, 2); expect(R.isoEccentricity(6.3, W3) * 1e6).toBeCloseTo(20.05, 2);
  });
});
