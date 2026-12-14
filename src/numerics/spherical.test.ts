import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { sphJ, sphJInfo, sphJMiller, sphJPrime, sphJSeries, sphJUpwardNaive, sphJZeros, sphY, upwardErrorGrowth, useSeries } from './spherical';
import { besselJ } from './special';
import { foForCentreTheta, meanTheta, shape, termsForTolerance, theta } from './conduction';

const rel = (a: number, b: number) => (b === 0 ? Math.abs(a) : Math.abs(a / b - 1));

describe('spherical Bessel functions against mpmath (50 digits)', () => {
  it('j_n to 1e-14 relative for 0 ≤ n ≤ 100, 1e-6 ≤ x ≤ 1000, in every method', () => {
    const used = new Set<string>();
    for (const [n, x, j] of ref.sphbessel as number[][]) {
      const r = sphJInfo(n, x); used.add(r.method);
      if (j === 0) expect(r.value, `j_${n}(${x}) underflows`).toBe(0);
      else expect(rel(r.value, j), `j_${n}(${x}) by ${r.method}`).toBeLessThan(1e-14);
    }
    expect([...used].sort()).toEqual(['closed form', 'downward (Miller)', 'power series', 'upward recurrence']);
  });
  it('y_n to 1e-14 relative (and −∞ where it overflows a double)', () => {
    for (const [n, x, , y] of ref.sphbessel as (number | null)[][]) {
      if (y === null) expect(sphY(n!, x!)).toBe(-Infinity);
      else expect(rel(sphY(n!, x!), y), `y_${n}(${x})`).toBeLessThan(1e-14);
    }
  });
  it('zeros of j_1, j_2, j_5 to 1e-15; j_1 zeros solve tan x = x; j_0 zeros are nπ', () => {
    for (const [n, zs] of Object.entries(ref.sphbessel_zeros)) {
      const z = sphJZeros(+n, 5);
      z.forEach((v, i) => expect(rel(v, (zs as number[])[i]), `j_${n} zero ${i + 1}`).toBeLessThan(1e-15));
    }
    for (const z of sphJZeros(1, 5)) expect(Math.tan(z) / z).toBeCloseTo(1, 12);
    expect(sphJZeros(0, 3)).toEqual([Math.PI, 2 * Math.PI, 3 * Math.PI]);
  });
});

describe('spherical Bessel functions: identities and independent checks', () => {
  it('agree with √(π/(2x)) J_{n+½}(x) from the library’s Bessel J code (DLMF 10.47.3), an independent route', () => {
    for (const n of [0, 1, 2, 4, 7, 10]) for (const x of [0.3, 1.7, 6, 13.5, 40]) {
      const viaJ = Math.sqrt(Math.PI / (2 * x)) * besselJ(n + 0.5, x);
      expect(Math.abs(sphJ(n, x) - viaJ), `n=${n} x=${x}`).toBeLessThan(1e-12 * Math.max(Math.abs(viaJ), 1e-3));
    }
  });
  it('satisfy the recurrence (DLMF 10.51.1), the ODE (10.47.1) and the derivative formula (10.51.2)', () => {
    for (const n of [1, 3, 8]) for (const x of [0.8, 4, 25]) {
      const s = (k: number) => sphJ(k, x);
      expect(Math.abs(s(n - 1) + s(n + 1) - ((2 * n + 1) / x) * s(n))).toBeLessThan(1e-14 * Math.max(1, Math.abs(((2 * n + 1) / x) * s(n))));
      const h = 1e-3, f = (u: number) => sphJ(n, u);
      const d1 = (-f(x + 2 * h) + 8 * f(x + h) - 8 * f(x - h) + f(x - 2 * h)) / (12 * h);
      const d2 = (-f(x + 2 * h) + 16 * f(x + h) - 30 * f(x) + 16 * f(x - h) - f(x - 2 * h)) / (12 * h * h);
      expect(Math.abs(d1 - sphJPrime(n, x))).toBeLessThan(1e-10);
      expect(Math.abs(x * x * d2 + 2 * x * d1 + (x * x - n * (n + 1)) * f(x))).toBeLessThan(1e-7 * x * x);
    }
  });
  it('sum rule Σ(2n+1) j_n(x)² = 1 (DLMF 10.60.12) and the Wronskian j_n y_{n−1} − j_{n−1} y_n = 1/x²', () => {
    for (const x of [0.5, 3, 17, 60]) {
      let s = 0; for (let n = 0; n <= Math.ceil(x) + 40; n++) s += (2 * n + 1) * sphJ(n, x) ** 2;
      expect(s).toBeCloseTo(1, 13);
      for (const n of [1, 5, 12]) expect(rel(sphJ(n, x) * sphY(n - 1, x) - sphJ(n - 1, x) * sphY(n, x), 1 / (x * x))).toBeLessThan(1e-11);
    }
  });
  it('methods agree where they meet: series vs Miller at the series limit, upward vs Miller just below n = x', () => {
    for (let n = 2; n <= 40; n += 3) {
      const xs = Math.sqrt(Math.max(1, 0.5 * (n + 1.5))) * (1 - 1e-12); // just inside the series limit
      expect(useSeries(n, xs)).toBe(true);
      expect(rel(sphJSeries(n, xs).value, sphJMiller(n, xs).values[n]), `n=${n}`).toBeLessThan(1e-14);
      const xu = n + 0.5; // upward branch (n < x)
      expect(sphJInfo(n, xu).method).toBe('upward recurrence');
      expect(rel(sphJInfo(n, xu).value, sphJMiller(n, xu).values[n]), `n=${n}`).toBeLessThan(1e-13);
    }
  });
  it('upward recurrence for j_n is unstable once n > x: j_20(5) comes out wrong by orders of magnitude, as y_n/y_1 predicts', () => {
    const good = sphJ(20, 5), bad = sphJUpwardNaive(20, 5);
    expect(rel(bad, good)).toBeGreaterThan(1e3);
    expect(Math.abs(bad / good)).toBeLessThan(1e5); expect(Math.sign(bad)).toBe(-Math.sign(good)); // content: off by a factor of thousands, wrong sign
    // the error is rounding (~1e-16 · |j_1|) amplified by the growth of y_n
    const predicted = 1e-16 * Math.abs(sphJ(1, 5)) * upwardErrorGrowth(20, 5);
    expect(Math.abs(bad - good) / predicted).toBeGreaterThan(0.01); expect(Math.abs(bad - good) / predicted).toBeLessThan(100);
    // while n < x the same recurrence is fine
    expect(rel(sphJUpwardNaive(20, 40), sphJ(20, 40))).toBeLessThan(1e-13);
  });
});

