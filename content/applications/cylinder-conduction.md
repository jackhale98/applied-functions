---
id: cylinder-conduction
title: Transient conduction in a long cylinder
short: Cylinder conduction
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A bar or shaft whose surface is suddenly held at a new temperature. The centre lags behind, and the answer is a sum of Bessel functions.
keywords: [bar quench, shaft cooling, rod heating, wire cooling, heat treatment, induction hardening, Bessel, Fourier–Bessel]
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
verification: Series checked against 40-digit mpmath sums (1e-12) and an independent finite-volume solver (5e-4). Zeros of J₀ to m = 2000 checked against mpmath (1e-14 relative).
---

A long solid bar of radius $R_0$ starts at $T_i$, and its surface is suddenly held at $T_s$. Shafts, pins and wires in a quench, extruded rods leaving a die and motor shafts warming in service all fit this picture, as long as the bar is long compared with its radius.

::widget{name="conduction" geometry="cylinder"}

## Why the answer is a sum of Bessel functions {#why}

Heat flowing towards the axis passes through ever-smaller circles. The radial [[heat-equation]] carries that geometry in its extra first-derivative term:

$$\frac{\partial T}{\partial t} = \alpha\left(\frac{\partial^2 T}{\partial r^2} + \frac{1}{r}\frac{\partial T}{\partial r}\right).$$

[[separation-of-variables|Separating variables]] with $\theta = R(r)\,e^{-\lambda^2\alpha t/R_0^2}$ turns the radial part into [[bessel-j#definition|Bessel's equation of order zero]]. Of its two solutions only $J_0$ stays finite on the axis (the other, [[bessel-y|Y₀]], is singular there), so every mode has the shape $J_0(\lambda r/R_0)$.

The surface condition $\theta = 0$ at $r = R_0$ allows only $\lambda$ that are [[bessel-j#zeros|zeros of J₀]]: $\lambda_1 = 2.4048$, $\lambda_2 = 5.5201$, $\lambda_3 = 8.6537, \dots$ Each mode decays at rate $\lambda_n^2\alpha/R_0^2$, so mode 2 dies about 5.3 times faster than mode 1. Unlike the plane wall's $\pi/2, 3\pi/2, \dots$, the zeros are not equally spaced at first; the spacing approaches $\pi$ as $n$ grows.

The modes are [[bessel-j#orthogonality|orthogonal with weight r]], which fixes how much of each is needed to build the uniform starting temperature:

$$\theta(r,t) = \sum_{n=1}^{\infty} \frac{2}{\lambda_n J_1(\lambda_n)}\,J_0\!\Big(\lambda_n\frac{r}{R_0}\Big)\,e^{-\lambda_n^2\mathrm{Fo}}, \qquad J_0(\lambda_n) = 0,\quad \mathrm{Fo} = \frac{\alpha t}{R_0^2}.$$

The coefficient is $\int_0^1 \rho J_0(\lambda\rho)\,d\rho = J_1(\lambda)/\lambda$ divided by the norm $\tfrac12 J_1(\lambda)^2$, which follows from [DLMF 10.22.37](dlmf:10.22.37) with $J_0' = -J_1$ ([DLMF 10.6.3](dlmf:10.6.3)).

## Engineering outputs {#outputs}

The mean temperature and the surface flux have their own series, both derived from the profile:

$$\bar\theta = \sum_n \frac{4}{\lambda_n^2}\,e^{-\lambda_n^2\mathrm{Fo}}, \qquad -\frac{\partial\theta}{\partial\rho}\Big|_{\rho=1} = 2\sum_n e^{-\lambda_n^2\mathrm{Fo}}.$$

The heat released per metre of bar is $\rho c_p\pi R_0^2(T_i - T_s)(1 - \bar\theta)$; the outward surface flux is $k(T_i - T_s)/R_0$ times the gradient series. The flux series converges slowly at small $\mathrm{Fo}$ and diverges at $\mathrm{Fo} = 0$: the idealised step demands infinite flux at the first instant.

## Compared with the plane wall {#compare}

The steps are identical to the [[plane-wall-conduction|plane wall]]; only the eigenfunctions change, cosines becoming $J_0$. A cylinder of radius $R_0$ cools faster than a wall of half-thickness $R_0$ because it has twice the surface per unit volume. Use the comparison on the plane-wall page to see all three shapes side by side.

## Assumptions and limits {#limits}

- **Infinitely long.** Heat flows only radially. End effects are ignored.
- **Constant properties.** For steel cooled through hundreds of degrees this is a simplification.
- **Surface held exactly at $T_s$** (infinite Biot number). With a finite heat-transfer coefficient the eigenvalues become roots of $\lambda J_1(\lambda) = \mathrm{Bi}\,J_0(\lambda)$: see [[convective-cooling-biot]].
- **Uniform start, no generation, no phase change.**
