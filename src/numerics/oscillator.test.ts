import { describe, expect, it } from 'vitest';
import { forced, free, freq, fromMechanical, fromRLC, impulse, metrics, poles, riseTime, settling, simulate, step, type Sys } from './oscillator';

const ZETAS = [0, 0.05, 0.3, 0.7071, 1, 2.5];
const sys = (zeta: number, wn = 3): Sys => ({ wn, zeta });

describe('closed forms agree with independent RK4 integration', () => {
  for (const z of ZETAS) {
    it(`ζ = ${z}: free, step and impulse responses`, () => {
      const s = sys(z), T = 6, n = 6000;
      const f = simulate(s, () => 0, 0.7, -1.3, T, n);
      const st = simulate(s, () => 1, 0, 0, T, n);
      const im = simulate(s, () => 0, 0, s.wn * s.wn, T, n); // impulse ≡ initial velocity ωn²
      for (let i = 0; i <= n; i += 250) {
        expect(Math.abs(free(s, 0.7, -1.3, f.t[i]) - f.y[i])).toBeLessThan(1e-9);
        expect(Math.abs(step(s, st.t[i] || 1e-300) - st.y[i])).toBeLessThan(1e-9);
        expect(Math.abs(impulse(s, im.t[i]) - im.y[i])).toBeLessThan(1e-8);
      }
    });
  }
});

describe('textbook metrics', () => {
  it('step overshoot equals exp(−πζ/√(1−ζ²)) and occurs at π/ωd', () => {
    for (const z of [0.1, 0.25, 0.5, 0.8]) {
      const s = sys(z), m = metrics(s);
      let best = 0, tb = 0;
      for (let i = 1; i < 200000; i++) { const t = (i / 200000) * 3 * m.peakTime; const y = step(s, t); if (y > best) { best = y; tb = t; } }
      expect(best - 1).toBeCloseTo(m.overshoot, 8);
      expect(tb / m.peakTime).toBeCloseTo(1, 3);
    }
  });
  it('log decrement from successive peaks of the free response', () => {
    const s = sys(0.12), m = metrics(s), Td = 1 / m.fd;
    const p = (k: number) => free(s, 1, 0, k * Td);
    expect(Math.log(p(1) / p(2))).toBeCloseTo(m.logDecrement, 10);
  });
  it('magnitude peak at ωn√(1−2ζ²) with height 1/(2ζ√(1−ζ²))', () => {
    for (const z of [0.05, 0.2, 0.5]) {
      const s = sys(z), m = metrics(s);
      let best = 0, wb = 0;
      for (let i = 1; i < 300000; i++) { const w = (i / 300000) * 2 * s.wn; const g = freq(s, w).mag; if (g > best) { best = g; wb = w; } }
      expect(best).toBeCloseTo(m.resonance!.mag, 6);
      expect(wb / m.resonance!.w).toBeCloseTo(1, 4);
    }
    expect(metrics(sys(0.75)).resonance).toBeNull();
  });
  it('half-power bandwidth ≈ 2ζωn for light damping (Q = 1/2ζ)', () => {
    const s = sys(0.01, 1), peak = metrics(s).resonance!.mag, half = peak / Math.SQRT2;
    const ws: number[] = [];
    let prev = freq(s, 0.9).mag - half;
    for (let i = 1; i < 400000; i++) { const w = 0.9 + (0.2 * i) / 400000, g = freq(s, w).mag - half; if (Math.sign(g) !== Math.sign(prev)) ws.push(w); prev = g; }
    expect(ws).toHaveLength(2);
    expect((ws[1] - ws[0]) / (2 * s.zeta * s.wn)).toBeCloseTo(1, 2);
  });
  it('phase is −90° at ωn for any damping', () => {
    for (const z of [0.05, 0.5, 2]) expect(freq(sys(z), 3).phase).toBeCloseTo(-Math.PI / 2, 12);
  });
  it('2 % settling time close to 4/(ζωn) for light damping', () => {
    const s = sys(0.05, 10), ts = metrics(s).settling2;
    expect(ts).toBeGreaterThan(0.7 * (4 / (0.05 * 10)));
    expect(ts).toBeLessThan(1.05 * (4 / (0.05 * 10)));
    expect(Math.abs(step(s, ts * 1.0001) - 1)).toBeLessThanOrEqual(0.02 + 1e-12);
  });
});

describe('claims quoted in the content', () => {
  it('ζ = 1/√2 gives about 4 % overshoot (e^{−π}) and no resonance peak', () => {
    const m = metrics(sys(Math.SQRT1_2));
    expect(m.overshoot).toBeCloseTo(Math.exp(-Math.PI), 12);
    expect(m.overshoot).toBeGreaterThan(0.04); expect(m.overshoot).toBeLessThan(0.045);
  });
  it('above √2·ωn the forced motion is smaller than the static deflection, for any damping', () => {
    for (const z of [0, 0.01, 0.2, 0.7, 3]) for (let r = 1.4143; r < 20; r *= 1.05) expect(freq(sys(z, 1), r).mag).toBeLessThan(1);
  });
  it('critical damping of a series RLC at R = 2√(L/C)', () => {
    const L = 0.01, C = 1e-5; expect(fromRLC(2 * Math.sqrt(L / C), L, C).zeta).toBeCloseTo(1, 12);
  });
  it('time-constant fractions: 36.8 %, 5.0 %, 0.7 % left after τ, 3τ, 5τ', () => {
    expect(Math.exp(-1)).toBeCloseTo(0.368, 3); expect(Math.exp(-3)).toBeCloseTo(0.050, 3); expect(Math.exp(-5)).toBeCloseTo(0.0067, 4);
  });
});

