---
id: small-sample-confidence
title: "Confidence from a small sample: three coupons, or 59 parts and no failures"
short: Small-sample confidence
glyph: t-interval
type: application
status: checked
domains: [reliability]
group: Test planning and spares
summary: "Three coupons give 521 MPa with a scatter of 9. How well is the mean known? Not to ±10 but to ±22. And if 59 parts pass and none fail, what has been shown? That fewer than 5 % are bad, with 95 % confidence, and no more. Both answers come from the incomplete beta function."
keywords: [confidence interval, small sample, Student t test, t distribution, t factor, tensile coupons, sample size, 95/95, 90/90, zero failure sampling, success run, rule of three, Clopper–Pearson, exact binomial interval, proportion defective, attribute sampling, validation testing, bogey test, degrees of freedom]
facets: { equation: [algebraic] }
relations:
  - { type: uses, target: incomplete-beta, note: "Student's t and the binomial limits are both Iₓ(a, b)" }
  - { type: analogous-to, target: reliability-demonstration, note: "the same reasoning when the test runs for hours rather than counting parts" }
references:
  - { label: DLMF 8.17.5, url: "https://dlmf.nist.gov/8.17", kind: dlmf }
  - { label: "NIST/SEMATECH e-Handbook, 1.3.5.2: Confidence limits for the mean", url: "https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm", kind: other }
  - { label: "NIST/SEMATECH e-Handbook, 7.2.4.1: Confidence intervals for a proportion (exact limits for few failures)", url: "https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm", kind: other }
verification: "Checked in src/numerics/incbeta.test.ts: t factors to 10⁻¹³ against 50-digit mpmath and against printed tables; exact binomial limits likewise; NIST's worked example (4 failures in 20, 90 %: 0.071 to 0.401; its closing line prints 0.400, its own calculation 0.401029); the 81 % figure for three readings both by formula and by simulation; and every number quoted below."
---

::widget{name="confidence"}

## Measured values {#mean}

<p class="takeaway">With only a few readings you do not know the scatter well either. Student's t factor pays for that, and for three readings the price is high.</p>

The mean of $n$ readings with standard deviation $s$ is known to within

$$\bar{x} \pm t\,\frac{s}{\sqrt{n}},$$

where $t$ depends on the confidence and on $\nu = n - 1$ degrees of freedom. It solves $I_{\nu/(\nu+t^2)}(\tfrac12\nu,\tfrac12) = 1 - C$, an [[incomplete-beta|incomplete beta function]].

The familiar 1.96 is only right for a large sample. For small ones it is much too low:

| Readings n | t for 95 % | Interval, in units of s | Real confidence of ±1.96 s/√n |
|---|---|---|---|
| 3 | 4.303 | ±2.48 s | 81.1 % |
| 5 | 2.776 | ±1.24 s | 87.8 % |
| 10 | 2.262 | ±0.72 s | 91.8 % |
| 30 | 2.045 | ±0.37 s | 94.0 % |

**Example.** Three tensile coupons average 521 MPa with $s = 9$ MPa. The 95 % interval for the mean is 499 to 543 MPa. Using 1.96 would have claimed 511 to 531. Going from three coupons to five halves the interval.

This is the interval for the *average* of the material. A single new part can fall well outside it. For a strength that 90 % or 99 % of parts will exceed (B-basis and A-basis allowables), you need a *tolerance* limit, which is much lower.

## Pass or fail {#proportion}

<p class="takeaway">No failures in n parts does not mean a failure rate of zero. It means that a rate above some limit would probably have shown itself.</p>

If the true failure rate were $p$, the chance of $k$ or fewer failures in $n$ parts is a binomial sum. The upper limit is the rate at which that chance has fallen to $1 - C$. By [DLMF 8.17.5](dlmf:8.17.5) it solves $I_{p}(k+1, n-k) = C$. With no failures it is simply

$$p_{\text{up}} = 1 - (1-C)^{1/n}.$$

| To show, with no failures | Parts needed | If one failure is allowed |
|---|---|---|
| under 10 % bad, 90 % confidence ("90/90") | 22 | 38 |
| under 5 % bad, 95 % confidence ("95/95") | 59 | 93 |
| under 1 % bad, 95 % confidence | 299 | 473 |

- **Rule of three:** at 95 % confidence, with no failures, the limit is close to $3/n$.
- **Choose the number before testing.** Testing 59, seeing one failure and then carrying on to 93 does not give 95 % confidence. A plan with two chances to pass needs its own calculation.
- **With failures:** 2 in 100 gives a best estimate of 2 % and a two-sided 95 % interval from 0.24 % to 7.0 %. It is not symmetric, and a formula of the form ±1.96√(p(1−p)/n) would give a negative lower limit.
- **Exact limits are cautious.** Because failures come in whole numbers, the true confidence is at least what you asked for, and usually more.

## Assumptions and range {#range}

- **A random sample of the population you want to speak about.** Three coupons from one bar say nothing about the next heat of steel. In practice this fails far more often than the arithmetic.
- **Roughly normal scatter** for the t interval. It is forgiving for the mean, less so for one-sided limits with skewed data.
- **Independent parts** for the pass/fail limits.
- **Constant conditions:** parts that pass one cycle may fail at a thousand. For life, see [[reliability-demonstration|reliability tests]] and [[weibull-life|Weibull analysis]].

## Related {#related}

<ul class="keyline">
<li><b>[[incomplete-beta|Incomplete beta function]]</b>the function behind both tables</li>
<li><b>[[reliability-demonstration|Reliability tests and spares]]</b>when you count hours rather than parts</li>
<li><b>[[weibull-life|Weibull life data]]</b>fitting a life distribution to failures</li>
</ul>
