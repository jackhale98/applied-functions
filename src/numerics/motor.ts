/* ==========================================================================
   Brushed DC motor (permanent magnet), linear model

     L di/dt = V − R i − K ω            armature circuit
     J dω/dt = K i − b ω − T_load        rotor

   Speed from voltage is second order:
     ω/V = K / (L J s² + (R J + L b) s + (R b + K²))
   so ωn² = (R b + K²)/(L J), 2ζωn = (R J + L b)/(L J), DC gain K/(R b + K²).
   ========================================================================== */
import { impulse, step, type Sys } from './oscillator';

export interface Motor { R: number; L: number; K: number; J: number; b: number }

export function speedSystem(m: Motor): { sys: Sys; gain: number } {
  const a2 = m.L * m.J, a1 = m.R * m.J + m.L * m.b, a0 = m.R * m.b + m.K * m.K;
  const wn = Math.sqrt(a0 / a2);
  return { sys: { wn, zeta: a1 / (2 * wn * a2) }, gain: m.K / a0 };
}

export interface SteadyState { speed: number; current: number }
/** Steady state for constant V and load torque. */
export function steady(m: Motor, V: number, T = 0): SteadyState {
  const a0 = m.R * m.b + m.K * m.K;
  return { speed: (m.K * V - m.R * T) / a0, current: (m.b * V + m.K * T) / a0 };
}

export const stallTorque = (m: Motor, V: number) => (m.K * V) / m.R;
export const stallCurrent = (m: Motor, V: number) => V / m.R;
export const tauElectrical = (m: Motor) => m.L / m.R;
export const tauMechanical = (m: Motor) => (m.R * m.J) / (m.K * m.K + m.R * m.b);

/**
 * Exact speed and current for a constant voltage V from rest, with a constant load torque T applied from t = tLoad on.
 * Superposing the two inputs on the transfer functions (D = LJs² + (RJ + Lb)s + a0, a0 = Rb + K²):
 *   ω = V·K/D − T·(Ls + R)/D,   i = V·(Js + b)/D + T·K/D,
 * where 1/D has the step response step(t)/a0 and s/D its derivative, impulse(t)/a0. Nothing is stepped, so stiff
 * motors (electrical time constant ≪ mechanical) are as accurate as any other.
 */
export function motorResponse(m: Motor, V: number, T = 0, tLoad = 0): (t: number) => SteadyState {
  const { sys } = speedSystem(m), a0 = m.R * m.b + m.K * m.K;
  return (t) => {
    const s = step(sys, t), d = impulse(sys, t), t2 = t - tLoad, on = T !== 0 && t2 > 0, s2 = on ? step(sys, t2) : 0, d2 = on ? impulse(sys, t2) : 0;
    return { speed: (V * m.K * s - T * (m.R * s2 + m.L * d2)) / a0, current: (V * (m.b * s + m.J * d) + T * m.K * s2) / a0 };
  };
}

/** RK4 simulation of current and speed from rest. V(t) and T(t) are inputs. */
export function simulateMotor(m: Motor, V: (t: number) => number, T: (t: number) => number, tEnd: number, n: number) {
  const h = tEnd / n, t = new Float64Array(n + 1), I = new Float64Array(n + 1), W = new Float64Array(n + 1), th = new Float64Array(n + 1);
  const f = (tt: number, i: number, w: number): [number, number] => [(V(tt) - m.R * i - m.K * w) / m.L, (m.K * i - m.b * w - T(tt)) / m.J];
  let i = 0, w = 0, a = 0;
  for (let k = 0; k < n; k++) {
    const tt = k * h;
    const [a1, b1] = f(tt, i, w);
    const [a2, b2] = f(tt + h / 2, i + (h / 2) * a1, w + (h / 2) * b1);
    const [a3, b3] = f(tt + h / 2, i + (h / 2) * a2, w + (h / 2) * b2);
    const [a4, b4] = f(tt + h, i + h * a3, w + h * b3);
    const wNext = w + (h / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
    a += (h / 2) * (w + wNext); // shaft angle by the trapezoid rule
    i += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    w = wNext;
    t[k + 1] = tt + h; I[k + 1] = i; W[k + 1] = w; th[k + 1] = a;
  }
  return { t, current: I, speed: W, angle: th };
}
