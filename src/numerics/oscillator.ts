/* ==========================================================================
   Second-order linear systems in standard form

       y'' + 2 ζ ωn y' + ωn² y = ωn² u(t)

   Mass–spring–damper  m x'' + c x' + k x = F:   ωn = √(k/m),   ζ = c / (2√(km)),   u = F/k
   Series RLC (v_C)    L C v'' + R C v' + v = V:  ωn = 1/√(LC),  ζ = (R/2)√(C/L),  u = V

   Closed forms are standard; every one is checked against an independent
   RK4 integration in oscillator.test.ts.
   ========================================================================== */
export interface Sys { wn: number; zeta: number }
export interface Complex { re: number; im: number }

export const fromMechanical = (m: number, c: number, k: number): Sys => ({ wn: Math.sqrt(k / m), zeta: c / (2 * Math.sqrt(k * m)) });
export const fromRLC = (R: number, L: number, C: number): Sys => ({ wn: 1 / Math.sqrt(L * C), zeta: (R / 2) * Math.sqrt(C / L) });

export type Regime = 'undamped' | 'underdamped' | 'critically damped' | 'overdamped';
export function regime(z: number): Regime {
  if (z === 0) return 'undamped';
  if (Math.abs(z - 1) < 1e-9) return 'critically damped';
  return z < 1 ? 'underdamped' : 'overdamped';
}

/** Roots of s² + 2ζωn s + ωn² = 0. */
export function poles({ wn, zeta }: Sys): [Complex, Complex] {
  const d = zeta * zeta - 1;
  if (d < 0) { const wd = wn * Math.sqrt(-d); return [{ re: -zeta * wn, im: wd }, { re: -zeta * wn, im: -wd }]; }
  const r = wn * Math.sqrt(d);
  return [{ re: -zeta * wn + r, im: 0 }, { re: -zeta * wn - r, im: 0 }];
}

/** Unforced response from y(0) = y0, y'(0) = v0. */
export function free({ wn, zeta }: Sys, y0: number, v0: number, t: number): number {
  const a = zeta * wn;
  if (zeta < 1 - 1e-9) {
    const wd = wn * Math.sqrt(1 - zeta * zeta);
    return Math.exp(-a * t) * (y0 * Math.cos(wd * t) + ((v0 + a * y0) / wd) * Math.sin(wd * t));
  }
  if (zeta > 1 + 1e-9) {
    const r = wn * Math.sqrt(zeta * zeta - 1), s1 = -a + r, s2 = -a - r;
    const c1 = (v0 - s2 * y0) / (s1 - s2), c2 = y0 - c1;
    return c1 * Math.exp(s1 * t) + c2 * Math.exp(s2 * t);
  }
  return Math.exp(-wn * t) * (y0 + (v0 + wn * y0) * t);
}

/** Unit-step response from rest (final value 1). */
export const step = (s: Sys, t: number) => (t <= 0 ? 0 : 1 - free(s, 1, 0, t));
/** Unit-impulse response from rest. */
export const impulse = (s: Sys, t: number) => (t < 0 ? 0 : free(s, 0, s.wn * s.wn, t));

/** H(iω) = ωn² / (ωn² − ω² + 2iζωnω). */
export function freq({ wn, zeta }: Sys, w: number): { mag: number; phase: number } {
  const re = wn * wn - w * w, im = 2 * zeta * wn * w;
  return { mag: (wn * wn) / Math.hypot(re, im), phase: -Math.atan2(im, re) };
}

/** Response from rest to u = sin ωt: the steady sinusoid plus the free motion that cancels it at t = 0. */
export function forced(s: Sys, w: number): (t: number) => number {
  const { mag, phase } = freq(s, w);
  if (!(mag < 1e8)) return (t) => 0.5 * (Math.sin(s.wn * t) - s.wn * t * Math.cos(s.wn * t)); // undamped, driven at ωn: grows without limit
  const y0 = -mag * Math.sin(phase), v0 = -mag * w * Math.cos(phase);
  return (t) => mag * Math.sin(w * t + phase) + free(s, y0, v0, t);
}

