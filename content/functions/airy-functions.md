---
id: airy-functions
title: Airy functions Ai and Bi
short: Airy functions
glyph: airy
type: function
status: checked
summary: "The solutions of w″ = x w: oscillating on one side of x = 0 and exponential on the other. They describe any wave at the edge of where it can go, such as the light at a rainbow or a quantum particle on a sloping potential, and also a column bending under its own weight."
keywords: [Airy function, Ai, Bi, Airy equation, turning point, caustic, rainbow, supernumerary, triangular well, linear potential, self-buckling, Greenhill, Stokes equation, zeros of Ai]
relations:
  - { type: related-identity, target: bessel-j, note: "Ai(−x) and Bi(−x) are combinations of J_{±1/3} (DLMF 9.6.6, 9.6.8)" }
  - { type: related-identity, target: modified-bessel, note: "Ai(x) = π⁻¹√(x/3) K_{1/3}(ζ) for x > 0 (DLMF 9.6.2)" }
  - { type: related-identity, target: bessel-y, note: "computed here from J and Y of order 1/3 and 2/3 for x < −2" }
  - { type: related-identity, target: fresnel-integrals, note: "both are integrals of an oscillating exponential: a cubic phase for Airy, a quadratic one for Fresnel" }
references:
  - { label: DLMF 9.2.1, url: "https://dlmf.nist.gov/9.2", kind: dlmf }
  - { label: DLMF 9.4.1, url: "https://dlmf.nist.gov/9.4", kind: dlmf }
  - { label: DLMF 9.6.2, url: "https://dlmf.nist.gov/9.6", kind: dlmf }
  - { label: DLMF 9.7.5, url: "https://dlmf.nist.gov/9.7", kind: dlmf }
  - { label: DLMF 9.9.6, url: "https://dlmf.nist.gov/9.9", kind: dlmf }
verification: "Ai, Ai′, Bi and Bi′ agree with 50-digit mpmath within 4 × 10⁻¹⁵ times max(1, ζ) at 340 points from x = −2800 to 103 (relative for x > 0; relative to the local amplitude √(Ai² + Bi²) for x < 0, where the functions pass through zero). The functions' own condition number is about 3ζ/2, with ζ = ⅔|x|^{3/2}. The scaled forms e^ζAi and e^{−ζ}Bi agree to 4 × 10⁻¹⁵ relative at 214 tested points up to x = 10⁵ (an independent dense scan found up to 5 × 10⁻¹⁵ for e^{−ζ}Bi near x = 8–10, where the series is multiplied by e^{−ζ} with ζ ≈ 20). The first 20 zeros of Ai, Ai′ and Bi, and the 100th and 1000th, agree to 2 × 10⁻¹⁵. Also tested: Ai(0), Ai′(0), Bi(0), Bi′(0), the Wronskian 1/π, the u_k coefficients, continuity where the methods meet, and that the Maclaurin series satisfy Airy's equation (by central differences; src/numerics/airy.test.ts)."
---

::widget{name="airy-explorer"}

## What they are {#definition}

<p class="takeaway">Ai and Bi are the two standard solutions of the simplest equation with a turning point. Where x is negative they oscillate; where x is positive Ai dies away and Bi blows up.</p>

:::eq dlmf=9.2.1
\frac{d^2w}{dx^2} = x\,w
:::

For $x < 0$ the equation looks like $w'' + |x|w = 0$, an oscillator whose frequency rises with $|x|$, so both solutions wiggle faster and faster with shrinking amplitude. For $x > 0$ it is $w'' = |x|w$, whose solutions grow or decay exponentially. $\mathrm{Ai}$ is the one that decays. $\mathrm{Bi}$ is a second solution, chosen to have the same amplitude as $\mathrm{Ai}$ on the oscillating side. Their values at zero are $\mathrm{Ai}(0) = 0.35503$ and $\mathrm{Bi}(0) = 0.61493$ ([DLMF 9.2.3](dlmf:9.2.3), [9.2.5](dlmf:9.2.5)), and their Wronskian is $\mathrm{Ai}\,\mathrm{Bi}' - \mathrm{Ai}'\mathrm{Bi} = 1/\pi$ ([DLMF 9.2.7](dlmf:9.2.7)).

Airy met the function as an integral, in his theory of the rainbow:

:::eq dlmf=9.5.1
\mathrm{Ai}(x) = \frac{1}{\pi}\int_0^\infty \cos\!\left(\tfrac13 t^3 + x t\right) dt
:::

A cubic phase like this appears wherever two rays of a wave merge and vanish, at a caustic. Far from $x = 0$ both functions take simple forms, with $\zeta = \tfrac23|x|^{3/2}$ ([DLMF 9.7.5](dlmf:9.7.5), [9.7.9](dlmf:9.7.9)):

$$\mathrm{Ai}(x) \approx \frac{e^{-\zeta}}{2\sqrt\pi\,x^{1/4}}\ (x \to +\infty), \qquad \mathrm{Ai}(-x) \approx \frac{\cos(\zeta - \pi/4)}{\sqrt\pi\,x^{1/4}}\ (x \to +\infty).$$

## Zeros {#zeros}

<p class="takeaway">Ai has infinitely many zeros, all on the negative axis: −2.338, −4.088, −5.521, … In physics they are energy levels; in optics, the dark bands between supernumerary arcs.</p>

