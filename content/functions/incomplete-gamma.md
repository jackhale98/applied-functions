---
id: incomplete-gamma
title: Incomplete gamma functions P(a, x) and Q(a, x)
short: Incomplete gamma functions
glyph: incgamma
type: function
status: checked
summary: "The gamma integral cut off at x: P(a, x) is the part from 0 to x, Q(a, x) the rest, and P + Q = 1. They are the chi-squared and Poisson probabilities behind reliability test plans, spares and confidence bounds, and their tails must be computed directly, never as 1 minus the other."
keywords: [incomplete gamma function, regularized incomplete gamma, P(a,x), Q(a,x), gammainc, chi-squared distribution, chi-square, Poisson distribution, Poisson cumulative, Erlang, gamma distribution, confidence bound, percentage points, inverse, continued fraction]
relations:
  - { type: uses, target: gamma-function, note: "normalised by Γ(a); Γ(a) = γ(a, x) + Γ(a, x)" }
  - { type: related-identity, target: error-function, note: "Q(½, x²) = erfc x (DLMF 8.4.6)" }
  - { type: related-identity, target: exponential-integral, note: "Γ(0, x) = E₁(x) (DLMF 8.4.4)" }
references:
  - { label: DLMF 8.2.4, url: "https://dlmf.nist.gov/8.2", kind: dlmf }
  - { label: DLMF 8.4.10, url: "https://dlmf.nist.gov/8.4", kind: dlmf }
  - { label: DLMF 8.7.1, url: "https://dlmf.nist.gov/8.7", kind: dlmf }
  - { label: DLMF 8.9.2, url: "https://dlmf.nist.gov/8.9", kind: dlmf }
  - { label: "NIST/SEMATECH e-Handbook of Statistical Methods, 8.3.1.1: chi-squared test-length factors", url: "https://itl.nist.gov/div898/handbook/apr/section3/apr311.htm", kind: other }
verification: "P and Q checked against 60-digit mpmath at 250 points: for a < 100, x from 10⁻⁶a to 5a and from 0.001 to 60; for a = 100 and 1000, x from 0.5a to 1.5a (and 0.001 to 60 at a = 100); for a = 10⁴ and 10⁵, x from about 0.9a to 1.1a, where both tails are representable. The tests require the smaller of the two to be within 10⁻¹⁴ + 4.4 × 10⁻¹⁶ |ln value| relative for a ≤ 100 (the bound grows because a value like 10⁻²⁸⁰ is the exponential of a large, rounded logarithm) and within 10⁻¹² above; the worst errors observed are 1.3 × 10⁻¹³ and 2.9 × 10⁻¹³. Also tested: P + Q = 1, Q(1, x) = e⁻ˣ, Q(½, z²) = erfc z, the Poisson sums of DLMF 8.4.10, 45 chi-squared percentage points against mpmath to 10⁻¹³, and the inverse in both tails (src/numerics/incgamma.test.ts)."
---

::widget{name="incgamma-explorer"}

## What they are {#definition}

<p class="takeaway">Γ(a) is the area under tᵃ⁻¹e⁻ᵗ from 0 to infinity. Cut it at x: P(a, x) is the fraction of the area below x and Q(a, x) the fraction above. Each runs between 0 and 1, and they add up to 1.</p>

:::eq dlmf=8.2.4
P(a,x) = \frac{\gamma(a,x)}{\Gamma(a)} = \frac{1}{\Gamma(a)}\int_0^x t^{a-1}e^{-t}\,dt, \qquad Q(a,x) = \frac{\Gamma(a,x)}{\Gamma(a)}
:::

$P + Q = 1$ ([DLMF 8.2.5](dlmf:8.2.5)). Read as probabilities, $P(a, x)$ is the chance that a gamma-distributed quantity with shape $a$ and unit scale is at most $x$. The function changes from 0 to 1 around $x \approx a$, over a width of about $\sqrt a$. A few cases are familiar: $Q(1, x) = e^{-x}$ ([DLMF 8.4.5](dlmf:8.4.5)), $Q(\tfrac12, z^2) = \mathrm{erfc}\,z$ ([DLMF 8.4.6](dlmf:8.4.6)), and $\Gamma(0, x) = E_1(x)$, the [[exponential-integral|exponential integral]] ([DLMF 8.4.4](dlmf:8.4.4)).

## Two distributions in disguise {#distributions}

<p class="takeaway">Chi-squared probabilities are P(ν/2, c/2). Poisson probabilities are Q(n + 1, m). Every confidence bound on a failure rate and every spares calculation is one of these.</p>

