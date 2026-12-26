---
id: pearcey-integral
title: "Integrals with coalescing saddles: Airy, Pearcey and beyond"
short: Pearcey integral
glyph: pearcey
type: function
status: checked
summary: "Where waves pile up into a bright edge or a bright point, ray theory gives an infinite answer. These integrals give the finite one. The first is the Airy function, for an edge. The second is Pearcey's integral, for the tip where two edges meet, as in the bright cusp in a coffee cup."
keywords: [Pearcey integral, cusp, caustic, catastrophe theory, diffraction catastrophe, coalescing saddles, stationary phase, canonical integral, swallowtail, fold, coffee cup caustic, focus aberration, umbilic]
relations:
  - { type: generalization-of, target: airy-functions, note: "Ψ₁ is an Airy function (DLMF 36.2.13); Ψ₂ is Pearcey's integral" }
  - { type: generalization-of, target: fresnel-integrals, note: "one stationary point gives Gaussian and Fresnel integrals, two give Airy, three give Pearcey" }
  - { type: related-identity, target: gamma-function, note: "the value at the tip is ½Γ(¼) in size (DLMF 36.2.15)" }
references:
  - { label: DLMF 36.2.4, url: "https://dlmf.nist.gov/36.2", kind: dlmf }
  - { label: DLMF 36.4.6, url: "https://dlmf.nist.gov/36.4", kind: dlmf }
  - { label: DLMF 36.14, url: "https://dlmf.nist.gov/36.14", kind: dlmf }
verification: "Pearcey's integral checked against 50-digit mpmath for |x| ≤ 16 and |y| ≤ 10: within 10⁻¹². Also tested: the closed value at the origin; symmetry; the paraxial wave equation; the number of rays inside, on and outside the cusp; and Ψ₁ against the Airy function (src/numerics/pearcey.test.ts)."
---

::widget{name="pearcey-explorer"}

## The problem with rays {#caustics}

<p class="takeaway">Look into a cup of coffee in sunlight. The bright curve with a sharp tip is where neighbouring rays cross. Ray optics says the light there is infinitely bright. Wave optics says how bright it really is.</p>

A wave arriving at a point is a sum over all paths, $\int e^{i\Phi(t)}dt$, where $\Phi$ is the phase of path $t$. Rays are the paths where the phase is stationary, $\Phi'(t) = 0$. Away from bright edges each ray can be handled on its own, by the method of stationary phase. Where two or more rays merge, that method divides by zero. The cure is to keep the simplest polynomial phase that has the right number of merging points:

:::eq dlmf=36.2.1
\Phi_K(t;\mathbf{x}) = t^{K+2} + \sum_{m=1}^{K} x_m t^m
:::

:::eq dlmf=36.2.4
\Psi_K(\mathbf{x}) = \int_{-\infty}^{\infty}\exp\big(i\Phi_K(t;\mathbf{x})\big)\,dt
:::

- **K = 1, the fold:** two rays merge along a smooth bright edge. $\Psi_1(x) = \frac{2\pi}{3^{1/3}}\operatorname{Ai}\big(x/3^{1/3}\big)$ ([DLMF 36.2.13](dlmf:36.2.13)), the [[airy-functions|Airy function]] of the [[rainbow|rainbow]].
- **K = 2, the cusp:** three rays merge at a tip. $\Psi_2(x,y) = \int e^{i(t^4 + yt^2 + xt)}dt$ is **Pearcey's integral**.
- **K = 3 and higher:** the swallowtail and its relatives, which need three or more adjustable distances to appear.

## Reading the picture {#picture}

<p class="takeaway">Inside the cusp three rays arrive and interfere, which gives a pattern of spots. Outside only one arrives. A few last fringes run along the edge, and beyond them the light is smooth.</p>

The two bright edges are the curve

:::eq dlmf=36.4.6
27x^2 = -8y^3
:::

in the direction of negative $y$. Crossing an edge from inside to outside, two of the three rays merge and vanish, with Airy fringes. The two edges meet at $x = y = 0$.

- **At the tip:** $|\Psi_2(0,0)| = \tfrac12\Gamma(\tfrac14) = 1.813$ ([DLMF 36.2.15](dlmf:36.2.15)). It is not the brightest place. That lies a little inside, at $y = -2.20$, with 2.635.
- **How brightness grows with frequency:** halve the wavelength and the amplitude at a smooth edge grows by $2^{1/6}$, and at the tip by $2^{1/4}$, compared with a place that only one ray reaches. The fringes shrink too, so the pattern becomes ray optics in the limit.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[ship-wake|The wake of a ship]]</b>the edge at 19.47° is a fold, where two families of waves merge, so an Airy function describes it</li>
<li><b>[[rainbow|The rainbow]]</b>the original fold: Airy invented his function for it</li>
<li><b>Optics and sound</b>a lens with spherical aberration focuses to a cusp; so do ultrasound pulses reflected from a curved surface, and sound in a waveguide (DLMF 36.14)</li>
</ul>

## Computing it {#computing}

<details class="maths"><summary>Implementation notes</summary>

On the real line the integrand never dies away. It only oscillates faster and faster. The code moves the path of integration a little way into the complex plane, along $t = u + 0.2\,i\tanh 2u$, where the integrand falls as $e^{-0.8|u|^3}$ and the value is unchanged. The [[trapezoid-rule|trapezoid rule]] is then exponentially accurate, and a few hundred points give 12 digits.

</details>

## Assumptions and range {#range}

- **Local pictures.** Each function describes the neighbourhood of a caustic. Real problems supply the scale factors that turn metres into $x$ and $y$.
- **|x| ≤ 12, −9 ≤ y ≤ 5** in the figure.
- **Sign conventions:** many papers write $e^{i(t^4 - yt^2 + xt)}$ or put the cusp the other way up.