For large $k$ the $k$-th zero is close to $-[\tfrac38\pi(4k - 1)]^{2/3}$ ([DLMF 9.9.6](dlmf:9.9.6), with the correction series [9.9.18](dlmf:9.9.18)). The zeros of $\mathrm{Ai}'$, $a'_k = -1.0188, -3.2482, -4.8201, \dots$, mark the maxima of $\mathrm{Ai}^2$: the bright bands of a rainbow.

## Where they come from {#uses-intro}

<p class="takeaway">A linear coefficient in a second-order equation: a force that grows steadily with distance, a load that grows steadily down a column, a phase that bends cubically across a wavefront.</p>

<ul class="keyline">
<li><b>[[rainbow|The rainbow]]</b>light just inside the geometric rainbow angle follows Ai²: the bright bow, then fainter supernumerary arcs, set by the size of the drops</li>
<li><b>[[quantum-linear-well|Particle in a linear well]]</b>neutrons bouncing on a mirror in Earth's gravity and electrons pressed against a transistor's gate oxide: the energy levels are the zeros of Ai</li>
<li><b>[[self-buckling-column|Column under its own weight]]</b>the compression grows linearly down a standing pole, so its buckling equation is Airy's; Greenhill's critical height comes from √3 Ai + Bi = 0</li>
<li><b>[[ship-wake|A ship's wake]]</b>the crests along the edge of the 19.47° wedge, where two families of waves merge</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">Taylor series near zero, modified Bessel functions of order 1/3 for the decaying side, ordinary Bessel functions for the oscillating side, and the asymptotic series for large positive x.</p>

<details class="maths"><summary>Implementation notes</summary>

- **$-2 \le x \le 1$: Maclaurin series** ([DLMF 9.4.1](dlmf:9.4.1)–[9.4.4](dlmf:9.4.4)). Here the terms never grow much beyond the sum, so little is lost to cancellation. For $\mathrm{Bi}$ with $0 \le x \le 10$ every term is positive, so the series is accurate however large $\mathrm{Bi}$ becomes.
- **$x > 1$: $\mathrm{Ai}$ from $K_{1/3}$ and $K_{2/3}$** ([DLMF 9.6.2](dlmf:9.6.2), [9.6.3](dlmf:9.6.3)): Temme's series below $\zeta = 2$, the Thompson–Barnett continued fraction above. Both give $e^\zeta K$, so the scaled $e^\zeta\mathrm{Ai}$ never underflows.
- **$x > 10$: $\mathrm{Bi}$ from the asymptotic series** ([DLMF 9.7.7](dlmf:9.7.7)). With $\zeta > 21$ its smallest term is below $10^{-18}$.
- **$x < -2$: from $J$ and $Y$ of order 1/3 and 2/3** ([DLMF 9.6.6](dlmf:9.6.6)–[9.6.9](dlmf:9.6.9), with $J_{-\nu} = J_\nu\cos\nu\pi - Y_\nu\sin\nu\pi$), using the Bessel code of the [[bessel-y|Y<sub>ν</sub> page]].
- **Zeros:** start from the asymptotic forms [DLMF 9.9.6](dlmf:9.9.6), [9.9.8](dlmf:9.9.8) and [9.9.10](dlmf:9.9.10), then polish them with Newton's method. Airy's equation supplies the second derivative $x\,\mathrm{Ai}$. Two to six steps suffice.
- **Conditioning:** a one-unit rounding of $x$ moves $e^{\pm\zeta}$, or the phase $\zeta$, by about $\tfrac32\zeta$ units (the condition number $x\,\mathrm{Ai}'/\mathrm{Ai} \approx -\tfrac32\zeta$). No method can do better from $x$ alone, so the error bound grows like $\zeta$ for large $|x|$.

</details>

| Range | Method | Error vs mpmath |
|---|---|---|
| $-2 \le x \le 1$ | Maclaurin series (9.4.1–9.4.4) | under $4 \times 10^{-15}$ |
| $x > 1$ | $\mathrm{Ai}$: $K_{1/3}, K_{2/3}$ (9.6.2–9.6.3); $\mathrm{Bi}$: series to 10, then 9.7.7 | under $4 \times 10^{-15}\,\zeta$ relative; scaled forms about $5 \times 10^{-15}$ |
| $x < -2$ | $J_{1/3}, Y_{1/3}, J_{2/3}, Y_{2/3}$ (9.6.6–9.6.9) | under $4 \times 10^{-15}\,\zeta$ of the local amplitude |

Implemented for real $-2800 \le x$ (up to $x \approx 104$ before $\mathrm{Ai}$ underflows and $\mathrm{Bi}$ overflows; the scaled forms go on). Source: `src/numerics/airy.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[bessel-j|Bessel J]]</b>on the oscillating side Ai and Bi are Bessel functions of order ±1/3 in the variable ζ = ⅔|x|<sup>3/2</sup></li>
<li><b>[[modified-bessel|Modified Bessel]]</b>on the decaying side, Ai is π⁻¹√(x/3) K<sub>1/3</sub>(ζ)</li>
<li><b>[[fresnel-integrals|Fresnel integrals]]</b>the integral of a wave with a quadratic phase (diffraction at an edge); Airy's has a cubic phase (a caustic)</li>
<li><b>[[pearcey-integral|Pearcey's integral]]</b>the next in the family: three rays merging at a cusp instead of two along an edge</li>
</ul>