- **Chi-squared, ν degrees of freedom:** the chance that the statistic is at most $c$ is $P(\nu/2,\, c/2)$. Tables of $\chi^2$ percentage points are values of the inverse of $Q$.
- **Poisson, mean $m$:** the chance of at most $n$ events is $Q(n + 1, m)$, the finite sum below. The chance of at most 4 events when 2.5 are expected is $Q(5, 2.5) = 0.891$.
- **The link:** an even number of degrees of freedom makes the chi-squared distribution a Poisson sum. This is why the confidence bound on a mean time between failures uses $\chi^2$ with $2r + 2$ degrees of freedom after $r$ failures.

:::eq dlmf=8.4.10
\Pr(N \le n) = e^{-m}\sum_{k=0}^{n}\frac{m^k}{k!} = Q(n+1,\, m)
:::

## Where they are used {#uses-intro}

<ul class="keyline">
<li><b>[[reliability-demonstration|Reliability demonstration tests and spares]]</b>how long to test to prove an MTBF or a B10 life, the chance a good design still fails the test, and how many spares to stock</li>
<li><b>[[weibull-life|Weibull life]]</b>with a known Weibull shape, life data turn into the same chi-squared bound (Weibayes)</li>
<li><b>Gamma and Erlang distributions</b>waiting time for the n-th event of a Poisson process, such as the time to wear through n layers or the n-th arrival in a queue</li>
</ul>

## Computing them without losing the tail {#computing}

<p class="takeaway">The answer you need is usually a small tail probability: a 10 % risk, a one-in-a-million chance. Computed as 1 − (the other one), it keeps only the digits that survive the subtraction. Here whichever of P and Q can be small is always computed directly.</p>

<details class="maths"><summary>Implementation notes</summary>

- **Common factor:** $D = x^a e^{-x}/\Gamma(a+1)$. For $a \ge 10$ it is formed as $\exp\{a[\ln(1+t) - t]\}/(\sqrt{2\pi a}\,\Gamma^*(a))$ with $t = x/a - 1$, using a cancellation-free $\ln(1+t) - t$ and Stirling's series for $\Gamma^*$ ([DLMF 5.11.1](dlmf:5.11.1)). The direct form $a\ln x - x - \ln\Gamma(a+1)$ subtracts numbers of size about $a\ln a$, and the rounding error grows with them.
- **Below the transition, $x < a + 1$:** $P$ from the series $D\sum_k x^k/((a+1)\cdots(a+k))$, the first form of [DLMF 8.7.1](dlmf:8.7.1).
- **Above it, $x \ge a + 1$:** $Q$ from the continued fraction [DLMF 8.9.2](dlmf:8.9.2) in its even (contracted) form, by the modified Lentz algorithm. It needs more steps near the transition, roughly in proportion to $\sqrt a$, and only a few far beyond it.
- **The awkward corner, $a < 1$ and $x < 1.5$:** for small $a$, $P$ is close to 1 and $Q$ is small unless $x$ is tiny, and for tiny $x$ it is $P$ that is small. $Q(0.001, 1) = 2.20 \times 10^{-4}$, and $1 - P$ would lose about four digits. Both are formed directly from the second form of 8.7.1, $P = D(1 + S)$ and $Q = -\mathrm{expm1}(\ln D) - DS$, where here $D = x^a/\Gamma(1+a)$ and $S = a\sum_{k\ge1}(-x)^k/(k!(a+k))$. The term $\ln\Gamma(1+a)$ is summed from [DLMF 5.7.3](dlmf:5.7.3), so it stays accurate as $a \to 0$.
- **Inverse:** for percentage points, Halley's method runs on whichever tail is smaller, from the Wilson–Hilferty starting value and inside a bracket that it keeps.

</details>

| Range | Method | Relative error of the smaller tail (tested bound) |
|---|---|---|
| $a \le 100$ | series / continued fraction / small-$a$ form | $10^{-14} + 4.4 \times 10^{-16}\,\lvert\ln(\text{value})\rvert$; worst seen $1.3 \times 10^{-13}$ |
| $100 < a \le 10^5$, $x$ near $a$ | same, with the Stirling prefactor | $10^{-12}$; worst seen $2.9 \times 10^{-13}$ |
| chi-squared points, $\nu \le 200$ | Halley on the tail | $10^{-13}$ |

Source: `src/numerics/incgamma.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[gamma-function|Gamma function]]</b>the complete integral, P + Q's normalising factor</li>
<li><b>[[error-function|Error function]]</b>the a = ½ case</li>
<li><b>[[exponential-integral|Exponential integral]]</b>the a = 0 case of Γ(a, x)</li>
<li><b>[[incomplete-beta|Incomplete beta function]]</b>its partner in statistics: Student's t, F and binomial probabilities</li>
</ul>
