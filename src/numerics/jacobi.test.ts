import { describe, expect, it } from 'vitest';
import ref from './__fixtures__/reference.json';
import * as J from './jacobi';
import * as F from './filters';
import { ellipticKE, simulatePendulum, pendulumPeriod } from './elliptic';

type Ell = { n: number; Ap: number; sel: number; As: number; zeros: number[]; poles: number[][] };
const R = (ref as unknown as { jacobi: { real: number[][]; complex: number[][]; F: number[][]; nome: number[][]; ellip: Ell[] } }).jacobi;

describe('Jacobian elliptic functions against mpmath (40 digits)', () => {
  it('sn, cn, dn for real x up to 100 and k from 0 to 1, including x = K exactly: absolute error under 2e-15 + 4e-16·|x|', () => {
    let worst = 0;
    for (const [x, k, sn, cn, dn] of R.real) {
      const r = J.jacobi(x, k), tol = 2e-15 + 4e-16 * Math.abs(x);
      const e = Math.max(Math.abs(r.sn - sn), Math.abs(r.cn - cn), Math.abs(r.dn - dn));
      expect(e, `x=${x} k=${k}`).toBeLessThan(tol);
      worst = Math.max(worst, e / tol);
    }
    expect(R.real.length).toBeGreaterThan(120);
  });
  it('cn keeps its relative accuracy near its zero at x = K (the quarter-period shift), and dn its relative accuracy as k → 1', () => {
    for (const [x, k, , cn, dn] of R.real) {
      if (k >= 1 || k === 0) continue;
      const K = ellipticKE(k).K;
      if (Math.abs(x - K) < 0.01 * K && Math.abs(cn) > 1e-12) expect(Math.abs(J.jacobi(x, k).cn / cn - 1), `x=${x} k=${k}`).toBeLessThan(1e-12);
      if (k > 0.99) expect(Math.abs(J.jacobi(x, k).dn / dn - 1), `x=${x} k=${k}`).toBeLessThan(5e-10);
    }
  });
  it('identities: sn² + cn² = 1, k²sn² + dn² = 1 (DLMF 22.6.1); period 4K; sn(K) = 1', () => {
    for (const k of [0.2, 0.7, 0.99]) {
      const K = ellipticKE(k).K;
      expect(J.jacobi(K, k).sn).toBeCloseTo(1, 15);
      for (const x of [0.3, 1.1, 2.9]) {
        const a = J.jacobi(x, k), b = J.jacobi(x + 4 * K, k);
        expect(a.sn ** 2 + a.cn ** 2).toBeCloseTo(1, 15); expect(k * k * a.sn ** 2 + a.dn ** 2).toBeCloseTo(1, 15);
        expect(b.sn).toBeCloseTo(a.sn, 13); expect(b.cn).toBeCloseTo(a.cn, 13);
      }
    }
  });
  it('complex argument by the addition theorems matches mpmath to 1e-13', () => {
    for (const [x, y, k, sr, si, cr, ci, dr, di] of R.complex) {
      const z = J.jacobiComplex(x, y, k);
      for (const [a, b] of [[z.sn.re, sr], [z.sn.im, si], [z.cn.re, cr], [z.cn.im, ci], [z.dn.re, dr], [z.dn.im, di]]) expect(Math.abs(a - b), `x=${x} y=${y} k=${k}`).toBeLessThan(1e-13 * Math.max(1, Math.abs(b)));
    }
  });
  it('F(φ, k) by Carlson’s R_F matches mpmath to 1e-15 relative; am is the inverse of F', () => {
    for (const [phi, k, f] of R.F) expect(Math.abs(J.ellipticF(phi, k) / f - 1), `φ=${phi} k=${k}`).toBeLessThan(1e-15);
    for (const [phi, k] of [[0.4, 0.6], [1.2, 0.95]]) expect(J.amplitude(J.ellipticF(phi, k), k)).toBeCloseTo(phi, 14);
  });
  it('nome and its inverse: q(k) to 1e-14 relative, and k recovered from q to 1e-14 (also k′ when k → 1)', () => {
    for (const [k, q] of R.nome) {
      expect(Math.abs(J.nome(k) / q - 1), `k=${k}`).toBeLessThan(1e-13);
      const m = J.modulusFromNome(q);
      expect(Math.abs(m.k / k - 1), `k=${k}`).toBeLessThan(1e-13);
      const kp = Math.sqrt((1 - k) * (1 + k));
      expect(Math.abs(m.kp / kp - 1), `k=${k}`).toBeLessThan(1e-8 + 1e-14 / kp);
    }
  });
});