export interface Metrics {
  regime: Regime;
  fn: number; // Hz
  fd: number; // damped natural frequency, Hz (0 if not oscillatory)
  Q: number;
  overshoot: number; // fraction, step response
  peakTime: number;
  logDecrement: number;
  resonance: { w: number; mag: number } | null; // magnitude peak (ζ < 1/√2)
  settling2: number; // s, step response stays within ±2 %
}
export function metrics(s: Sys): Metrics {
  const { wn, zeta } = s, under = zeta < 1;
  const wd = under ? wn * Math.sqrt(1 - zeta * zeta) : 0;
  return {
    regime: regime(zeta),
    fn: wn / (2 * Math.PI),
    fd: wd / (2 * Math.PI),
    Q: zeta > 0 ? 1 / (2 * zeta) : Infinity,
    overshoot: under ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : 0,
    peakTime: under ? Math.PI / wd : Infinity,
    logDecrement: under ? (2 * Math.PI * zeta) / Math.sqrt(1 - zeta * zeta) : Infinity,
    resonance: zeta < Math.SQRT1_2 ? { w: wn * Math.sqrt(1 - 2 * zeta * zeta), mag: zeta > 0 ? 1 / (2 * zeta * Math.sqrt(1 - zeta * zeta)) : Infinity } : null,
    settling2: settling(s, 0.02),
  };
}

/** Last time the step response is outside ±tol of 1 (scan, then bisection). */
export function settling(s: Sys, tol: number): number {
  if (s.zeta <= 0) return Infinity;
  const slow = Math.min(...poles(s).map((p) => Math.abs(p.re))) || s.zeta * s.wn;
  // light damping: thousands of cycles, but the last crossing is within a cycle of where the envelope reaches tol
  const tEnv = s.zeta < 0.1 ? Math.log(1 / (tol * Math.sqrt(1 - s.zeta ** 2))) / (s.zeta * s.wn) : 0;
  const t0 = Math.max(0, tEnv - (4 * Math.PI) / s.wn), tEnd = s.zeta < 0.1 ? tEnv - t0 : 12 / slow, n = 20000;
  let last = t0;
  for (let i = 1; i <= n; i++) { const t = t0 + (tEnd * i) / n; if (Math.abs(step(s, t) - 1) > tol) last = t; }
  let lo = last, hi = last + tEnd / n;
  for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (Math.abs(step(s, m) - 1) > tol) lo = m; else hi = m; }
  return hi;
}

/** RK4 integration of y'' + 2ζωn y' + ωn² y = ωn² u(t). Independent of the closed forms. */
export function simulate(s: Sys, u: (t: number) => number, y0: number, v0: number, tEnd: number, n: number): { t: Float64Array; y: Float64Array; v: Float64Array } {
  const { wn, zeta } = s, h = tEnd / n;
  const T = new Float64Array(n + 1), Y = new Float64Array(n + 1), V = new Float64Array(n + 1);
  const f = (t: number, y: number, v: number) => wn * wn * (u(t) - y) - 2 * zeta * wn * v;
  let y = y0, v = v0;
  Y[0] = y; V[0] = v;
  for (let i = 0; i < n; i++) {
    const t = i * h;
    const k1y = v, k1v = f(t, y, v);
    const k2y = v + (h / 2) * k1v, k2v = f(t + h / 2, y + (h / 2) * k1y, v + (h / 2) * k1v);
    const k3y = v + (h / 2) * k2v, k3v = f(t + h / 2, y + (h / 2) * k2y, v + (h / 2) * k2v);
    const k4y = v + h * k3v, k4v = f(t + h, y + h * k3y, v + h * k3v);
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    T[i + 1] = t + h; Y[i + 1] = y; V[i + 1] = v;
  }
  return { t: T, y: Y, v: V };
}

/** 10–90 % rise time of the unit-step response (numerical scan + bisection). */
export function riseTime(s: Sys): number {
  const cross = (level: number) => {
    const slow = Math.min(...poles(s).map((p) => Math.abs(p.re)).filter((x) => x > 0), s.wn);
    let hi = 1 / slow;
    if (s.zeta < 1) hi = Math.min(hi, Math.PI / (s.wn * Math.sqrt(1 - s.zeta * s.zeta))); // the first peak, above 1: the response climbs steadily up to it
    while (step(s, hi) < level) hi *= 1.5;
    let lo = 0;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (step(s, m) < level) lo = m; else hi = m; }
    return hi; // first crossing for monotone rise; for underdamped the first crossing is before the first peak
  };
  return cross(0.9) - cross(0.1);
}
/** Smallest damping ratio whose step overshoot does not exceed os (0 < os < 1). */
export const zetaForOvershoot = (os: number) => { const l = -Math.log(os); return l / Math.sqrt(Math.PI * Math.PI + l * l); };
/** First-order system 1/(τs + 1): step response and 10–90 % rise time τ ln 9. */
export const firstOrderStep = (tau: number, t: number) => (t <= 0 ? 0 : 1 - Math.exp(-t / tau));
