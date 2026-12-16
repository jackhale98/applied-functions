/* ==========================================================================
   Frequency response and Bode plots.

   1. A position servo (motor + amplifier) under proportional control, the
      textbook loop transfer function
          L(s) = K / ( s (τ_m s + 1)(τ_e s + 1) ),
      τ_m mechanical and τ_e electrical (or amplifier) time constants.
      Phase  −90° − atan(ωτ_m) − atan(ωτ_e) reaches −180° at
          ω_pc = 1/√(τ_m τ_e),  where  |L| = K τ_m τ_e/(τ_m + τ_e),
      so the gain margin is (τ_m + τ_e)/(K τ_m τ_e). The gain crossover
      |L(jω_gc)| = 1 is found by bisection, and the phase margin is
      180° + ∠L(jω_gc). The closed loop T = L/(1 + L) is
          τ_m τ_e y‴ + (τ_m + τ_e) y″ + y′ + K y = K r.
   2. A second-order resonance (a sensor, a mount, a structure)
          G(s) = ω_n² / (s² + 2ζω_n s + ω_n²),
      whose peak, for ζ < 1/√2, is  M_r = 1/(2ζ√(1 − ζ²))  at
      ω_r = ω_n √(1 − 2ζ²).
   ========================================================================== */

export interface Servo { K: number; tm: number; te: number }

/** |L(jω)| and ∠L(jω) (degrees, continuous) for the servo loop. */
export function servoL(sv: Servo, w: number): { mag: number; phase: number } {
  const mag = sv.K / (w * Math.hypot(1, w * sv.tm) * Math.hypot(1, w * sv.te));
  return { mag, phase: -90 - (180 / Math.PI) * (Math.atan(w * sv.tm) + Math.atan(w * sv.te)) };
}

export interface Margins { wgc: number; pm: number; wpc: number; gm: number; gmDb: number }
export function servoMargins(sv: Servo): Margins {
  const wpc = 1 / Math.sqrt(sv.tm * sv.te), gm = (sv.tm + sv.te) / (sv.K * sv.tm * sv.te);
  // |L| falls monotonically with ω: bisection on log ω for |L| = 1
  let lo = 1e-9, hi = 1e9;
  for (let i = 0; i < 200; i++) { const m = Math.sqrt(lo * hi); if (servoL(sv, m).mag > 1) lo = m; else hi = m; }
  const wgc = Math.sqrt(lo * hi);
  return { wgc, pm: 180 + servoL(sv, wgc).phase, wpc, gm, gmDb: 20 * Math.log10(gm) };
}

/** Straight-line (asymptotic) magnitude in dB: −20 dB/dec from the integrator, a further −20 dB/dec after each corner 1/τ. */
export function servoAsymptoteDb(sv: Servo, w: number): number {
  let db = 20 * Math.log10(sv.K / w);
  for (const t of [sv.tm, sv.te]) if (w > 1 / t) db -= 20 * Math.log10(w * t);
  return db;
}

/** Closed-loop unit-step response of the servo (RK4). */
export function servoStep(sv: Servo, tEnd: number, n = 4000): { t: number[]; y: number[] } {
  const a3 = sv.tm * sv.te, a2 = sv.tm + sv.te, h = tEnd / n;
  // state [y, y', y'']
  const f = (s: number[]) => [s[1], s[2], (sv.K * (1 - s[0]) - s[1] - a2 * s[2]) / a3];
  let s = [0, 0, 0];
  const t = [0], y = [0];
  for (let k = 0; k < n; k++) {
    const k1 = f(s), k2 = f(s.map((v, i) => v + (h / 2) * k1[i])), k3 = f(s.map((v, i) => v + (h / 2) * k2[i])), k4 = f(s.map((v, i) => v + h * k3[i]));
    s = s.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    t.push((k + 1) * h); y.push(s[0]);
  }
  return { t, y };
}
/** Is the closed loop stable? Routh–Hurwitz for a3 s³ + a2 s² + s + K: a2·1 > a3·K. */
export const servoStable = (sv: Servo) => sv.tm + sv.te > sv.K * sv.tm * sv.te;

/** Second-order resonance: |G(jω)|, phase (deg) and the peak. */
export function resonance(wn: number, zeta: number, w: number): { mag: number; phase: number } {
  const u = w / wn;
  return { mag: 1 / Math.hypot(1 - u * u, 2 * zeta * u), phase: -(180 / Math.PI) * Math.atan2(2 * zeta * u, 1 - u * u) };
}
export function resonancePeak(wn: number, zeta: number): { Mr: number; wr: number } | null {
  if (zeta >= Math.SQRT1_2) return null;
  return { Mr: 1 / (2 * zeta * Math.sqrt(1 - zeta * zeta)), wr: wn * Math.sqrt(1 - 2 * zeta * zeta) };
}
