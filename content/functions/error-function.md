---
id: error-function
title: Error function erf and erfc
short: Error function
glyph: erfc
type: function
status: checked
summary: "Integral of the Gaussian. Heat or a substance soaking into a thick body has an erfc profile; in statistics, erf gives the chance of landing within a range of the mean."
keywords: [error function, erf, erfc, complementary error function, scaled erfc, erfcx, ierfc, Gaussian integral, normal distribution, diffusion, semi-infinite solid, Faddeeva]
relations:
  - { type: uses, target: asymptotic-expansions, note: the tail of erfc }
  - { type: related-identity, target: fresnel-integrals, note: "C + iS is erf along the diagonal of the complex plane" }
references:
  - { label: DLMF 7.2.1, url: "https://dlmf.nist.gov/7.2", kind: dlmf }
  - { label: DLMF 7.6.2, url: "https://dlmf.nist.gov/7.6", kind: dlmf }
  - { label: DLMF 7.9.2, url: "https://dlmf.nist.gov/7.9", kind: dlmf }
  - { label: DLMF 7.12.1, url: "https://dlmf.nist.gov/7.12", kind: dlmf }
  - { label: DLMF 7.18.2, url: "https://dlmf.nist.gov/7.18", kind: dlmf }
verification: erf, erfc and e^{x²}erfc x checked against 60-digit mpmath values for −6 ≤ x ≤ 1000 (erfc to 2e-15 relative, ierfc to 6e-15); against quadrature of the definition; symmetries, limits and derivatives; the two methods agree where they meet; the asymptotic error is below the first neglected term with its sign; the inverse round-trips to 1e-13 relative for erfc values down to 1e-300; erfc at 240 random non-round x in [1, 26.5] to 2e-15 (src/numerics/erf.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="erf-explorer"}

## What it is {#definition}

<p class="takeaway">erf x is the area under the bell curve e<sup>−t²</sup> from 0 to x, scaled so it tends to 1. erfc x = 1 − erf x is the area that is left in the tail.</p>

:::eq dlmf=7.2.1
\operatorname{erf} x = \frac{2}{\sqrt{\pi}}\int_0^x e^{-t^2}\,dt
:::

:::eq dlmf=7.2.2
\operatorname{erfc} x = \frac{2}{\sqrt{\pi}}\int_x^\infty e^{-t^2}\,dt = 1 - \operatorname{erf} x
:::

erf is odd and tends to 1 as $x \to \infty$ ([DLMF 7.2.4](dlmf:7.2.4)). For a normally distributed quantity, $\operatorname{erf}(x)$ is the chance of landing within $x\sqrt{2}$ standard deviations of the mean: $\operatorname{erf}(1/\sqrt2) = 68.27\,\%$ is the familiar one-sigma figure.

## Where it comes from in engineering {#diffusion}

<p class="takeaway">Change the temperature, or the concentration, at the surface of a thick body. The change soaks in with an erfc profile, and the depth it reaches grows as the square root of time.</p>

$$\frac{T - T_i}{T_s - T_i} = \operatorname{erfc}\frac{x}{2\sqrt{\alpha t}}$$

This one formula covers a hand on a cold surface, carburising steel and a dopant diffusing into silicon. For quenching it is the limit of an infinitely large h, the fastest possible cooling; a real quench is limited by h, which the convection case handles. See [[semi-infinite-heating]].

## The tail {#tail}

<p class="takeaway">erfc falls off like e<sup>−x²</sup>: by x = 6 it is about 2 × 10<sup>−17</sup>. Work with e<sup>x²</sup> erfc x when you need the small values, because erfc itself underflows near x = 27.</p>

:::eq dlmf=7.12.1
\operatorname{erfc} x \sim \frac{e^{-x^2}}{\sqrt{\pi}}\sum_{m=0}^{\infty}(-1)^m\frac{(\tfrac12)_m}{x^{2m+1}}
:::

For positive $x$ the error of a truncated sum is smaller than the first term left out and has the same sign. The series diverges, so it is useful only for large $x$.

## Repeated integrals {#ierfc}

<p class="takeaway">Integrate erfc once more and you get ierfc, the profile for a surface heated at a constant rate rather than held at a constant temperature.</p>

$$\operatorname{ierfc} x = \int_x^\infty \operatorname{erfc} t\,dt = \frac{e^{-x^2}}{\sqrt{\pi}} - x\operatorname{erfc} x$$

This is the $n = 1$ case of [DLMF 7.18.2](dlmf:7.18.2), written out with the recurrence [DLMF 7.18.7](dlmf:7.18.7) and $\mathrm{i}^{-1}\operatorname{erfc}$ from [DLMF 7.18.1](dlmf:7.18.1). Its derivative is $-\operatorname{erfc}$ ([DLMF 7.18.3](dlmf:7.18.3)).

## How it is computed here {#computing}

<p class="takeaway">A power series up to x = 1 and a continued fraction above. erfc is accurate to 2 × 10<sup>−15</sup> relative across the range, including deep in the tail.</p>

:::eq dlmf=7.6.2
\operatorname{erf} x = \frac{2}{\sqrt{\pi}}\,e^{-x^2}\sum_{n=0}^{\infty}\frac{2^n x^{2n+1}}{1\cdot 3\cdots(2n+1)}
:::

<details class="maths"><summary>Implementation notes</summary>

- **Power series** above, chosen because every term is positive, so nothing cancels inside the sum. erfc is then $1 - \operatorname{erf}$, which loses digits as erf approaches 1.
- **Continued fraction** [DLMF 7.9.2](dlmf:7.9.2) for $\sqrt{\pi}\,e^{x^2}\operatorname{erfc} x$, from $x = 1$, by the modified Lentz method. About 100 terms near $x = 1$, fewer as $x$ grows, but over 150 below about $x = 0.75$. It gives $e^{x^2}\operatorname{erfc} x$ directly, so there is no underflow.
- **The switch at 1** comes from measuring both methods against mpmath on a fine grid: the series' erfc is within $2\times10^{-15}$ below 1 and gets worse above it, while the fraction is within $10^{-15}$ from 1 up.
- **ierfc** from the same fraction: written as $\sqrt{\pi}\,e^{x^2}\operatorname{ierfc} x = (1 - K)/(2x^2 + 1 - K)$, where $K$ is the fraction's tail, it avoids the cancellation in $e^{-x^2}/\sqrt\pi - x\operatorname{erfc} x$.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[semi-infinite-heating|Heating a thick body]]</b>quenching, sudden surface heating, contact temperature</li>
<li><b>Mass diffusion</b>carburising, doping, a solute soaking into a gel: the same profile</li>
<li><b>Statistics</b>probabilities and confidence ranges for the normal distribution</li>
<li><b>[[fresnel-integrals|Fresnel integrals]]</b>erf taken along a diagonal of the complex plane</li>
</ul>
