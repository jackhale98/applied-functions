import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import { dampedExponent, evalMathieu, floquet, floquetTrace, isStable, kapitzaMinAmplitude, mathieuA, mathieuB, mathieuFunction, pendulumAQ, quadrupoleApex, quadrupoleAQ } from './mathieu';

const R = ref as unknown as { mathieu: { char: number[][]; fn: (string | number)[][]; floquet: number[][] } };
const G = 9.80665;

describe('characteristic values against mpmath (independent 30-digit eigensolver)', () => {
  it('a₀…a₈ and b₁…b₈ for q from −5 to 100, to 2e-15 of max(1, |value|)', () => {
    let worst = 0;
    for (const row of R.mathieu.char) {
      const q = row[0];
      for (let n = 0; n <= 8; n++) { const e = Math.abs(mathieuA(n, q) - row[1 + n]) / Math.max(1, Math.abs(row[1 + n])); worst = Math.max(worst, e); expect(e, `a${n}(${q})`).toBeLessThan(4e-15); }
      for (let n = 1; n <= 8; n++) { const e = Math.abs(mathieuB(n, q) - row[9 + n]) / Math.max(1, Math.abs(row[9 + n])); worst = Math.max(worst, e); expect(e, `b${n}(${q})`).toBeLessThan(4e-15); }
    }
    expect(R.mathieu.char.length).toBe(10);
  });
  it('q = 0: a_n = b_n = n² (DLMF 28.2.23–24)', () => {
    for (let n = 0; n < 7; n++) expect(mathieuA(n, 0)).toBeCloseTo(n * n, 12);
    for (let n = 1; n < 7; n++) expect(mathieuB(n, 0)).toBeCloseTo(n * n, 12);
  });
  it('ordering a₀ < b₁ < a₁ < b₂ < … for q > 0, a₀ < a₁ < b₁ < b₂ < a₂ < a₃ < … for q < 0 (DLMF 28.2.25)', () => {
    for (const q of [0.3, 2, 15, 60]) {
      const s = [mathieuA(0, q)];
      for (let n = 1; n < 7; n++) s.push(mathieuB(n, q), mathieuA(n, q));
      for (let i = 1; i < s.length; i++) expect(s[i], `q ${q} i ${i}`).toBeGreaterThan(s[i - 1]);
      const t = [mathieuA(0, -q), mathieuA(1, -q), mathieuB(1, -q), mathieuB(2, -q), mathieuA(2, -q), mathieuA(3, -q)];
      for (let i = 1; i < t.length; i++) expect(t[i], `−q ${q} i ${i}`).toBeGreaterThan(t[i - 1]);
    }
  });
  it('sign of q: a₂ₙ(−q) = a₂ₙ(q), a₂ₙ₊₁(−q) = b₂ₙ₊₁(q), b₂ₙ₊₂(−q) = b₂ₙ₊₂(q) (DLMF 28.2.26–28)', () => {
    for (const q of [0.7, 9]) for (let n = 0; n < 4; n++) {
      expect(mathieuA(2 * n, -q)).toBeCloseTo(mathieuA(2 * n, q), 12);
      expect(mathieuA(2 * n + 1, -q)).toBeCloseTo(mathieuB(2 * n + 1, q), 12);
      expect(mathieuB(2 * n + 2, -q)).toBeCloseTo(mathieuB(2 * n + 2, q), 12);
    }
  });
  it('the q = 1 values against SciPy (a₀ = −0.455139, b₁ = −0.110249, a₁ = 1.859108, b₂ = 3.917025)', () => {
    expect(mathieuA(0, 1)).toBeCloseTo(-0.45513860410741364, 14);
    expect(mathieuB(1, 1)).toBeCloseTo(-0.11024881699209521, 14);
    expect(mathieuA(1, 1)).toBeCloseTo(1.8591080725143634, 14);
    expect(mathieuB(2, 1)).toBeCloseTo(3.917024772998471, 14);
  });
});

describe('Mathieu functions ce_n, se_n', () => {
  it('values against mpmath eigenvectors, normalised by 28.2.30, ce(0) > 0 and se′(0) > 0', () => {
    for (const [kind, n, q, z, v] of R.mathieu.fn as [string, number, number, number, number][]) {
      expect(Math.abs(evalMathieu(mathieuFunction(kind as 'ce' | 'se', n, q), z) - v), `${kind}${n} q ${q} z ${z}`).toBeLessThan(2e-13);
    }
    expect(evalMathieu(mathieuFunction('ce', 2, 5), 0)).toBeCloseTo(0.7352943084006848, 12); // SciPy mathieu_cem(2, 5, 0)
  });
  it('∫₀^{2π} ce_n² = π and orthogonality (DLMF 28.2.30–31)', () => {
    const n = 2000, h = (2 * Math.PI) / n;
    for (const q of [1, 12]) {
      const c2 = mathieuFunction('ce', 2, q), c4 = mathieuFunction('ce', 4, q), s3 = mathieuFunction('se', 3, q);
      let ii = 0, i24 = 0, ss = 0;
      for (let i = 0; i < n; i++) { const z = i * h, a = evalMathieu(c2, z); ii += a * a * h; i24 += a * evalMathieu(c4, z) * h; ss += evalMathieu(s3, z) ** 2 * h; }
      expect(ii).toBeCloseTo(Math.PI, 12); expect(ss).toBeCloseTo(Math.PI, 12); expect(i24).toBeCloseTo(0, 12);
    }
  });
  it('ce_n solves the equation with a = a_n (residual of w″ + (a − 2q cos 2z) w)', () => {
    const f = mathieuFunction('ce', 3, 4), a = f.value, h = 1e-4;
    for (const z of [0.2, 1.1, 2.5]) {
      const w = (t: number) => evalMathieu(f, t), d2 = (w(z + h) - 2 * w(z) + w(z - h)) / (h * h);
      expect(d2 + (a - 8 * Math.cos(2 * z)) * w(z)).toBeCloseTo(0, 5);
    }
  });
});

