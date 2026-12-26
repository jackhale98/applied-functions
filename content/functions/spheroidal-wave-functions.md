---
id: spheroidal-wave-functions
title: Spheroidal wave functions
short: Spheroidal wave functions
glyph: prolate
type: function
status: checked
summary: "The answer to a question about signals: which waveform of limited length keeps the most of its energy in a given frequency band? The same functions appear when sound meets a stretched or flattened sphere. They change smoothly from Legendre polynomials into Hermite functions."
keywords: [prolate spheroidal wave functions, PSWF, Slepian functions, Slepian sequence, DPSS, time–bandwidth product, energy concentration, spheroidal harmonics, ellipsoid scattering, Shannon number, bandlimited, uncertainty principle]
relations:
  - { type: generalization-of, target: legendre-polynomials, note: "γ = 0 gives Pₙ(x)" }
  - { type: alternative-representation, target: legendre-polynomials, note: "computed as a sum of Legendre polynomials (DLMF 30.8.1)" }
  - { type: analogous-to, target: mathieu-functions, note: "the wave equation in an ellipse gives Mathieu functions, in a stretched or flattened sphere these" }
  - { type: analogous-to, target: hermite-polynomials, note: "for large γ they turn into Hermite functions near the middle" }
references:
  - { label: DLMF 30.2.1, url: "https://dlmf.nist.gov/30.2", kind: dlmf }
  - { label: DLMF 30.8.1, url: "https://dlmf.nist.gov/30.8", kind: dlmf }
  - { label: DLMF 30.15.3, url: "https://dlmf.nist.gov/30.15", kind: dlmf }
verification: "Eigenvalues checked against 50-digit mpmath for γ up to 20: within 10⁻¹⁴ relative, and the energy share Λ within 10⁻¹³. Also tested: the limit γ → 0 (Legendre), the normalization of DLMF 30.4.6, orthogonality, and that each function is its own Fourier transform on the interval (src/numerics/spheroidal.test.ts)."
---

::widget{name="spheroidal-explorer"}

## The question they answer {#concentration}

<p class="takeaway">No signal can be short and narrow-band at once. But some are better than others. The best possible one is the first spheroidal wave function.</p>

Take a pulse that lasts from $-\tau$ to $\tau$ and a frequency band from $-\sigma$ to $\sigma$ (in rad/s). Only the product matters: $\gamma = \sigma\tau$. Which pulse puts the largest share of its energy into the band? The answer comes from an integral equation whose solutions are these functions:

:::eq dlmf=30.15.3
\int_{-\tau}^{\tau}\frac{\sin\sigma(t-s)}{\pi(t-s)}\,\phi_n(s)\,ds = \Lambda_n\,\phi_n(t)
:::

$\Lambda_n$ is the share of the energy inside the band. (Equally, it is the share of a strictly band-limited signal that falls between $-\tau$ and $\tau$.) For $\gamma = 4$ the best pulse gets 99.6 % in, the second 91 %, the third 52 % and the fourth 11 %. The change from "nearly all" to "nearly nothing" is sudden. About $2\gamma/\pi$ of them fit, here 2.5: that is how many independent numbers a band-limited signal of that length can carry.

## The equation {#equation}

<p class="takeaway">It is Legendre's equation with one more term. That term, γ²(1 − x²), pushes the function towards the middle.</p>

:::eq dlmf=30.2.1
\frac{d}{dz}\Big((1-z^2)\frac{dw}{dz}\Big) + \Big(\lambda + \gamma^2(1-z^2) - \frac{\mu^2}{1-z^2}\Big)w = 0
:::

This page shows order $\mu = 0$. It is a lucky fact, found by Slepian and his colleagues at Bell Labs around 1960, that this differential equation and the integral equation above have the same solutions. The integral equation is hard to compute with, because nearly all its eigenvalues are extremely close to 1 or 0. The differential equation is easy.

- **γ = 0:** Legendre polynomials $P_n(x)$, with $\lambda = n(n+1)$.
- **γ large:** all the action is near the middle, and the functions become [[hermite-polynomials|Hermite functions]] of $x\sqrt\gamma$.
- **Orthogonal twice:** over the pulse length and over all time ([DLMF 30.15.7](dlmf:30.15.7), [30.15.8](dlmf:30.15.8)).
- **Own Fourier transform:** transforming the piece between −1 and 1 gives the same curve back, stretched.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[spectrum-windows|Windows for spectrum analysis]]</b>the version for sampled data (Slepian sequences) is the window that leaks least outside a chosen band</li>
<li><b>[[kaiser-window-filter|The Kaiser window]]</b>a formula with Bessel functions that imitates it closely</li>
</ul>

The name comes from their first use. In spheroidal coordinates (a stretched or flattened sphere) the wave equation separates, and these are the angular parts ([DLMF 30.13](dlmf:30.13)). That gives the sound scattered by a body of that shape, and the ringing of such a cavity. Radio waves do not separate this way, but these functions still serve as building blocks for them. (An ellipsoid with three different axes needs other functions.)

## Computing them {#computing}

<details class="maths"><summary>Implementation notes</summary>

Written as a sum of Legendre polynomials ([DLMF 30.8.1](dlmf:30.8.1)), the equation becomes a symmetric tridiagonal matrix. Its eigenvalues are found by bisection and the coefficients by inverse iteration. About $\tfrac12n + 0.8\gamma + 26$ terms are enough for full accuracy. $\Lambda_n$ then follows from one integral of the function itself, which stays accurate even when it is $10^{-10}$.

</details>

## Assumptions and range {#range}

- **Prolate (stretched), order 0, γ up to 25** in the figure. The flattened (oblate) case has $\gamma^2 < 0$ and is not covered.
- **Eigenvalue conventions differ.** The DLMF's $\lambda$ is $\chi - \gamma^2$, where $\chi$ is the value in most signal-processing papers and in SciPy.
- **Normalization:** $\int_{-1}^{1}w^2dx = 2/(2n+1)$, as for Legendre polynomials ([DLMF 30.4.6](dlmf:30.4.6)).
