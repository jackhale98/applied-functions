---
id: spherical-bessel
title: Spherical Bessel functions j_n and y_n
short: Spherical Bessel j_n
glyph: sinc
type: function
status: checked
summary: "Radial solutions inside spheres: j₀ = sin x / x shapes every radially symmetric mode of a cooling ball. Elementary functions in disguise, but computing them for high order needs the recurrence run the right way."
keywords: [spherical Bessel, j_n, y_n, sin x / x, sinc, half-integer order, sphere, spherical cavity, Miller algorithm, recurrence, partial waves, Rayleigh expansion]
relations:
  - { type: special-case-of, target: bessel-j, note: half-integer order }
  - { type: uses, target: root-finding, note: zeros }
references:
  - { label: DLMF 10.47.3, url: "https://dlmf.nist.gov/10.47", kind: dlmf }
  - { label: DLMF 10.49.3, url: "https://dlmf.nist.gov/10.49", kind: dlmf }
  - { label: DLMF 10.51.1, url: "https://dlmf.nist.gov/10.51", kind: dlmf }
  - { label: DLMF 10.60.12, url: "https://dlmf.nist.gov/10.60", kind: dlmf }
verification: j_n and y_n checked against 50-digit mpmath values to 1e-14 relative at sample points with 0 ≤ n ≤ 100 and 1e-6 ≤ x ≤ 1000, through every method (near a zero only the absolute error stays that small); against the library's own Bessel J at half-integer order; the recurrence, the differential equation, the derivative formula, the sum rule and the Wronskian; zeros to 1e-15. The instability of the upward recurrence is measured (src/numerics/spherical.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="sph-bessel-explorer"}

## What they are {#definition}

<p class="takeaway">Separate the wave or heat equation in a sphere and the radial part satisfies this equation. Its solutions are ordinary Bessel functions of half-integer order, rescaled, and every one of them is built from sin x and cos x.</p>

:::eq dlmf=10.47.1
x^2 w'' + 2x\,w' + \big(x^2 - n(n+1)\big)\,w = 0
:::

:::eq dlmf=10.47.3
\mathsf{j}_n(x) = \sqrt{\frac{\pi}{2x}}\,J_{n+\frac12}(x)
:::

The first two are $\mathsf{j}_0 = \sin x / x$ and $\mathsf{j}_1 = \sin x / x^2 - \cos x / x$ ([DLMF 10.49.3](dlmf:10.49.3)). The second solution $\mathsf{y}_n$ ([DLMF 10.49.5](dlmf:10.49.5)) is infinite at the centre, so a solid sphere uses $\mathsf{j}_n$ only; a hollow sphere needs both. A plane wave can be written as a sum of $(2n+1)\,i^n\mathsf{j}_n(x)P_n(\cos\alpha)$ terms ([DLMF 10.60.7](dlmf:10.60.7)), which is why these functions appear wherever waves meet a round object.

## Zeros {#zeros}

<p class="takeaway">j₀ vanishes at x = π, 2π, 3π, …, which is why a sphere's cooling modes are so simple. Higher orders have no such formula: the zeros of j₁ solve tan x = x.</p>

The derivative follows from the functions themselves, $\mathsf{j}_n' = \mathsf{j}_{n-1} - \frac{n+1}{x}\mathsf{j}_n$ ([DLMF 10.51.2](dlmf:10.51.2)). The explorer finds zeros by scanning for sign changes and polishing with Newton's method inside the bracket.

## Which way to run the recurrence {#recurrence}

<p class="takeaway">Neighbouring orders are linked by a three-term recurrence. Run upward, it is exact on paper, but once n passes x rounding errors start growing like the second solution y<sub>n</sub> and swamp j<sub>n</sub> some orders later. Run downward, the same formula is stable.</p>

:::eq dlmf=10.51.1
\mathsf{j}_{n-1}(x) + \mathsf{j}_{n+1}(x) = \frac{2n+1}{x}\,\mathsf{j}_n(x)
:::

Upward from $\mathsf{j}_0$ and $\mathsf{j}_1$ at $x = 5$, the recurrence gives $\mathsf{j}_{20}(5)$ wrong by a factor of thousands, and with the wrong sign. The right-hand plot in the explorer shows the error starting to grow at $n \approx x$; the curves visibly part some orders later (the error passes 1 % at $n = 17$ for $x = 5$, and at $n = 38$ for $x = 20$).

<details class="maths"><summary>How it is computed here</summary>

- **Small x** (x² up to about (n + 3/2)/2): the power series [DLMF 10.53.1](dlmf:10.53.1).
- **n below x:** upward recurrence from the elementary forms of $\mathsf{j}_0$ and $\mathsf{j}_1$.
- **Otherwise, Miller's method:** start well above n with arbitrary values, recur downward (rescaling if the numbers grow large), then fix the scale with the sum rule $\sum_{k\ge0}(2k+1)\,\mathsf{j}_k(x)^2 = 1$ ([DLMF 10.60.12](dlmf:10.60.12)) and the sign from $\mathsf{j}_0$ or $\mathsf{j}_1$. The sum rule never divides by a value near zero, unlike scaling by $\mathsf{j}_0$ alone.
- **y<sub>n</sub>** grows with n, so for it the upward recurrence is stable everywhere.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[sphere-conduction|Cooling a sphere]]</b>j₀ is the shape of every radially symmetric mode</li>
<li><b>Acoustics</b>sound in a spherical cavity, radiation from a pulsating sphere</li>
<li><b>Scattering</b>a plane wave written as a sum of spherical waves</li>
<li><b>[[bessel-j|Bessel J]]</b>the same functions at half-integer order</li>
</ul>