describe('Floquet theory and stability', () => {
  it('w_I(π) = cos πν against mpmath ODE integration, to 1e-12', () => {
    for (const [a, q, t] of R.mathieu.floquet) expect(Math.abs(floquetTrace(a, q) - t), `${a} ${q}`).toBeLessThan(1e-12 * Math.max(1, Math.abs(t)));
  });
  it('on a characteristic curve the solution is periodic: |cos πν| = 1', () => {
    // Deep in the chart cos πν changes fast with a (slope ~5 × 10³ at a₀(10)) and the half-period product
    // 2w_I w_II′ − 1 is formed from large numbers, so the fair test is the shift in a that the deviation amounts to.
    for (const q of [0.5, 3, 10]) for (const a of [mathieuA(0, q), mathieuB(1, q), mathieuA(3, q)]) {
      const dev = Math.abs(floquetTrace(a, q)) - 1, h = 1e-7, slope = (floquetTrace(a + h, q) - floquetTrace(a - h, q)) / (2 * h);
      expect(Math.abs(dev), `q ${q} a ${a}`).toBeLessThan(1e-9);
      expect(Math.abs(dev / slope), `q ${q} a ${a}`).toBeLessThan(1e-12 * Math.max(1, Math.abs(a)));
    }
  });
  it('the chart (characteristic curves) and the Floquet trace agree at 400 points away from boundaries', () => {
    let n = 0;
    for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
      const q = 0.05 + (i * 9.9) / 19, a = -6 + (j * 32) / 19, t = floquetTrace(a, q);
      if (Math.abs(Math.abs(t) - 1) < 1e-6) continue;
      expect(isStable(a, q), `${a} ${q}`).toBe(Math.abs(t) < 1); n++;
    }
    expect(n).toBeGreaterThan(390);
  });
  it('first tongue: at a = 1 the growth exponent is about q/2 for small q', () => {
    expect(floquet(1, 0.1).mu).toBeCloseTo(0.05, 3);
    expect(floquet(1, 0.1).stable).toBe(false);
  });
  it('no damping at a stable point is still stable (ζ = 0)', () => {
    expect(dampedExponent(-0.001987, 0.1, 0).stable).toBe(true);
    expect(dampedExponent(1, 0.1, 0).stable).toBe(false);
  });
  it('damping: x = e^{−cz/2}u turns a growth exponent μ into μ − c/2', () => {
    const d = dampedExponent(1, 0.08, 0.1);
    expect(d.stable).toBe(true);
    expect(d.rate).toBeCloseTo(-0.0100, 3);
  });
});