describe('sphere conduction (content claims for sphere-conduction)', () => {
  it('the sphere’s mode shape sin z / z is j_0, and its eigenvalues nπ are the zeros of j_0', () => {
    for (const z of [0.2, 1, 7.5]) expect(shape('sphere', z)).toBeCloseTo(sphJ(0, z), 15);
  });
  it('u = rθ turns the sphere into a slab: rθ_sphere(r) equals the series Σ 2(−1)^{n+1} sin(nπr)/(nπ) e^{−n²π²Fo}', () => {
    for (const r of [0.1, 0.5, 0.9]) for (const Fo of [0.01, 0.1]) {
      let s = 0; for (let n = 1; n <= 400; n++) s += ((2 * (n % 2 ? 1 : -1)) / (n * Math.PI)) * Math.sin(n * Math.PI * r) * Math.exp(-n * n * Math.PI * Math.PI * Fo);
      expect(r * theta('sphere', r, Fo, 400)).toBeCloseTo(s, 12);
    }
  });
  it('one term, θ_centre ≈ 2e^{−π²Fo}, is within 0.3 % for Fo ≥ 0.2; the mean is ≈ (6/π²) e^{−π²Fo}', () => {
    for (const Fo of [0.2, 0.3, 0.5, 1]) {
      const full = theta('sphere', 0, Fo, termsForTolerance('sphere', Fo, 1e-14));
      expect(rel(2 * Math.exp(-Math.PI * Math.PI * Fo), full), `Fo=${Fo}`).toBeLessThan(3e-3);
      expect(rel((6 / Math.PI ** 2) * Math.exp(-Math.PI * Math.PI * Fo), meanTheta('sphere', Fo, termsForTolerance('sphere', Fo, 1e-14)))).toBeLessThan(3e-3);
    }
  });
  it('at Fo = 0 the centre series does not converge: partial sums alternate 2, 0, 2, 0', () => {
    for (const N of [1, 2, 3, 50, 51]) expect(theta('sphere', 0, 0, N)).toBe(N % 2 ? 2 : 0);
  });
  it('a 25 mm-radius steel ball with its surface held at 20 °C from 600 °C: centre at 100 °C after about 14 s', () => {
    const alpha = 45 / (7850 * 475), R = 0.025, th = (100 - 20) / (600 - 20);
    const t = (foForCentreTheta('sphere', th) * R * R) / alpha;
    expect(t).toBeGreaterThan(13.5); expect(t).toBeLessThan(14.5);
    expect(rel((R * R) / (Math.PI ** 2 * alpha) * Math.log(2 / th), t)).toBeLessThan(3e-3); // one-term formula
  });
  it('the centre of a sphere reaches θ = 0.1 about 3.4 times sooner than the mid-plane of a wall with half-thickness R', () => {
    const ratio = foForCentreTheta('slab', 0.1) / foForCentreTheta('sphere', 0.1);
    expect(ratio).toBeGreaterThan(3.3); expect(ratio).toBeLessThan(3.5);
  });
});

describe('where upward recurrence visibly fails (audit)', () => {
  it('error passes 1 % first at n = 17 for x = 5 and n = 38 for x = 20 (it starts growing near n = x)', async () => {
    const { sphJUpwardNaive, sphJ } = await import('./spherical');
    const first = (x: number) => { for (let n = 0; n < 100; n++) if (Math.abs(sphJUpwardNaive(n, x) / sphJ(n, x) - 1) > 0.01) return n; return -1; };
    expect(first(5)).toBe(17); expect(first(20)).toBe(38);
  });
});
