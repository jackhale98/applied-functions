---
id: bessel-j
title: Bessel function of the first kind J_ν
short: Bessel J_ν
type: function
status: checked
summary: The solution of Bessel's equation that stays finite at the origin. The radial shape of waves, vibrations and diffusion in anything round.
keywords: [Bessel, cylinder functions, J0, J1, zeros, Fourier–Bessel, cylindrical harmonics, drum modes]
relations:
  - { type: uses, target: gamma-function, note: power-series normalisation }
  - { type: related-identity, target: bessel-y }
  - { type: related-identity, target: modified-bessel }
  - { type: generalization-of, target: spherical-bessel, note: half-integer order }
  - { type: analogous-to, target: fourier-series }
references:
  - { label: DLMF 10.2.1, url: "https://dlmf.nist.gov/10.2", kind: dlmf }
  - { label: DLMF 10.2.2, url: "https://dlmf.nist.gov/10.2", kind: dlmf }
  - { label: DLMF 10.6.1, url: "https://dlmf.nist.gov/10.6", kind: dlmf }
  - { label: DLMF 10.7.3, url: "https://dlmf.nist.gov/10.7", kind: dlmf }
  - { label: DLMF 10.7.8, url: "https://dlmf.nist.gov/10.7", kind: dlmf }
  - { label: DLMF 10.9.2, url: "https://dlmf.nist.gov/10.9", kind: dlmf }
  - { label: DLMF 10.14.1, url: "https://dlmf.nist.gov/10.14", kind: dlmf }
  - { label: DLMF 10.17.3, url: "https://dlmf.nist.gov/10.17", kind: dlmf }
  - { label: DLMF 10.21.19, url: "https://dlmf.nist.gov/10.21", kind: dlmf }
  - { label: DLMF 10.22.37, url: "https://dlmf.nist.gov/10.22", kind: dlmf }
verification: Values, derivatives and zeros checked against mpmath at 40 digits (max abs error 1.3e-12 for 0 ≤ ν ≤ 11, 0 ≤ x ≤ 5000). Recurrence, bound, small-x limit, interlacing and orthogonality checked numerically in src/numerics/special.test.ts. DLMF equation numbers confirmed against dlmf.nist.gov when written.
---

::widget{name="bessel-explorer"}

## Definition {#definition}

:::eq dlmf=10.2.1
x^2\frac{d^2w}{dx^2} + x\frac{dw}{dx} + (x^2 - \nu^2)\,w = 0
:::

Bessel's equation is what [[separation-of-variables]] leaves for the radial part whenever a Laplacian is written in polar or cylindrical coordinates. The order $\nu$ is set by the angular dependence $\cos\nu\phi$; axisymmetric problems such as [[cylinder-conduction|a cooling bar]] have $\nu = 0$.

:::eq dlmf=10.2.2
J_\nu(x) = \left(\tfrac12 x\right)^{\nu}\sum_{k=0}^{\infty}\frac{(-1)^k\left(\tfrac14 x^2\right)^k}{k!\,\Gamma(\nu+k+1)}
:::

The series converges for every $x$, and the [[gamma-function]] lets $\nu$ be any real number, not just an integer. It is the definition, and for $x \le 12$ it is also how this library computes $J_\nu$.

:::eq dlmf=10.9.2
J_n(x) = \frac{1}{\pi}\int_0^{\pi}\cos(x\sin\theta - n\theta)\,d\theta, \qquad n \in \mathbb{Z}
:::

Bessel's integral reads $J_n$ as the average of a phase-modulated cosine, which is why $J_n(\beta)$ gives the sideband amplitudes of an FM signal. For non-integer $\nu$, Schläfli's form ([DLMF 10.9.6](dlmf:10.9.6)) adds a correction integral.

**Values here.** For real $\nu \ge 0$ and real $x \ge 0$, $J_\nu(x)$ is real and $|J_\nu(x)| \le 1$ ([DLMF 10.14.1](dlmf:10.14.1)). $J_0(0) = 1$ and $J_\nu(0) = 0$ for $\nu > 0$. For non-integer $\nu$ there is a branch point at $x = 0$, so this library evaluates only $x \ge 0$.

## Properties {#properties}

**Recurrence and derivatives.**

:::eq dlmf=10.6.1
J_{\nu-1}(x) + J_{\nu+1}(x) = \frac{2\nu}{x}J_\nu(x), \qquad J_{\nu-1}(x) - J_{\nu+1}(x) = 2J_\nu'(x)
:::

