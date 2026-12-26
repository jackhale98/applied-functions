---
id: incomplete-beta
title: Incomplete beta function Iₓ(a, b)
short: Incomplete beta
glyph: ibeta
type: function
status: checked
summary: "The distribution function behind statistics with small samples. Student's t, the F ratio, the binomial distribution and the exact confidence limits for a failure rate are all this one function with different arguments."
keywords: [incomplete beta function, regularized incomplete beta, beta distribution, Student t distribution, F distribution, binomial cumulative distribution, Clopper–Pearson, betainc, BETA.DIST, inverse beta, BETA.INV, order statistics, B10 rank, median rank]
relations:
  - { type: analogous-to, target: incomplete-gamma, note: "P(a, x) does for chi-squared and Poisson what Iₓ(a, b) does for t, F and the binomial" }
  - { type: uses, target: gamma-function, note: "the normalizing constant B(a, b) = Γ(a)Γ(b)/Γ(a + b)" }
references:
  - { label: DLMF 8.17.1, url: "https://dlmf.nist.gov/8.17", kind: dlmf }
  - { label: DLMF 8.17.5, url: "https://dlmf.nist.gov/8.17", kind: dlmf }
  - { label: DLMF 8.23, url: "https://dlmf.nist.gov/8.23", kind: dlmf }
verification: "Both tails checked against 50-digit mpmath for a and b from ½ to 10⁴: within 2 × 10⁻¹³ relative, down to probabilities of 10⁻²⁹⁰. The inverse, the t factors and the binomial sums are tested separately, the last term by term (src/numerics/incbeta.test.ts)."
---

::widget{name="ibeta-explorer"}

## Definition {#definition}

<p class="takeaway">Take the curve t<sup>a−1</sup>(1 − t)<sup>b−1</sup> between 0 and 1, and ask what fraction of its area lies to the left of x.</p>

:::eq dlmf=8.17.1
\mathrm{B}_x(a,b) = \int_0^x t^{a-1}(1-t)^{b-1}\,dt
:::

:::eq dlmf=8.17.2
I_x(a,b) = \frac{\mathrm{B}_x(a,b)}{\mathrm{B}(a,b)}
:::

$I_x$ rises from 0 at $x = 0$ to 1 at $x = 1$. The parameters say how: $a$ pushes the area to the right, $b$ to the left, and large values of both make a narrow peak near $a/(a+b)$.

- **Swapping ends:** $I_x(a,b) = 1 - I_{1-x}(b,a)$ ([DLMF 8.17.4](dlmf:8.17.4)). Programs use this to compute whichever tail is small, because $1 - I$ loses its digits when $I$ is close to 1.
- **Simple cases:** $I_x(a,1) = x^a$, $I_x(1,b) = 1 - (1-x)^b$, and $I_x(\tfrac12,\tfrac12) = \tfrac{2}{\pi}\arcsin\sqrt{x}$.

## One function, four tables {#distributions}

<p class="takeaway">The back pages of a statistics book have tables for t, F and the binomial. They are all slices through this function.</p>

- **Binomial:** the chance of $m$ or more successes in $n$ tries with success probability $x$ is

:::eq dlmf=8.17.5
I_x(m, n-m+1) = \sum_{j=m}^{n}\binom{n}{j}x^j(1-x)^{n-j}
:::

- **Student's t**, with ν degrees of freedom: $\Pr(|T| > t) = I_{\nu/(\nu+t^2)}(\tfrac12\nu, \tfrac12)$.
- **F ratio** of two variances, with ν₁ and ν₂ degrees of freedom: $\Pr(F \le f) = I_{\nu_1 f/(\nu_1 f+\nu_2)}(\tfrac12\nu_1, \tfrac12\nu_2)$.
- **Ranks:** the $k$th smallest of $n$ random numbers between 0 and 1 is below $x$ with probability $I_x(k, n-k+1)$. The "median ranks" used to plot [[weibull-life|Weibull life data]] solve this for ½.

## Where it is used {#uses}

<ul class="keyline">
<li><b>[[small-sample-confidence|Confidence from a small sample]]</b>t limits for a mean, and exact limits for a failure rate when few or no failures were seen</li>
<li><b>[[reliability-demonstration|Reliability tests]]</b>the counterpart for running time instead of number of parts, which uses the incomplete gamma function</li>
</ul>

## Computing it {#computing}

<p class="takeaway">A continued fraction does nearly all the work. The care goes into choosing the right end, and into the normalizing constant.</p>

<details class="maths"><summary>Implementation notes</summary>

- **Side:** if $x > (a+1)/(a+b+2)$ the code swaps ends with [DLMF 8.17.4](dlmf:8.17.4), so that the continued fraction converges fast. Both tails come back, and neither is found by subtracting from 1 when it is small.
- **Prefactor:** $x^a(1-x)^b/\mathrm{B}(a,b)$ with $a$ and $b$ in the thousands is a small number made of enormous ones. Taking logarithms of [[gamma-function|gamma functions]] and subtracting would lose about four digits at $a = 10^4$, so the code cancels the large parts by hand first (Stirling's formula with its correction terms).
- **Inverse:** Newton steps on the logarithm of the smaller tail, kept inside a bracket.

</details>

## Assumptions and range {#range}

- **a and b positive, x from 0 to 1.** The figure goes from 0.5 to 100. The code is tested to $10^4$.
- **Notation:** spreadsheets call it BETA.DIST (cumulative) and its inverse BETA.INV; Python and MATLAB call it betainc. Python's SciPy takes the arguments in the order $(a, b, x)$, MATLAB in the order $(x, a, b)$.
