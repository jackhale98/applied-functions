---
id: hermite-polynomials
title: Hermite polynomials Hₙ(x)
short: Hermite polynomials
glyph: hermite
type: function
status: checked
summary: "The polynomials that belong to the bell curve. Multiplied by a Gaussian they are the spot patterns of a laser and the states of a quantum oscillator. They keep their shape under a Fourier transform, and therefore also while a beam travels."
keywords: [Hermite polynomials, Hermite–Gauss, Hermite functions, orthogonal polynomials, harmonic oscillator, Gaussian derivative, TEM modes, physicists' Hermite, probabilists' Hermite, He_n, Gram–Charlier, Gauss–Hermite quadrature]
relations:
  - { type: special-case-of, target: kummer-function, note: "Kummer's function with a = −n/2, b = ½ for even n" }
  - { type: analogous-to, target: legendre-polynomials, note: "the same construction on the whole line, weighted by a Gaussian" }
  - { type: related-identity, target: error-function, note: "derivatives of the bell curve are Hermite polynomials times the bell curve" }
references:
  - { label: DLMF 18.3, url: "https://dlmf.nist.gov/18.3", kind: dlmf }
  - { label: DLMF 18.5.13, url: "https://dlmf.nist.gov/18.5", kind: dlmf }
  - { label: DLMF 18.9.25, url: "https://dlmf.nist.gov/18.9", kind: dlmf }
  - { label: DLMF 18.12.15, url: "https://dlmf.nist.gov/18.12", kind: dlmf }
verification: "The normalized functions ψₙ(x) checked against 50-digit mpmath for n up to 200: within 2 × 10⁻¹⁴ of the size of ψ. Also tested: H₀ to H₄ against tables; orthonormality by integration; and the mean square width n + ½ (src/numerics/hermite.test.ts)."
---

::widget{name="hermite-explorer"}

## Definition {#definition}

<p class="takeaway">Each is a polynomial of degree n with n real zeros. The first few are 1, 2x, 4x² − 2, 8x³ − 12x.</p>

:::eq dlmf=18.5.13
H_n(x) = n!\sum_{\ell=0}^{\lfloor n/2\rfloor}\frac{(-1)^\ell(2x)^{n-2\ell}}{\ell!\,(n-2\ell)!}
:::

In practice they are built one from the next, using $H_{n+1} = 2xH_n - 2nH_{n-1}$ (the Hermite row of the recurrence table in [DLMF 18.9](dlmf:18.9)). All of them come out of one exponential:

:::eq dlmf=18.12.15
e^{2xz - z^2} = \sum_{n=0}^{\infty}\frac{H_n(x)}{n!}z^n
:::

- **Derivative:** $H_n' = 2nH_{n-1}$ ([DLMF 18.9.25](dlmf:18.9.25)).
- **Orthogonality:** $\int_{-\infty}^{\infty} H_m H_n e^{-x^2}dx = 0$ unless $m = n$, when it is $\sqrt{\pi}\,2^n n!$ ([DLMF 18.3](dlmf:18.3)).
- **Bell-curve derivatives:** the $n$th derivative of $e^{-x^2}$ is $(-1)^n H_n(x)e^{-x^2}$.

## The version with the Gaussian {#functions}

<p class="takeaway">On its own a polynomial runs off to infinity. Multiply by a bell curve and scale, and you get waves that are confined, with n zeros. These are what physics uses.</p>

$$\psi_n(x) = \frac{H_n(x)\,e^{-x^2/2}}{\sqrt{2^n n!\sqrt\pi}}, \qquad \int_{-\infty}^{\infty}\psi_m\psi_n\,dx = \begin{cases}1 & m = n\\ 0 & m \ne n.\end{cases}$$

- **Where they live:** ψₙ oscillates for $|x| < \sqrt{2n+1}$ and dies away outside. The last peak on each side is the highest.
- **Width:** the mean of $x^2$ is $n + \tfrac12$.
- **Their own Fourier transform:** transforming ψₙ gives ψₙ back, times $(-i)^n$. A lens or a long distance performs a Fourier transform on light. That is why a laser spot of this shape grows but does not change shape.
- **Equation:** $\psi'' + (2n + 1 - x^2)\psi = 0$, the quantum harmonic oscillator with energy $(n+\tfrac12)\hbar\omega$ ([DLMF 18.39](dlmf:18.39)).

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[laser-beam|Laser beams]]</b>the spot patterns TEMₘₙ are ψₘ across times ψₙ up. A clean beam is ψ₀, and M² = 2n + 1 measures the rest</li>
<li><b>[[quantum-linear-well|Quantum wells]]</b>a parabolic well has Hermite states and evenly spaced levels, where a linear one has Airy functions</li>
<li><b>[[gauss-quadrature|Gauss quadrature]]</b>the zeros of Hₙ are the best sampling points for an average over a normal distribution</li>
</ul>

## Computing them {#computing}

<details class="maths"><summary>Implementation notes</summary>

$H_n$ overflows quickly: $H_{200}(0)$ is about $10^{217}$. The code never forms it for the graph. It runs the recurrence on the normalized functions,

$$\psi_{n+1} = x\sqrt{\tfrac{2}{n+1}}\,\psi_n - \sqrt{\tfrac{n}{n+1}}\,\psi_{n-1},$$

which stays near 1 in size and is stable upwards for every $x$. For large $|x|$ the starting Gaussian would underflow, so it is carried as a logarithm.

</details>

## Assumptions and range {#range}

- **Two conventions.** This page uses the "physicists'" $H_n$, with weight $e^{-x^2}$. Statisticians use $He_n(x) = 2^{-n/2}H_n(x/\sqrt2)$, with weight $e^{-x^2/2}$ and leading coefficient 1. $H_2 = 4x^2 - 2$, $He_2 = x^2 - 1$.
- **Orders 0 to 60** in the figure.