with $J_0' = -J_1$ ([DLMF 10.6.3](dlmf:10.6.3)). The first relation steps between orders. Stepping upwards is numerically stable only while $\nu < x$, which is why the large-$x$ branch here can use it.

**Near the origin.** $J_\nu(x) \sim (\tfrac12 x)^\nu/\Gamma(\nu+1)$ as $x \to 0$ ([DLMF 10.7.3](dlmf:10.7.3)). Higher orders start flatter and stay near zero until $x$ approaches $\nu$; physically, modes with many angular nodes do not reach the centre.

**Far from the origin.**

:::eq dlmf=10.7.8
J_\nu(x) = \sqrt{\frac{2}{\pi x}}\Big(\cos\big(x - \tfrac12\nu\pi - \tfrac14\pi\big) + o(1)\Big), \qquad x \to \infty
:::

A cosine whose amplitude falls like $x^{-1/2}$, so the energy spread around a circle of circumference proportional to $x$ stays constant. The full Hankel expansion ([DLMF 10.17.3](dlmf:10.17.3)) adds corrections in $1/x$.

## Zeros {#zeros}

For $\nu \ge 0$, $J_\nu$ has infinitely many positive zeros $j_{\nu,1} < j_{\nu,2} < \cdots$, spaced by nearly $\pi$ for large $m$. They set the allowed modes whenever a boundary condition fixes $J_\nu = 0$: the cooling rates of a quenched bar, the pitches of a [[membrane-vibration|drum]], the cut-off frequencies of a waveguide. Zeros of $J_\nu$ and $J_{\nu+1}$ interlace ([DLMF 10.21.2](dlmf:10.21.2)).

:::eq dlmf=10.21.19
\begin{gathered} j_{\nu,m} \sim a - \frac{\mu-1}{8a} - \frac{4(\mu-1)(7\mu-31)}{3(8a)^3} - \cdots \\ \mu = 4\nu^2,\quad a = \big(m + \tfrac{\nu}{2} - \tfrac14\big)\pi \end{gathered}
:::

McMahon's expansion is asymptotic in $m$: off by about 0.002 for $j_{0,1}$, but by 0.17 for $j_{10,1}$, because it assumes $m$ is large compared with $\nu$.

::widget{name="bessel-zeros"}

## Orthogonality {#orthogonality}

:::eq dlmf=10.22.37
\int_0^1 t\,J_\nu(j_{\nu,\ell}t)\,J_\nu(j_{\nu,m}t)\,dt = \tfrac12\big(J_\nu'(j_{\nu,\ell})\big)^2\,\delta_{\ell,m}
:::

Rescaled to fit the unit interval, different modes are [[orthogonality|orthogonal]] with weight $t$, the circumference factor of a disc. This is what makes Fourier–Bessel expansions work: each coefficient is a single integral, which is how the cylinder model gets $2/(\lambda_n J_1(\lambda_n))$.

::widget{name="bessel-orthogonality"}

## Numerical evaluation {#numerics}

| Region | Method | Max abs. error vs mpmath |
|---|---|---|
| $x = 0$ | exact limit (10.7.3) | 0 |
| $0 < x \le 12$ | power series (10.2.2), Lanczos $\Gamma$ | $6 \times 10^{-13}$ |
| $x > 12$ | Hankel (10.17.3) for $J_\mu$, $J_{\mu+1}$, $\mu = \nu - \lfloor\nu\rfloor$, then upward recurrence (10.6.1) | $1.3 \times 10^{-12}$ |
| zeros | sign scan and safeguarded Newton; McMahon seeds for $\nu = 0$ | $7 \times 10^{-13}$ |

Implemented domain: real $0 \le \nu \le 11$, real $x \ge 0$. Not implemented: negative order, complex argument, and large order with moderate argument (which needs the uniform expansions of [DLMF §10.20](https://dlmf.nist.gov/10.20)). Source: `src/numerics/special.ts`; tests: `src/numerics/special.test.ts`.

## Related functions {#related}

- [[bessel-y|Bessel Y_ν]]: the second solution, singular at $x = 0$; needed for hollow cylinders.
- [[modified-bessel|Modified Bessel I_ν, K_ν]]: non-oscillating relatives for fins and plates.
- [[kelvin-functions|Kelvin functions]]: $J_\nu$ of complex argument, for [[skin-effect|skin effect]] in wires.
- [[spherical-bessel|Spherical Bessel j_n]]: half-integer orders, for spheres.