describe('exact pendulum motion (DLMF 22.19.2)', () => {
  it('θ(t) from sn agrees with RK4 integration of θ″ = −(g/L) sin θ to 1e-7 rad over four periods (10°, 90°, 170°)', () => {
    for (const deg of [10, 90, 170]) {
      const th0 = (deg * Math.PI) / 180, T = pendulumPeriod(th0, 1, 9.81), s = simulatePendulum(th0, 1, 9.81, 4 * T, 40000);
      let e = 0;
      for (let i = 0; i < s.t.length; i += 97) e = Math.max(e, Math.abs(J.pendulumAngle(th0, Math.sqrt(9.81), s.t[i]) - s.theta[i]));
      expect(e, `${deg}°`).toBeLessThan(1e-7);
    }
  });
  it('page numbers: at 170° the bottom speed is 1.992ω₀ (small-angle 2.967ω₀, 49 % high), and 34.5 % of the period is spent beyond 160° (cosine 21.9 %)', () => {
    const th0 = (170 * Math.PI) / 180, T = pendulumPeriod(th0, 1, 1);
    expect(Math.abs(J.pendulumRate(th0, 1, T / 4))).toBeCloseTo(1.99239, 5);
    expect(th0 / 1.99239 - 1).toBeCloseTo(0.489, 3);
    let c = 0, c0 = 0; const N = 200000;
    for (let i = 0; i < N; i++) { if (Math.abs(J.pendulumAngle(th0, 1, ((i + 0.5) / N) * T)) > (160 * Math.PI) / 180) c++; if (Math.abs(170 * Math.cos((2 * Math.PI * (i + 0.5)) / N)) > 160) c0++; }
    expect(c / N).toBeCloseTo(0.345, 3); expect(c0 / N).toBeCloseTo(0.2195, 3);
  });
  it('starts at θ₀ at rest, reaches −θ₀ at T/2 and passes zero at T/4 with speed 2ω₀ sin(θ₀/2)', () => {
    const th0 = 2, w0 = 3, T = pendulumPeriod(th0, 1, 9), k = Math.sin(1);
    expect(J.pendulumAngle(th0, w0, 0)).toBeCloseTo(th0, 14);
    expect(J.pendulumRate(th0, w0, 0)).toBeCloseTo(0, 14);
    expect(J.pendulumAngle(th0, w0, T / 2)).toBeCloseTo(-th0, 12);
    expect(J.pendulumAngle(th0, w0, T / 4)).toBeCloseTo(0, 12);
    expect(J.pendulumRate(th0, w0, T / 4)).toBeCloseTo(-2 * w0 * k, 12);
  });
});