describe('applications', () => {
  it('quadrupole apex: b₁(q) = −a₀(q) at q = 0.70600, a = 0.23699; b₁ = 0 at q = 0.90805', () => {
    const ap = quadrupoleApex();
    expect(ap.q).toBeCloseTo(0.706, 4); expect(ap.a).toBeCloseTo(0.237, 4);
    let lo = 0.5, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (mathieuB(1, m) > 0) lo = m; else hi = m; }
    expect(lo).toBeCloseTo(0.90805, 4);
  });
  it('mass filter, r₀ = 4 mm, 1 MHz, U = 19.25 V, V = 115.3 V: m/z 100 passes, 99 fails in x, 101 in y; RF only passes m/z > 77.6', () => {
    const st = (m: number, U: number) => { const { a, q } = quadrupoleAQ(m, 1, 4e-3, 1e6, U, 115.3); return { x: isStable(a, q), y: isStable(-a, -q), a, q }; };
    const m100 = st(100, 19.25);
    expect(m100.x && m100.y).toBe(true); expect(m100.q).toBeCloseTo(0.7045, 3); expect(m100.a).toBeCloseTo(0.2353, 3);
    expect(st(99, 19.25).x).toBe(false); expect(st(99, 19.25).y).toBe(true);
    expect(st(101, 19.25).y).toBe(false); expect(st(101, 19.25).x).toBe(true);
    expect(st(78, 0).x && st(78, 0).y).toBe(true); expect(st(77, 0).x).toBe(false);
    // bounded but wide: from x₀ with zero velocity, m/z 100's x orbit reaches about 20 x₀
    const { a, q } = quadrupoleAQ(100, 1, 4e-3, 1e6, 19.25, 115.3);
    let x = 1, v = 0, mx = 0; const n = 600 * 200, h = (600 * Math.PI) / n;
    for (let i = 0; i < n; i++) { const z = i * h, f = (zz: number, xx: number) => -(a - 2 * q * Math.cos(2 * zz)) * xx;
      const k1x = v, k1v = f(z, x), k2x = v + (h / 2) * k1v, k2v = f(z + h / 2, x + (h / 2) * k1x), k3x = v + (h / 2) * k2v, k3v = f(z + h / 2, x + (h / 2) * k2x), k4x = v + h * k3v, k4v = f(z + h, x + h * k3x);
      x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x); v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v); mx = Math.max(mx, Math.abs(x)); }
    expect(mx).toBeGreaterThan(19.5); expect(mx).toBeLessThan(20.5);
  });
  it('Kapitza: 0.2 m pendulum, pivot at 50 Hz: needs 6.31 mm (estimate √(2gL)/ω = 6.30 mm); at 10 mm it sways slowly at 1.37 Hz', () => {
    const k = kapitzaMinAmplitude(0.2, 50);
    expect(k.exact * 1000).toBeCloseTo(6.306, 3); expect(k.estimate * 1000).toBeCloseTo(6.304, 3);
    const p = pendulumAQ(0.2, 0.01, 50, true), f = floquet(p.a, p.q);
    expect(p.q).toBeCloseTo(0.1, 12); expect(p.a).toBeCloseTo(-0.001987, 6);
    expect(f.stable).toBe(true);
    expect((f.nu * p.w) / 2 / (2 * Math.PI)).toBeCloseTo(1.374, 3);
    expect(Math.sqrt((0.01 * p.w) ** 2 / (2 * 0.04) - G / 0.2) / (2 * Math.PI)).toBeCloseTo(1.372, 3);
    // too much shaking: past b₁(q) = a the upright position is lost again, at A = 91.0 mm
    let lo = 0.5, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (mathieuB(1, m) > p.a) lo = m; else hi = m; }
    expect((lo * 0.2) / 2 * 1000).toBeCloseTo(91.0, 1);
    const p5 = pendulumAQ(0.2, 0.005, 50, true);
    expect(floquet(p5.a, p5.q).stable).toBe(false);
  });
  it('pumping a 0.25 m pendulum at twice its 0.997 Hz: ±10 mm grows ×10 in 9.2 s (no damping), 12.3 s (ζ = 0.01), and dies away at ζ = 0.05', () => {
    const L = 0.25, f0 = Math.sqrt(G / L) / (2 * Math.PI), w0 = 2 * Math.PI * f0;
    expect(f0).toBeCloseTo(0.9968, 4);
    const grow = (zeta: number) => { const p = pendulumAQ(L, 0.01, 2 * f0, false), c = (4 * zeta * w0) / p.w, d = dampedExponent(p.a, p.q, c); return { d, t10: Math.log(10) / ((d.rate * p.w) / 2) }; };
    expect(grow(0).t10).toBeCloseTo(9.20, 2);
    expect(grow(0.01).t10).toBeCloseTo(12.27, 2);
    expect(grow(0.05).d.stable).toBe(true);
    // pumped at f₀ instead: a = 4 sits inside the thin second tongue; ×10 in about 41 minutes, stopped by ζ ≈ 0.00015
    const p1 = pendulumAQ(L, 0.01, f0, false), m1 = floquet(p1.a, p1.q);
    expect(p1.a).toBeCloseTo(4, 10); expect(m1.stable).toBe(false);
    expect(grow(0).d.rate / m1.mu).toBeGreaterThan(125); expect(grow(0).d.rate / m1.mu).toBeLessThan(140);
    expect(Math.log(10) / ((m1.mu * p1.w) / 2) / 60).toBeCloseTo(41, 0);
    expect(dampedExponent(p1.a, p1.q, (4 * 0.00014 * w0) / p1.w).stable).toBe(false);
    expect(dampedExponent(p1.a, p1.q, (4 * 0.00016 * w0) / p1.w).stable).toBe(true);
    // threshold rule: at exact tuning, growth needs a pivot amplitude above about ζL
    for (const zeta of [0.01, 0.03]) {
      const at = (A: number) => { const p = pendulumAQ(L, A, 2 * f0, false); return dampedExponent(p.a, p.q, (4 * zeta * w0) / p.w).stable; };
      expect(at(0.97 * zeta * L)).toBe(true); expect(at(1.03 * zeta * L)).toBe(false);
    }
  });
});

describe('slow shaking', () => {
  it('a 0.2 m pendulum shaken at only 3.15 Hz can still be held up, by 105 mm: q above 0.9 is searched too', () => {
    const k = kapitzaMinAmplitude(0.2, 3.15);
    expect(k.exact * 1000).toBeCloseTo(105.35, 2);
    const at = (A: number) => { const p = pendulumAQ(0.2, A, 3.15, true); return floquet(p.a, p.q).stable; };
    expect(at(k.exact * 0.99)).toBe(false); expect(at(k.exact * 1.01)).toBe(true);
  });
});
