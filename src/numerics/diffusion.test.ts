import { describe, expect, it } from 'vitest';
import { diffuseStep, total } from './diffusion';

describe('explicit diffusion step (heat-equation demo)', () => {
  const init = () => Float64Array.from({ length: 101 }, (_, i) => (i > 40 && i < 60 ? 1 : 0) + 0.3 * Math.sin(i / 3));
  it('conserves the total with insulated ends', () => {
    let u: Float64Array = init(); const t0 = total(u);
    for (let k = 0; k < 2000; k++) u = diffuseStep(u, 0.45);
    expect(total(u)).toBeCloseTo(t0, 10);
  });
  it('obeys the maximum principle: no new extremes', () => {
    let u: Float64Array = init(); const mx = Math.max(...u), mn = Math.min(...u);
    for (let k = 0; k < 500; k++) { u = diffuseStep(u, 0.5); expect(Math.max(...u)).toBeLessThanOrEqual(mx + 1e-12); expect(Math.min(...u)).toBeGreaterThanOrEqual(mn - 1e-12); }
  });
  it('decays a cosine mode at the analytic discrete rate', () => {
    const n = 101, k = 3, r = 0.4;
    let u: Float64Array = Float64Array.from({ length: n }, (_, i) => Math.cos((k * Math.PI * i) / (n - 1)));
    const g = 1 - 4 * r * Math.sin((k * Math.PI) / (2 * (n - 1))) ** 2;
    for (let s = 0; s < 50; s++) u = diffuseStep(u, r);
    expect(u[0]).toBeCloseTo(g ** 50, 10);
  });
  it('rejects unstable step sizes', () => expect(() => diffuseStep(new Float64Array(5), 0.6)).toThrow());
});
