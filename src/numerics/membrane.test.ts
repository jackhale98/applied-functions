import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { frequency, modes, shape } from './membrane';

const rel = (a: number, b: number) => Math.abs(a / b - 1);

/** Independent check: eigenvalues λ² of −(1/r)(r u′)′ + (n²/r²)u = λ²u on (0, 1), u(1) = 0, by finite volumes (N cells)
 *  made symmetric and counted with a Sturm sequence (bisection). Returns the lowest `count` values of λ. */
function fdRadial(n: number, N: number, count: number): number[] {
  const h = 1 / N, d = new Float64Array(N), e = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const r = (i + 0.5) * h, rw = i * h, re = (i + 1) * h;
    const diag = (rw + (i === N - 1 ? 2 * re : re)) / (h * h) + (n * n) / r; // ghost −u at the rim for u(1) = 0
    d[i] = diag / r;
    if (i < N - 1) e[i] = -re / (h * h) / Math.sqrt(r * (r + h));
  }
  const below = (x: number) => { let c = 0, q = d[0] - x; if (q < 0) c++; for (let i = 1; i < N; i++) { q = d[i] - x - (e[i - 1] * e[i - 1]) / (q || 1e-300); if (q < 0) c++; } return c; };
  const out: number[] = [];
  for (let k = 1; k <= count; k++) { let lo = 0, hi = 4000; for (let it = 0; it < 80; it++) { const m = (lo + hi) / 2; if (below(m) >= k) hi = m; else lo = m; } out.push(Math.sqrt(hi)); }
  return out;
}

describe('circular membrane', () => {
  it('Bessel zeros used for the modes agree with an independent finite-volume eigen-solve (Richardson, 2000/4000 cells) to 1e-6', () => {
    const ms = modes(12);
    for (const n of [0, 1, 2, 3]) {
      const a = fdRadial(n, 2000, 3), b = fdRadial(n, 4000, 3);
      for (let m = 1; m <= 3; m++) {
        const md = ms.find((x) => x.n === n && x.m === m); if (!md) continue;
        expect(rel((4 * b[m - 1] - a[m - 1]) / 3, md.j), `n=${n} m=${m}`).toBeLessThan(1e-6);
      }
    }
  });
  it('and agree with mpmath for J₀ to 1e-13', () => {
    const z0 = (ref.zeros as [number, number[]][]).find(([nu]) => nu === 0)![1];
    const m0 = modes(30).filter((x) => x.n === 0);
    m0.forEach((md, i) => expect(rel(md.j, z0[i])).toBeLessThan(1e-13));
  });
  it('frequency ratios to the fundamental: 1.593, 2.136, 2.295, 2.653, 2.917, 3.155, 3.500, 3.598, 3.647 — not harmonic', () => {
    const r = modes(10).map((m) => m.ratio);
    [1, 1.593, 2.136, 2.295, 2.653, 2.917, 3.155, 3.500, 3.598, 3.647].forEach((v, i) => expect(r[i], `mode ${i + 1}`).toBeCloseTo(v, 3));
    expect(modes(4).map((m) => `${m.n},${m.m}`)).toEqual(['0,1', '1,1', '2,1', '0,2']);
  });
  it('mode shapes satisfy ∇²w + j²w = 0 and vanish at the rim; mode (n, m) has m − 1 nodal circles', () => {
    for (const md of modes(8)) {
      const h = 1e-3, f = (x: number, y: number) => shape(md, Math.hypot(x, y), Math.atan2(y, x));
      for (const [x, y] of [[0.3, 0.2], [-0.4, 0.35], [0.1, -0.6]]) {
        const lap = (f(x + h, y) + f(x - h, y) + f(x, y + h) + f(x, y - h) - 4 * f(x, y)) / (h * h);
        expect(Math.abs(lap + md.j * md.j * f(x, y)), `${md.n},${md.m}`).toBeLessThan(1e-4 * md.j ** 2);
      }
      expect(Math.abs(shape(md, 1, 0.3))).toBeLessThan(1e-12);
      let c = 0, prev = shape(md, 0.001, 0); for (let i = 2; i < 1000; i++) { const v = shape(md, i / 1000, 0); if (v * prev < 0) c++; prev = v; }
      expect(c, `${md.n},${md.m}`).toBe(md.m - 1);
    }
  });
  it('frequency scales as √(T/σ)/a: doubling the tension raises every mode by √2 = 41 %', () => {
    const j = modes(1)[0].j;
    expect(frequency(j, 0.15, 2000, 0.2) / frequency(j, 0.15, 1000, 0.2)).toBeCloseTo(Math.SQRT2, 14);
    expect(frequency(j, 0.15, 1000, 0.2)).toBeCloseTo((2.404825557695773 / (2 * Math.PI * 0.15)) * Math.sqrt(5000), 10);
  });
});
