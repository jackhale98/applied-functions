---
id: cylinder-conduction
title: Transient conduction in a long cylinder
short: Cylinder conduction
glyph: j0
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A bar or shaft whose surface is suddenly held at a new temperature. The centre lags behind, and the answer is a sum of Bessel functions.
keywords: [bar quenching, shaft cooling, rod heating, wire cooling, heat treatment, induction hardening, Bessel, Fourier–Bessel]
facets: { equation: [diffusion], geometry: [cylinder] }
relations:
  - { type: uses, target: heat-equation }
  - { type: uses, target: separation-of-variables }
  - { type: uses, target: bessel-j }
  - { type: uses, target: orthogonality }
  - { type: uses, target: eigenfunction-expansion }
  - { type: analogous-to, target: plane-wall-conduction }
references:
  - { label: DLMF 10.22.37, url: "https://dlmf.nist.gov/10.22", kind: dlmf }
  - { label: DLMF 10.6.3, url: "https://dlmf.nist.gov/10.6", kind: dlmf }
verification: Series checked against 40-digit mpmath sums (1e-12) and an independent finite-volume solver (5e-4). Zeros of J₀ spot-checked against mpmath up to m = 2000 (1e-14 relative).
---
::widget{name="conduction" geometry="cylinder"}

## Why Bessel functions {#why}

<p class="takeaway">Heat flowing to the axis squeezes through smaller and smaller circles. That geometry turns the cosines of the [[plane-wall-conduction|plane wall]] into Bessel J₀, and the allowed shapes are set by its [[bessel-j#zeros|zeros]].</p>

$$\theta = \sum_{n=1}^{\infty} \underbrace{\frac{2}{\lambda_n J_1(\lambda_n)}}_{\text{how much}}\;\underbrace{J_0\!\Big(\lambda_n \frac{r}{R_0}\Big)}_{\text{shape}}\;\underbrace{e^{-\lambda_n^2\,\mathrm{Fo}}}_{\text{fade}}, \qquad J_0(\lambda_n) = 0$$

::widget{name="mode-stack" geometry="cylinder"}

<details class="maths"><summary>Show the derivation</summary>

The radial [[heat-equation]] is $\partial T/\partial t = \alpha\,(T_{rr} + T_r/r)$. Separating $\theta = R(r)\,e^{-\lambda^2\alpha t/R_0^2}$ gives [[bessel-j#definition|Bessel's equation of order zero]]. Its other solution, [[bessel-y|Y₀]], is infinite on the axis, so only $J_0$ remains. $\theta = 0$ at the surface requires $J_0(\lambda) = 0$: $\lambda_1 = 2.4048$, $\lambda_2 = 5.5201, \dots$

The amounts follow from [[bessel-j#orthogonality|orthogonality with weight r]]: $\int_0^1\rho J_0(\lambda\rho)\,d\rho = J_1(\lambda)/\lambda$, divided by the norm $\tfrac12 J_1(\lambda)^2$ from [DLMF 10.22.37](dlmf:10.22.37) with $J_0' = -J_1$ ([DLMF 10.6.3](dlmf:10.6.3)).

Mean temperature and surface gradient have their own series: $\bar\theta = \sum 4\lambda_n^{-2}e^{-\lambda_n^2\mathrm{Fo}}$ and $-\partial\theta/\partial\rho|_1 = 2\sum e^{-\lambda_n^2\mathrm{Fo}}$.

</details>

## How many terms you need {#truncation}

<p class="takeaway">The same story as the wall: hopeless at t = 0, easy soon after.</p>

::widget{name="truncation" geometry="cylinder"}

## Assumptions {#limits}

<ul class="keyline">
<li><b>Long bar</b>radial heat flow only, ends ignored</li>
<li><b>Constant properties</b>a simplification for steel over hundreds of degrees</li>
<li><b>Surface held at T<sub>s</sub></b>an infinite Biot number hR/k. At Bi = 10 the true decay rate is still 18 % slower and at Bi = 100 about 2 %, so use this only for Bi ≳ 50–100; otherwise see [[convective-cooling-biot|convective cooling]]</li>
<li><b>No generation</b>uniform start, no phase change</li>
</ul>