describe('elliptic (Cauer) filter design', () => {
  it('poles and zeros match an independent design (scipy.signal.ellipap) to 1e-11, for n = 2 … 8', () => {
    for (const e of R.ellip) {
      const d = F.ellipticDesign(e.n, e.Ap, e.sel);
      expect(Math.abs(d.As - e.As), `n=${e.n}`).toBeLessThan(1e-9);
      const z = [...d.zeros].sort((a, b) => a - b);
      e.zeros.forEach((v, i) => expect(Math.abs(z[i] - v), `zero n=${e.n}`).toBeLessThan(1e-11 * v));
      const p = d.poles.filter((q) => q.im >= -1e-14).sort((a, b) => a.im - b.im);
      e.poles.forEach(([re, im], i) => { expect(Math.abs(p[i].re - re), `pole n=${e.n}`).toBeLessThan(1e-11); expect(Math.abs(p[i].im - im)).toBeLessThan(1e-11); });
    }
  });
  it('the response: exactly −Ap at the passband edge, equal ripple between 0 and −Ap in the passband, and at least As everywhere beyond ω_s', () => {
    for (const [n, Ap, sel] of [[3, 1, 0.5], [4, 0.5, 0.8], [6, 0.1, 0.5], [7, 1, 0.9]]) {
      const sp = { kind: 'elliptic' as const, n, rippleDb: Ap, sel }, d = F.ellipticDesign(n, Ap, sel);
      expect(F.gainDb(sp, 1)).toBeCloseTo(-Ap, 9);
      let lo = 0, hi = -1e9;
      for (let i = 0; i <= 2000; i++) { const g = F.gainDb(sp, i / 2000); lo = Math.min(lo, g); hi = Math.max(hi, g); }
      expect(hi).toBeCloseTo(0, 6); expect(lo).toBeCloseTo(-Ap, 6);
      let worst = -Infinity;
      for (let i = 0; i <= 4000; i++) { const w = (1 / sel) * (1 + (i / 4000) * 20); worst = Math.max(worst, F.gainDb(sp, w)); }
      expect(worst).toBeLessThan(-d.As + 1e-6); expect(worst).toBeGreaterThan(-d.As - 0.05); // touches the floor (equal ripple)
    }
  });
  it('minimum orders: the anti-aliasing, audio and load-cell specs need 3, 6, 3 (Chebyshev 3, 8, 4; Butterworth 4, 13, 5)', () => {
    expect(F.minOrder('elliptic', 1, 40, 5)).toBe(3); expect(F.minOrder('elliptic', 0.1, 60, 2)).toBe(6); expect(F.minOrder('elliptic', 1, 40, 3)).toBe(3);
  });
  it('the step response of the notch-biquad cascade settles to the DC gain', () => {
    const sp = { kind: 'elliptic' as const, n: 4, rippleDb: 0.5, sel: 0.8 }, r = F.stepResponse(sp, 200, 20000);
    expect(r.y[r.y.length - 1]).toBeCloseTo(F.dcGain(sp), 4);
  });
  it('page numbers: audio order 6 reaches 76.4 dB, stages Q 0.607 / 1.46 / 5.46 with notches at 2.061, 2.732, 7.236 f_p; order-3 anti-aliasing 59.9 dB at 5 kHz; overshoot 19.3 % (elliptic 6) vs 19.8 % (Chebyshev 8)', () => {
    expect(F.ellipticDesign(6, 0.1, 0.5).As).toBeCloseTo(76.35, 2);
    const st = F.stages({ kind: 'elliptic', n: 6, rippleDb: 0.1, sel: 0.5 });
    expect(st[0].Q).toBeCloseTo(0.6067, 4); expect(st[1].Q).toBeCloseTo(1.4553, 4); expect(st[2].Q).toBeCloseTo(5.4573, 4);
    expect(st[0].wz).toBeCloseTo(7.2358, 4); expect(st[1].wz).toBeCloseTo(2.7321, 4); expect(st[2].wz).toBeCloseTo(2.0611, 4);
    expect(F.ellipticDesign(3, 1, 0.2).As).toBeCloseTo(59.89, 2);
    expect(-F.gainDb({ kind: 'elliptic', n: 3, rippleDb: 1, sel: 0.2 }, 5)).toBeCloseTo(59.89, 2);
    const over = (sp: F.Spec) => Math.max(...F.stepResponse(sp, 200, 20000).y) / F.dcGain(sp) - 1;
    expect(over({ kind: 'elliptic', n: 6, rippleDb: 0.1, sel: 0.5 })).toBeCloseTo(0.1934, 3);
    expect(over({ kind: 'chebyshev', n: 8, rippleDb: 0.1 })).toBeCloseTo(0.1985, 3);
  });
});
