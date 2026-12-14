---
id: bessel-j
title: Bessel function of the first kind J_ν
short: Bessel J_ν
glyph: j0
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
verification: Values and zeros checked against mpmath at 40 digits (max abs error under 2e-12 for 0 ≤ ν ≤ 11, 0 ≤ x ≤ 5000; derivatives for ν ≤ 10). Recurrence, bound, small-x limit, interlacing and orthogonality checked numerically in src/numerics/special.test.ts. DLMF equation numbers confirmed against dlmf.nist.gov when written.
---
::widget{name="bessel-explorer"}

## What it is {#definition}

<p class="takeaway">The radial shape of anything round that vibrates or diffuses. It starts like x<sup>ν</sup> and ends as a cosine fading like 1/√x. Turn on the overlays above to see both.</p>

:::eq dlmf=10.2.1
x^2 w'' + x w' + (x^2 - \nu^2)\,w = 0
:::

:::eq dlmf=10.2.2
J_\nu(x) = \left(\tfrac12 x\right)^{\nu}\sum_{k=0}^{\infty}\frac{(-1)^k\left(\tfrac14 x^2\right)^k}{k!\,\Gamma(\nu+k+1)}
:::

<details class="maths"><summary>More properties</summary>

- **Where the equation comes from.** [[separation-of-variables|Separating variables]] in polar or cylindrical coordinates; ν is set by the angular dependence $\cos\nu\phi$.
- **Bessel's integral** ([DLMF 10.9.2](dlmf:10.9.2)): $J_n(x) = \frac1\pi\int_0^\pi\cos(x\sin\theta - n\theta)\,d\theta$ — why $J_n(\beta)$ gives FM sideband amplitudes. Non-integer ν: Schläfli's form ([DLMF 10.9.6](dlmf:10.9.6)).
- **Recurrence** ([DLMF 10.6.1](dlmf:10.6.1)): $J_{\nu-1} + J_{\nu+1} = (2\nu/x)J_\nu$, and $J_0' = -J_1$ ([DLMF 10.6.3](dlmf:10.6.3)).
- **Near zero** ([DLMF 10.7.3](dlmf:10.7.3)): $J_\nu(x) \sim (x/2)^\nu/\Gamma(\nu+1)$. **Far out** ([DLMF 10.7.8](dlmf:10.7.8)): $J_\nu(x) \approx \sqrt{2/\pi x}\,\cos(x - \nu\pi/2 - \pi/4)$; corrections in [DLMF 10.17.3](dlmf:10.17.3).
- **Bound** ([DLMF 10.14.1](dlmf:10.14.1)): $|J_\nu(x)| \le 1$ for $\nu \ge 0$, real $x$.

</details>

## Zeros {#zeros}

<p class="takeaway">The zeros set the allowed modes: cooling rates of a [[cylinder-conduction|bar]], pitches of a [[membrane-vibration|drum]], TM cut-offs of a round waveguide (TE modes use the zeros of J′). They end up spaced by π.</p>

::widget{name="bessel-zeros"}

<details class="maths"><summary>McMahon's approximation</summary>

:::eq dlmf=10.21.19
j_{\nu,m} \sim a - \frac{\mu-1}{8a} - \frac{4(\mu-1)(7\mu-31)}{3(8a)^3} - \cdots,\quad \mu = 4\nu^2,\ a = \big(m + \tfrac{\nu}{2} - \tfrac14\big)\pi
:::

Asymptotic in $m$: good for later zeros, poor for the first zeros of high orders. Zeros of $J_\nu$ and $J_{\nu+1}$ interlace ([DLMF 10.21.2](dlmf:10.21.2)).

</details>

## Orthogonality {#orthogonality}

<p class="takeaway">Different modes cancel when multiplied and integrated with weight t: the blue and red areas below are equal. That is what lets a temperature or a vibration be split into modes.</p>

:::eq dlmf=10.22.37
\int_0^1 t\,J_\nu(j_{\nu,\ell}t)\,J_\nu(j_{\nu,m}t)\,dt = \tfrac12\big(J_\nu'(j_{\nu,\ell})\big)^2\,\delta_{\ell,m}
:::

::widget{name="bessel-orthogonality"}

## How it is computed {#numerics}

| Range | Method | Max error vs mpmath |
|---|---|---|
| $0 < x \le 12$ | power series (10.2.2) | under $7 \times 10^{-13}$ |
| $x > 12$ | Hankel expansion (10.17.3), then recurrence (10.6.1) | under $2 \times 10^{-12}$ |
| zeros | bracketing and Newton | under $10^{-12}$ |

Implemented for real $0 \le \nu \le 11$, $x \ge 0$; derivatives, which need $J_{\nu+1}$, and the explorer go to $\nu = 10$. Source: `src/numerics/special.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[bessel-y|Bessel Y_ν]]</b>second solution, infinite at 0</li>
<li><b>[[modified-bessel|Modified I_ν, K_ν]]</b>non-oscillating; fins, plates</li>
<li><b>[[kelvin-functions|Kelvin functions]]</b>complex argument; [[skin-effect|skin effect]]</li>
<li><b>[[spherical-bessel|Spherical j_n]]</b>half-integer order; spheres</li>
</ul>
