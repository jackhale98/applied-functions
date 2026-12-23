/* ==========================================================================
   Reliability demonstration tests and spares, through the chi-squared and
   Poisson distributions (both incomplete gamma functions, DLMF 8.2.4, 8.4.10).

   Constant failure rate (exponential life, β = 1), failed units repaired or
   replaced, test stopped at a fixed total time T (time-terminated):
     the number of failures N is Poisson with mean T/θ, θ = true MTBF;
     pass if N ≤ c. The lower 100C % bound on θ after r failures is
       θ_L = 2T / χ²_{1−C; 2r+2}             (NIST/SEMATECH e-Handbook 8.3.1.1)
     so the total test time that demonstrates θ_req with at most c failures is
       T = θ_req · ½ χ²_{1−C; 2c+2}.
   The chi-squared quantile with an even number of degrees of freedom is the
   Poisson tail in disguise: Pr(N ≤ c | mean m) = Q(c + 1, m), and
   ½ χ²_{1−C; 2c+2} is exactly the m at which that probability is 1 − C.

   Weibull life with a known shape β: t^β is exponential, so the same bound
   holds for η^β with T = Σ tᵢ^β (Weibayes). n units each run t hours:
       η_L = (2 n t^β / χ²_{1−C; 2r+2})^{1/β}
   and to show reliability R at mission time t_m, i.e. η ≥ t_m/(ln(1/R))^{1/β},
       t = t_m · [½ χ²_{1−C; 2c+2} / (n ln(1/R))]^{1/β}.
   For β = 1 this is the exponential plan with θ_req = t_m / ln(1/R).
   With failures allowed and β ≠ 1 the count is Poisson only if a failed unit
   is restored to its condition just before failure (minimal repair); with
   no failures allowed (c = 0) the plan is exact either way.
   ========================================================================== */
import { chi2inv, gammaQ, gammaInv } from './incgamma';

/** ½ χ²_{1−C; 2c+2}: the Poisson mean at which Pr(N ≤ c) = 1 − C. NIST's "test length factor". */
export const testFactor = (C: number, c: number) => gammaInv(c + 1, 1 - C, false);

/** Lower 100C % confidence bound on the MTBF after r failures in total time T (time-terminated). */
export const mtbfLower = (T: number, r: number, C: number) => (2 * T) / chi2inv(2 * r + 2, 1 - C);

/** Pr(pass) = Pr(N ≤ c) when the expected number of failures is m. */
export const passProb = (c: number, m: number) => gammaQ(c + 1, m);

export interface Plan {
  /** test time per unit (h) */ t: number;
  /** total unit-hours (n t) */ total: number;
  /** characteristic life that must be shown (h); for β = 1 this is the MTBF */ etaReq: number;
  factor: number;
}

/** Test time per unit that demonstrates reliability R at mission time tm with confidence C, n units, at most c failures. */
export function plan(R: number, tm: number, beta: number, C: number, n: number, c: number): Plan {
  const factor = testFactor(C, c), etaReq = tm / Math.pow(Math.log(1 / R), 1 / beta);
  const t = etaReq * Math.pow(factor / n, 1 / beta);
  return { t, total: n * t, etaReq, factor };
}

/** Probability that the plan passes when the true characteristic life is η: N ~ Poisson(n (t/η)^β). */
export const planPass = (p: Plan, n: number, beta: number, c: number, eta: number) => passProb(c, n * Math.pow(p.t / eta, beta));

/** Smallest number of spares s with Pr(demand ≤ s) ≥ target, demand ~ Poisson(m), by bisection (Q(s + 1, m) rises with s).
 *  Also returns the probabilities for 0 … s + 3, unless s is above 1000. */
export function spares(m: number, target: number): { s: number; probs: number[] } {
  const ok = (k: number) => gammaQ(k + 1, m) >= target;
  let lo = -1, hi = Math.ceil(m + 10 * Math.sqrt(m) + 10);
  while (!ok(hi)) hi *= 2;
  while (hi - lo > 1) { const k = Math.floor((lo + hi) / 2); if (ok(k)) hi = k; else lo = k; }
  return { s: hi, probs: hi > 1000 ? [] : Array.from({ length: hi + 4 }, (_, k) => gammaQ(k + 1, m)) };
}

/**
 * One simulated test: failure times of each of n positions over [0, t], with minimal repair: a failed unit is
 * restored to the condition it had just before failing, so failures form a Poisson process with cumulative
 * hazard (t/η)^β. That is the model the plan assumes. (For β = 1 it is the same as replacing with a new unit;
 * for β > 1 replacing with new units gives fewer failures than this, so the plan's confidence would be overstated.)
 */
export function simulateTest(n: number, t: number, beta: number, eta: number, rnd: () => number): number[][] {
  const out: number[][] = [];
  const Ht = Math.pow(t / eta, beta);
  for (let i = 0; i < n; i++) {
    const f: number[] = [];
    let H = 0;
    for (let k = 0; k < 1000; k++) {
      H += -Math.log(1 - rnd());
      if (H > Ht) break;
      f.push(eta * Math.pow(H, 1 / beta));
    }
    out.push(f);
  }
  return out;
}

/** Small seeded generator (mulberry32) so a simulated run can be repeated. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
