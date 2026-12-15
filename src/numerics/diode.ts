/* ==========================================================================
   A diode in series with a resistor: I = I_s (e^{(V − I R)/(n V_T)} − 1)
   (the Shockley equation with the resistor's drop taken off). I appears on
   both sides; Lambert W solves it exactly:
     I = (n V_T / R) ω(z) − I_s,   z = ln(I_s R/(n V_T)) + (V + I_s R)/(n V_T),
   with Wright's ω(z) = W₀(eᶻ) (DLMF 4.13.1_2), so that the huge eᶻ at
   forward bias is never formed.
   ========================================================================== */
import { wrightOmega } from './lambertw';

export interface DiodeCircuit { V: number; R: number; Is: number; n: number; VT: number }

/** Current through the loop (A). R = 0 falls back to the bare Shockley equation. */
export function diodeCurrent(c: DiodeCircuit): number {
  const nVT = c.n * c.VT;
  if (c.R === 0) return c.Is * Math.expm1(c.V / nVT);
  const z = Math.log((c.Is * c.R) / nVT) + (c.V + c.Is * c.R) / nVT;
  return (nVT / c.R) * wrightOmega(z) - c.Is;
}

/** Newton's method on g(I) = I − I_s(e^{(V − IR)/nV_T} − 1), started from the constant-drop estimate: the independent check. */
export function diodeCurrentNewton(c: DiodeCircuit): { I: number; steps: number } {
  const nVT = c.n * c.VT;
  // work with the diode voltage u = V − I R, which keeps the exponential bounded: solve h(u) = (V − u)/R − I_s(e^{u/nVT} − 1) = 0
  let u = Math.min(c.V, nVT * Math.log1p(Math.max(c.V, 0) / (c.R * c.Is) + 1));
  let steps = 0;
  for (; steps < 200; steps++) {
    const e = Math.exp(u / nVT), h = (c.V - u) / c.R - c.Is * (e - 1), dh = -1 / c.R - (c.Is * e) / nVT;
    let du = h / dh;
    if (u - du > c.V + 1 || !Number.isFinite(du)) du = (u - c.V) / 2; // never overshoot past the supply
    u -= du;
    if (Math.abs(du) <= 1e-15 * Math.max(1e-3, Math.abs(u))) { steps++; break; }
  }
  return { I: (c.V - u) / c.R, steps };
}

/** The textbook constant-drop model: the diode is a fixed V_on (0.7 V) when conducting. */
export const constantDrop = (c: DiodeCircuit, Von = 0.7) => (c.V > Von ? (c.V - Von) / c.R : 0);
