---
id: gamma-function
title: Gamma function Γ
short: Gamma function
glyph: gamma
type: function
status: checked
summary: "The factorial extended to every real number: Γ(n + 1) = n!. It sets the mean life of anything with Weibull-distributed failures, normalises the Bessel series and the beta function, and overflows past x ≈ 171.6, so serious work uses ln Γ."
keywords: [gamma function, factorial, log gamma, lgamma, Lanczos approximation, Stirling's formula, reflection formula, beta function, Weibull, overflow]
relations:
  - { type: uses, target: exponential-function, note: "defined by an integral of e^{−t}" }
references:
  - { label: DLMF 5.2.1, url: "https://dlmf.nist.gov/5.2", kind: dlmf }
  - { label: DLMF 5.5.1, url: "https://dlmf.nist.gov/5.5", kind: dlmf }
  - { label: DLMF 5.5.3, url: "https://dlmf.nist.gov/5.5", kind: dlmf }
  - { label: DLMF 5.7.3, url: "https://dlmf.nist.gov/5.7", kind: dlmf }
  - { label: DLMF 5.11.1, url: "https://dlmf.nist.gov/5.11", kind: dlmf }
  - { label: DLMF 5.12.1, url: "https://dlmf.nist.gov/5.12", kind: dlmf }
verification: Γ and ln Γ checked against 50-digit mpmath for −10.3 ≤ x ≤ 170.5 and 10⁻⁸ ≤ x ≤ 10¹⁰; recurrence, reflection, Γ(½) = √π, n! and the beta integral tested; the overflow points, the accuracy and the cancellation in ln Γ described below are measured in src/numerics/gammafn.test.ts. DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="gamma-explorer"}

## What it is {#definition}

<p class="takeaway">Γ joins up the factorials with a smooth curve: Γ(n + 1) = n!, and Γ(½) = √π. It has poles at 0, −1, −2, … and grows faster than any exponential.</p>

:::eq dlmf=5.2.1
\Gamma(x) = \int_0^\infty e^{-t}\,t^{x-1}\,dt, \qquad x > 0
:::

:::eq dlmf=5.5.1
\Gamma(x + 1) = x\,\Gamma(x)
:::

With $\Gamma(1) = 1$ the recurrence gives $\Gamma(n+1) = n!$ ([DLMF 5.4.1](dlmf:5.4.1)), and $\Gamma(\tfrac12) = \sqrt\pi$ ([DLMF 5.4.6](dlmf:5.4.6)). The reflection formula carries it to negative $x$:

:::eq dlmf=5.5.3
\Gamma(x)\,\Gamma(1 - x) = \frac{\pi}{\sin \pi x}
:::

For large $x$, Stirling's series ([DLMF 5.11.1](dlmf:5.11.1)) begins

$$\ln\Gamma(x) \approx \left(x - \tfrac12\right)\ln x - x + \tfrac12\ln 2\pi,$$

which the right-hand plot draws.

## Where it comes from in engineering {#uses-intro}

<p class="takeaway">Wherever a power of t meets an exponential decay, an integral gives Γ. That is why it sets the mean life of parts whose failures follow a Weibull distribution.</p>

<ul class="keyline">
<li><b>[[weibull-life|Reliability]]</b>a Weibull life with shape β and scale η has mean ηΓ(1 + 1/β)</li>
<li><b>[[bessel-j|Bessel series]]</b>J<sub>ν</sub> has Γ(ν + k + 1) in its denominators, so non-integer orders need Γ</li>
<li><b>Statistics</b>the beta function B(a, b) = Γ(a)Γ(b)/Γ(a + b) (DLMF 5.12.1) normalises the beta distribution, and Γ normalises the gamma, Student t and chi-squared distributions</li>
</ul>

## Numerical pitfalls {#pitfalls}

<p class="takeaway">Γ overflows past x ≈ 171.6, so ratios of large factorials go through ln Γ. Subtracting two huge values of ln Γ then costs digits of its own.</p>

<ul class="keyline">
<li><b>Overflow</b>Γ overflows a double just past x = 171.62, where it reaches about 1.8 × 10³⁰⁸. 200!/197! computed as Γ(201)/Γ(198) is ∞/∞ = NaN; as exp(ln Γ(201) − ln Γ(198)) it is 7 880 400, as it should be</li>
<li><b>Cancellation in ln Γ</b>ln Γ(10⁶) ≈ 1.3 × 10⁷. Subtracting two numbers that size leaves an absolute error near 10⁻⁹, so n(n − 1) for n = 10⁶ comes out wrong in the ninth digit (1.6 × 10⁻⁹). For a ratio with only a few factors, multiply them out instead</li>
<li><b>Hidden overflow</b>the Lanczos formula contains t<sup>x − ½</sup>e<sup>−t</sup>, with t = x + 6.5. Formed in that order, t<sup>x − ½</sup> overflows from x ≈ 142 even though Γ itself is fine to 171.6. This library forms t<sup>(x − ½)/2</sup> twice, with e<sup>−t</sup> in between; a test at x = 170.5 caught the first version</li>
<li><b>Accuracy of the approximation</b>the relative error is a few × 10<sup>−15</sup> for 0.5 ≤ x ≤ 10 and grows to about 10<sup>−13</sup> near x = 170. That is the error of the nine Lanczos coefficients themselves, which levels off near 2 × 10<sup>−13</sup> (the same formula evaluated in 40-digit arithmetic gives the same errors), not rounding. Near the negative poles the reflection formula loses more. Carefully written library routines do better; for engineering use this is ample</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The Lanczos approximation (g = 7, nine terms) for x ≥ ½, and the reflection formula below that. ln Γ uses the same formula in logarithmic form and never overflows.</p>

The [[weibull-life|Weibull page]] needs one more trick. The difference $\ln\Gamma(1 + 2x) - 2\ln\Gamma(1 + x)$ is summed from the series [DLMF 5.7.3](dlmf:5.7.3), where the terms that would cancel are removed on paper.

## Used in {#uses}

<ul class="keyline">
<li><b>[[weibull-life|Weibull life and reliability]]</b>mean, spread and B10 life</li>
<li><b>[[bessel-j|Bessel J]]</b>the power series</li>
<li><b>[[exponential-function|Exponential function]]</b>the integral that defines Γ</li>
<li><b>[[bernoulli-numbers|Bernoulli numbers]]</b>the coefficients of Stirling's series</li>
</ul>