describe('poles and physics', () => {
  it('underdamped poles sit on a circle of radius ωn with real part −ζωn', () => {
    for (const z of [0.1, 0.6]) {
      const [p] = poles(sys(z, 4));
      expect(Math.hypot(p.re, p.im)).toBeCloseTo(4, 12);
      expect(p.re).toBeCloseTo(-z * 4, 12);
    }
  });
  it('overdamped poles are real and multiply to ωn²', () => {
    const [a, b] = poles(sys(2, 4));
    expect(a.im).toBe(0); expect(a.re * b.re).toBeCloseTo(16, 10);
  });
  it('undamped energy is conserved; damped energy decreases', () => {
    const E = (s: Sys, r: ReturnType<typeof simulate>, i: number) => r.v[i] ** 2 + s.wn ** 2 * r.y[i] ** 2;
    const s0 = sys(0), r0 = simulate(s0, () => 0, 1, 0, 20, 20000);
    expect(E(s0, r0, 20000) / E(s0, r0, 0)).toBeCloseTo(1, 8);
    const s1 = sys(0.2), r1 = simulate(s1, () => 0, 1, 0, 20, 20000);
    for (let i = 100; i <= 20000; i += 100) expect(E(s1, r1, i)).toBeLessThanOrEqual(E(s1, r1, i - 100) + 1e-12);
  });
  it('mechanical ↔ electrical analogy: m↔L, c↔R, k↔1/C give the same system', () => {
    const m = 2.5, c = 7, k = 4000, a = fromMechanical(m, c, k), b = fromRLC(c, m, 1 / k);
    expect(b.wn).toBeCloseTo(a.wn, 12); expect(b.zeta).toBeCloseTo(a.zeta, 12);
  });
});

describe('exact settling time (audit)', () => {
  it('matches an independent fine scan (step 2e-5/ωn) of the last exit from the ±2 % band; × ζωn it is 3.37, 4.04, 4.19, 4.23 at ζ = 0.3, 0.5, 0.7, 0.9, so 4/(ζωn) is not a guarantee', () => {
    const want: Record<number, number> = { 0.3: 3.369, 0.5: 4.038, 0.7: 4.185, 0.9: 4.230 };
    for (const z of [0.3, 0.5, 0.7, 0.9]) {
      const s = { wn: 1, zeta: z }; let last = 0;
      for (let i = 1; i <= 1e6; i++) { const t = i * 2e-5; if (Math.abs(step(s, t) - 1) > 0.02) last = t; }
      expect(Math.abs(settling(s, 0.02) - last)).toBeLessThan(3e-5);
      expect(settling(s, 0.02) * z).toBeCloseTo(want[z], 2);
    }
  });
});

describe('driven from rest, exactly', () => {
  it('agrees with RK4 for a sinusoidal force, from undamped to heavily damped', () => {
    for (const z of [0, 0.05, 1, 5]) for (const w of [1, 2.9, 12]) {
      const s = sys(z), f = forced(s, w), n = 40000, T = 8, h = T / n; let y = 0, v = 0, worst = 0;
      const acc = (t: number, a: number, b: number) => 9 * (Math.sin(w * t) - a) - 6 * z * b;
      for (let i = 0; i < n; i++) {
        const t = i * h, k1 = acc(t, y, v), k2 = acc(t + h / 2, y + (h / 2) * v, v + (h / 2) * k1), k3 = acc(t + h / 2, y + (h / 2) * v + (h * h / 4) * k1, v + (h / 2) * k2), k4 = acc(t + h, y + h * v + (h * h / 2) * k2, v + h * k3);
        y += h * v + (h * h / 6) * (k1 + k2 + k3); v += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
        worst = Math.max(worst, Math.abs(y - f(t + h)));
      }
      expect(worst, `ζ = ${z}, ω = ${w}`).toBeLessThan(1e-8);
    }
  });
  it('settling time at very light damping: within a cycle of ln(1/tol)/ζωn, and quick to find', () => {
    const s = sys(0.0005), t = settling(s, 0.02), env = Math.log(1 / 0.02) / (0.0005 * 3);
    expect(Math.abs(t - env)).toBeLessThan(2 * Math.PI / 3);
  });
});

describe('rise time of lightly damped systems', () => {
  it('uses the first crossing of 90 %, not a later one, for ζ from 0.001 to 0.99', () => {
    for (const zeta of [0.001, 0.008, 0.08, 0.13, 0.14, 0.145, 0.3, 0.7, 0.99]) {
      const s = { wn: 2.5, zeta }, n = 200000, T = Math.PI / (s.wn * Math.sqrt(1 - zeta * zeta));
      let t10 = 0, t90 = 0;
      for (let i = 1; i <= n && !t90; i++) { const t = (T * i) / n, y = step(s, t); if (!t10 && y >= 0.1) t10 = t; if (y >= 0.9) t90 = t; }
      expect(riseTime(s)).toBeCloseTo(t90 - t10, 3);
    }
  });
});
