---
id: bernoulli-numbers
title: Bernoulli numbers and polynomials
short: Bernoulli numbers
glyph: bernoulli
type: function
status: checked
summary: "The fractions 1/6, −1/30, 1/42, … that measure the difference between a sum and an integral. They give formulas for sums of powers, the values of ζ(2), ζ(4), …, and the exact error of the trapezoid rule."
keywords: [Bernoulli numbers, Bernoulli polynomials, sum of powers, Faulhaber, Euler–Maclaurin formula, von Staudt–Clausen, B_2n, zeta at even integers, asymptotic series, Stirling series coefficients]
relations:
  - { type: related-identity, target: polylogarithm, note: "|B₂ₙ| = 2(2n)! ζ(2n)/(2π)²ⁿ (DLMF 25.6.2)" }
  - { type: related-identity, target: gamma-function, note: "the coefficients of Stirling's series are B₂ₙ/(2n(2n − 1))" }
  - { type: related-identity, target: fourier-series, note: "Bₙ(x) on 0 to 1 has the Fourier coefficients 1/kⁿ (DLMF 24.8.1)" }
references:
  - { label: DLMF 24.2.3, url: "https://dlmf.nist.gov/24.2", kind: dlmf }
  - { label: DLMF 24.4.7, url: "https://dlmf.nist.gov/24.4", kind: dlmf }
  - { label: DLMF 2.10.1, url: "https://dlmf.nist.gov/2.10", kind: dlmf }
verification: "The fractions are computed in exact whole-number arithmetic and checked against known values, against the von Staudt–Clausen rule for their denominators and against ζ(2n). The polynomials are checked against 50-digit mpmath for n up to 41, inside and outside 0 to 1, and against Bₙ(x + 1) − Bₙ(x) = n xⁿ⁻¹ (src/numerics/bernoulli.test.ts)."
---

::widget{name="bernoulli-explorer"}

## Where they come from {#definition}

<p class="takeaway">You want a polynomial whose steps are exact powers: B(x + 1) − B(x) = n xⁿ⁻¹. Add up the steps and you have a formula for 1ⁿ + 2ⁿ + 3ⁿ + …. The constant terms of those polynomials are the Bernoulli numbers.</p>

:::eq dlmf=24.2.3
\frac{t\,e^{xt}}{e^t - 1} = \sum_{n=0}^{\infty} B_n(x)\frac{t^n}{n!}
:::

The numbers are $B_n = B_n(0)$ ([DLMF 24.2.4](dlmf:24.2.4)):

| n | 0 | 1 | 2 | 4 | 6 | 8 | 10 | 12 |
|---|---|---|---|---|---|---|---|---|
| $B_n$ | 1 | −1/2 | 1/6 | −1/30 | 1/42 | −1/30 | 5/66 | −691/2730 |

All odd ones after $B_1$ are zero. The first polynomials are $B_1(x) = x - \tfrac12$, $B_2(x) = x^2 - x + \tfrac16$ and $B_3(x) = x^3 - \tfrac32x^2 + \tfrac12x$.

- **Step property:** $B_n(x+1) - B_n(x) = n x^{n-1}$ ([DLMF 24.4.1](dlmf:24.4.1)).
- **Sums of powers:** therefore

:::eq dlmf=24.4.7
\sum_{k=0}^{m}k^n = \frac{B_{n+1}(m+1) - B_{n+1}}{n+1}
:::

- **Symmetry about ½:** $B_n(1-x) = (-1)^n B_n(x)$ ([DLMF 24.4.3](dlmf:24.4.3)).

## They start small and then explode {#growth}

<p class="takeaway">B₆ is only 0.024, but B₅₀ is 7.5 × 10²⁴. This is why Stirling's series for the gamma function helps at first, and then ruins the answer if you add too many terms.</p>

Between 0 and 1 the polynomials look more and more like plain cosines or sines, because their Fourier series ([DLMF 24.8.1](dlmf:24.8.1)) is

$$B_{2n}(x) = (-1)^{n+1}\frac{2(2n)!}{(2\pi)^{2n}}\sum_{k=1}^{\infty}\frac{\cos 2\pi kx}{k^{2n}},$$

and its later terms fade as $n$ grows. At $x = 0$ the sum is $\zeta(2n)$, which gives $\zeta(2) = \pi^2/6$ and the other [[polylogarithm|even zeta values]]. It also gives the size, $|B_{2n}| \approx 2(2n)!/(2\pi)^{2n}$ ([DLMF 24.11.1](dlmf:24.11.1)). The factorial wins in the end.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[trapezoid-rule|The trapezoid rule]]</b>its error is a series of Bernoulli numbers times the slopes at the two ends. If the ends match, as over a whole period, nothing is left</li>
<li><b>[[gamma-function|The gamma function]]</b>Stirling's series 1/(12x) − 1/(360x³) + … has B₂/2 and B₄/12 for its first coefficients</li>
<li><b>[[polylogarithm|The zeta function]]</b>computed as ten terms and a Bernoulli correction for the rest</li>
</ul>

## Computing them {#computing}

<details class="maths"><summary>Implementation notes</summary>

The numbers come from their recurrence, carried out in exact fractions of whole numbers of any length, and are rounded once at the end. That is also how the figure can show the fractions themselves. For $B_n(x)$ with $n \le 12$ it uses the polynomial, and above that the Fourier series, after moving $x$ into 0 to 1 with the step property.

</details>

## Assumptions and range {#range}

- **n up to 60** in the figure. The code goes to about 258, where the numbers exceed the largest double.
- **Sign of $B_1$:** here −½, as in the DLMF. Some books use +½. Very old books number them $B_1, B_2, \ldots$ = 1/6, 1/30, … without signs or zeros.
