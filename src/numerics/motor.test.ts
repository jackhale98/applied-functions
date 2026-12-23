import { describe, expect, it } from 'vitest';
import { type Motor, motorResponse, simulateMotor, speedSystem, stallCurrent, stallTorque, steady, tauElectrical, tauMechanical } from './motor';
import { firstOrderStep, metrics, riseTime, step, zetaForOvershoot } from './oscillator';

const M: Motor = { R: 1, L: 0.5e-3, K: 0.02, J: 2e-6, b: 1e-6 };

describe('DC motor', () => {
  it('speed from voltage equals the second-order step response (independent RK4 of the 2-state model)', () => {
    const { sys, gain } = speedSystem(M), V = 12, T = 0.05, n = 50000;
    const r = simulateMotor(M, () => V, () => 0, T, n);
    for (let i = 0; i <= n; i += 2500) expect(Math.abs(r.speed[i] - gain * V * step(sys, r.t[i] || 1e-300))).toBeLessThan(1e-6 * gain * V);
  });
  it('reaches the steady state, with and without load', () => {
    for (const TL of [0, 0.002]) {
      const ss = steady(M, 12, TL), r = simulateMotor(M, () => 12, () => TL, 0.2, 40000);
      expect(r.speed[40000] / ss.speed).toBeCloseTo(1, 6);
      expect(r.current[40000] / ss.current).toBeCloseTo(1, 6);
    }
  });
  it('energy balance: electrical input = copper loss + friction + load work + stored energy', () => {
    const V = 12, TL = 0.001, n = 200000, T = 0.1, r = simulateMotor(M, () => V, () => TL, T, n), h = T / n;
    let Ein = 0, Ecu = 0, Ef = 0, Ew = 0;
    for (let k = 0; k < n; k++) {
      const i = (r.current[k] + r.current[k + 1]) / 2, w = (r.speed[k] + r.speed[k + 1]) / 2;
      Ein += V * i * h; Ecu += M.R * i * i * h; Ef += M.b * w * w * h; Ew += TL * w * h;
    }
    const stored = 0.5 * M.L * r.current[n] ** 2 + 0.5 * M.J * r.speed[n] ** 2;
    expect((Ecu + Ef + Ew + stored) / Ein).toBeCloseTo(1, 4);
  });
  it('stall values and time constants', () => {
    expect(stallCurrent(M, 12)).toBe(12);
    expect(stallTorque(M, 12)).toBeCloseTo(0.24, 12);
    expect(tauElectrical(M)).toBeCloseTo(0.5e-3, 15);
    expect(tauMechanical(M)).toBeCloseTo((1 * 2e-6) / (4e-4 + 1e-6), 15);
  });
  it('inrush: current overshoots its final value when τe ≪ τm', () => {
    const r = simulateMotor(M, () => 12, () => 0, 0.05, 20000);
    expect(Math.max(...r.current)).toBeGreaterThan(5 * steady(M, 12).current);
  });
});

describe('step-response specifications', () => {
  it('first-order rise time is τ ln 9', () => {
    const tau = 0.3; let a = 0, b = 0;
    for (let i = 1; i < 2e6; i++) { const t = (i / 2e6) * 3; const y = firstOrderStep(tau, t); if (!a && y >= 0.1) a = t; if (!b && y >= 0.9) { b = t; break; } }
    expect((b - a) / (tau * Math.log(9))).toBeCloseTo(1, 4);
  });
  it('riseTime matches a direct scan', () => {
    for (const z of [0.3, 0.7, 1.5]) {
      const s = { wn: 2, zeta: z }; let a = 0, b = 0;
      for (let i = 1; i < 2e6; i++) { const t = (i / 2e6) * 20; const y = step(s, t); if (!a && y >= 0.1) a = t; if (!b && y >= 0.9) { b = t; break; } }
      expect(riseTime(s) / (b - a)).toBeCloseTo(1, 4);
    }
  });
  it('zetaForOvershoot inverts the overshoot formula', () => {
    for (const os of [0.01, 0.05, 0.2, 0.5]) expect(metrics({ wn: 1, zeta: zetaForOvershoot(os) }).overshoot).toBeCloseTo(os, 12);
  });
});

describe('start-up current (audit)', () => {
  it('default motor at 12 V: the current peaks at about 10.0 A after 1.33 ms, short of V/R = 12 A because back-EMF builds first', () => {
    const r = simulateMotor(M, () => 12, () => 0, 0.02, 200000);
    let mx = 0, at = 0; r.current.forEach((c, i) => { if (c > mx) { mx = c; at = r.t[i]; } });
    expect(mx).toBeCloseTo(10.02, 2); expect(at * 1000).toBeCloseTo(1.33, 2);
    expect(mx).toBeLessThan(stallCurrent(M, 12));
  });
});

describe('exact response', () => {
  it('agrees with a finely stepped RK4 run through start-up and load-on, also for motors too stiff for coarse steps', () => {
    for (const m of [M, { ...M, R: 20 }, { ...M, J: 5e-4 }]) {
      const T = 0.01, tl = 0.004, n = 100000, TL = 0.002, r = simulateMotor(m, () => 12, (t) => (t >= tl ? TL : 0), T, n), f = motorResponse(m, 12, TL, tl);
      const top = Math.max(...r.speed), ipk = Math.max(...r.current);
      for (let i = 1000; i <= n; i += 7000) { const e = f(r.t[i]); expect(Math.abs(e.speed - r.speed[i]) / top).toBeLessThan(2e-5); expect(Math.abs(e.current - r.current[i]) / ipk).toBeLessThan(2e-5); }
    }
  });
  it('settles on the steady state, with and without load', () => {
    const f = motorResponse(M, 12, 0.002, 1), a = f(0.999), b = f(3), s0 = steady(M, 12), s1 = steady(M, 12, 0.002);
    expect(a.speed / s0.speed).toBeCloseTo(1, 9); expect(b.speed / s1.speed).toBeCloseTo(1, 9); expect(b.current / s1.current).toBeCloseTo(1, 9);
  });
});
