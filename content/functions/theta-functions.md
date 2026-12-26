---
id: theta-functions
title: Theta functions θ₁ to θ₄
short: Theta functions
glyph: theta
type: function
status: checked
summary: "Four fast-converging series that solve the heat equation on a bar or ring. Each can be summed in two ways: as decaying cosines, which is quick at late times, or as spreading Gaussians, which is quick at early times. Jacobi's identity says the two are equal, so a handful of terms is always enough."
keywords: [theta function, Jacobi theta function, theta_1, theta_2, theta_3, theta_4, nome, Poisson summation, imaginary transformation, heat kernel, periodic Gaussian, method of images, lattice parameter]
relations:
  - { type: solves, target: heat-equation, note: "θ₃ is the temperature after a burst of heat at one point of a ring (DLMF 20.13)" }
  - { type: related-identity, target: jacobian-elliptic, note: "sn, cn and dn are ratios of theta functions; the modulus is k = θ₂²/θ₃² at z = 0 (DLMF 20.9.1)" }
  - { type: related-identity, target: elliptic-integrals, note: "K(k) = ½π θ₃(0)² (DLMF 20.9.2)" }
  - { type: related-identity, target: fourier-series, note: "θ₃ is the Fourier series of a row of Gaussians" }
references:
  - { label: DLMF 20.2.3, url: "https://dlmf.nist.gov/20.2", kind: dlmf }
  - { label: DLMF 20.7.32, url: "https://dlmf.nist.gov/20.7", kind: dlmf }
  - { label: DLMF 20.13.2, url: "https://dlmf.nist.gov/20.13", kind: dlmf }
verification: "All four functions checked against 50-digit mpmath at 216 points, for q from 1.5 × 10⁻⁷ to 0.984: within 5 × 10⁻¹². Also tested: the cosine and Gaussian sums agree to 10⁻¹⁴ where both are practical; θ₂⁴ + θ₄⁴ = θ₃⁴; K = ½πθ₃² against the arithmetic–geometric mean; the plate cooled on both faces; and the heat equation itself by finite differences (src/numerics/theta.test.ts)."
---

::widget{name="theta-explorer"}

## Two sums for one function {#two-sums}

<p class="takeaway">Drop some heat at one point of a ring and watch it spread. Early on you see a row of narrow Gaussians that do not touch each other. Late on you see an almost even temperature with one faint cosine left. Both pictures are the same function, θ₃.</p>

The four functions are series of cosines or sines whose coefficients fall like $q^{n^2}$, where the **nome** $q$ lies between 0 and 1:

:::eq dlmf=20.2.3
\theta_3(z,q) = 1 + 2\sum_{n=1}^{\infty} q^{n^2}\cos(2nz)
:::

- **θ₄** is the same with alternating signs ([DLMF 20.2.4](dlmf:20.2.4)), which is θ₃ shifted by half a period.
- **θ₂ and θ₁** use the odd multiples of $z$ and powers $q^{(n+1/2)^2}$, with cosines ([DLMF 20.2.2](dlmf:20.2.2)) and alternating sines ([DLMF 20.2.1](dlmf:20.2.1)).

With $q = 0.5$, only seven powers $q^{n^2}$ are larger than $10^{-16}$. Close to $q = 1$ the series is slow: at $q = 0.98$ there are 42. There Jacobi's identity takes over. Writing $q = e^{-\pi s}$, it says ([DLMF 20.7.32](dlmf:20.7.32) with $\tau = is$)

$$\theta_3(z, e^{-\pi s}) = \frac{1}{\sqrt{s}}\sum_{n=-\infty}^{\infty} \exp\!\Big(-\frac{(z + n\pi)^2}{\pi s}\Big),$$

a row of Gaussians, one every half turn of $z$. At $q = 0.98$ three of them are enough. The two sums mirror each other about $s = 1$, $q = e^{-\pi} = 0.0432$. That is where this page changes from one to the other, and both need only a few terms there.

## Why they are heat {#heat}

<p class="takeaway">Each cosine decays at its own rate, n² times faster than the first. That is exactly what conduction does to a temperature pattern.</p>

Put $q = e^{-t}$ into the cosine series and each term becomes $e^{-n^2 t}\cos 2nz$. Every one of them satisfies the diffusion equation $\partial\theta/\partial t = \tfrac14\,\partial^2\theta/\partial z^2$, which is [DLMF 20.13.2](dlmf:20.13.2) with a different unit of time. So

- **θ₃ is the temperature** after a burst of heat at one point of a ring, or at one face of a plate with both faces insulated. Once round the ring, or twice the plate's thickness, is a step of π in $z$, so the figure goes round twice;
- **the cosine sum** is what [[separation-of-variables|separation of variables]] gives;
- **the Gaussian sum** is the method of images: the original spot of heat and its reflections in the insulated faces.

This is why textbooks give one formula for "short times" and another for "long times" in a plate. They are the two sums of one theta function.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[laser-flash|Measuring thermal diffusivity by laser flash]]</b>the temperature of the far face of a disc after a flash on the near face is θ₄ of the elapsed time</li>
<li><b>[[jacobian-elliptic|Jacobian elliptic functions]]</b>sn, cn and dn are quotients of theta functions, which is also a fast way to compute them</li>
<li><b>[[plane-wall-conduction|A plate cooled on both faces]]</b>with q = e<sup>−π²Fo</sup>, the heat leaving the surface follows θ₂(0, q), and the temperature at any depth is an integral of θ₁ from there to the face</li>
</ul>

## Identities worth knowing {#identities}

- **At z = 0:** $\theta_2^4 + \theta_4^4 = \theta_3^4$.
- **Elliptic modulus:** $k = \theta_2^2/\theta_3^2$ at $z = 0$ ([DLMF 20.9.1](dlmf:20.9.1)), and the complete [[elliptic-integrals|elliptic integral]] is $K(k) = \tfrac12\pi\,\theta_3^2$ ([DLMF 20.9.2](dlmf:20.9.2)).
- **Zeros:** for real $z$ and $0 < q < 1$, θ₃ and θ₄ are always positive; θ₁ is zero at $z = 0, \pi, \ldots$ and θ₂ at $\tfrac12\pi, \tfrac32\pi, \ldots$

## Assumptions and range {#range}

- **Real z, and real q from 0 up to 0.98 in the figure.** The code takes $s$ rather than $q$, so it also works much closer to $q = 1$, where a double cannot hold $1 - q$ accurately.
- **Notation differs between books.** Some use $\theta(z\,|\,\tau)$ with $q = e^{i\pi\tau}$, some measure $z$ in units of $\pi$, and some call θ₄ "θ₀". Check the first cosine term before copying a formula.
