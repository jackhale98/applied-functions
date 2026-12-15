---
id: bessel-y
title: Bessel function of the second kind Y_ν
short: Bessel Y_ν
glyph: envelope
type: function
status: checked
summary: "The second solution of Bessel's equation. It is infinite on the axis, so solid cylinders throw it away, but any region with a hole in the middle needs it: pipe walls, annular membranes, coaxial lines. There its partnership with J gives the cross products whose zeros set the modes."
keywords: [Bessel Y, Neumann function, Weber function, Bessel function of the second kind, Y0, Y1, cross product, annulus, coaxial cable, TE11 cut-off, hollow cylinder, Temme, Steed, Wronskian]
relations:
  - { type: related-identity, target: bessel-j, note: "the first solution; together they span every solution of Bessel's equation" }
  - { type: related-identity, target: modified-bessel, note: "K is to I what Y is to J" }
  - { type: uses, target: gamma-function, note: "the Taylor series of 1/Γ keeps Y finite as the order nears an integer" }
references:
  - { label: DLMF 10.2.3, url: "https://dlmf.nist.gov/10.2", kind: dlmf }
  - { label: DLMF 10.5.2, url: "https://dlmf.nist.gov/10.5", kind: dlmf }
  - { label: DLMF 10.7.4, url: "https://dlmf.nist.gov/10.7", kind: dlmf }
  - { label: DLMF 10.8.2, url: "https://dlmf.nist.gov/10.8", kind: dlmf }
  - { label: DLMF 10.17.4, url: "https://dlmf.nist.gov/10.17", kind: dlmf }
  - { label: DLMF 10.21.48, url: "https://dlmf.nist.gov/10.21", kind: dlmf }
  - { label: DLMF 10.21.50, url: "https://dlmf.nist.gov/10.21", kind: dlmf }
  - { label: "N. M. Temme, On the numerical evaluation of the ordinary Bessel function of the second kind, J. Comput. Phys. 21 (1976) 343–350", url: "https://doi.org/10.1016/0021-9991(76)90032-2", kind: other }
  - { label: "A. R. Barnett, D. H. Feng, J. W. Steed & L. J. B. Goldfarb, Coulomb wave functions for all real η and ρ, Comput. Phys. Commun. 8 (1974) 377–395", url: "https://doi.org/10.1016/0010-4655(74)90013-7", kind: other }
  - { label: "Wikipedia: Coaxial cable (single-mode limit)", url: "https://en.wikipedia.org/wiki/Coaxial_cable", kind: wikipedia }
verification: "J, Y, J′ and Y′ checked against 50-digit mpmath at 345 points (ν = 0 … 50, x = 10⁻⁶ … 10⁵): within 2 × 10⁻¹⁴ of the modulus √(J² + Y²) for x ≤ 100, and within 10⁻¹⁴ relative where Y is large (x ≤ 2). Zeros of both annulus cross products agree with mpmath to 10⁻¹³ (33 cases). The Wronskian, recurrence, derivative relations, Bessel's equation, half-order and small-x forms, continuity across the three methods and the expansion of the cross-product zeros are tested (src/numerics/besselY.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov."
---

::widget{name="bessel-y-explorer"}

## What it is {#definition}

<p class="takeaway">Bessel's equation is second order, so it has two independent solutions. J<sub>ν</sub> is the one that stays finite at x = 0. Y<sub>ν</sub> is the other: it oscillates like J, a quarter period behind, but plunges to −∞ at the origin.</p>

:::eq dlmf=10.2.1
x^2 w'' + x w' + (x^2 - \nu^2)\,w = 0
:::

For non-integer order it can be written with $J_{\pm\nu}$:

:::eq dlmf=10.2.3
Y_\nu(x) = \frac{J_\nu(x)\cos\nu\pi - J_{-\nu}(x)}{\sin\nu\pi}
:::

At integer order this is 0/0, and the limit brings in a logarithm. For order zero ([DLMF 10.8.2](dlmf:10.8.2)),

$$Y_0(x) = \frac{2}{\pi}\Bigl(\ln\frac x2 + \gamma\Bigr) J_0(x) + \frac{2}{\pi}\Bigl(\frac{x^2}{4} - \bigl(1 + \tfrac12\bigr)\frac{(x^2/4)^2}{(2!)^2} + \dots\Bigr),$$

so $Y_0 \sim (2/\pi)\ln x$ near zero, while for $\nu > 0$, $Y_\nu \sim -\Gamma(\nu)(x/2)^{-\nu}/\pi$ ([DLMF 10.7.4](dlmf:10.7.4)). For large $x$ both functions become shifted cosines of the same size ([DLMF 10.17.3](dlmf:10.17.3), [DLMF 10.17.4](dlmf:10.17.4)):

$$J_\nu(x) \approx \sqrt{\frac{2}{\pi x}}\cos\omega, \qquad Y_\nu(x) \approx \sqrt{\frac{2}{\pi x}}\sin\omega, \qquad \omega = x - \frac{\nu\pi}{2} - \frac{\pi}{4}.$$

The two are tied together by their Wronskian ([DLMF 10.5.2](dlmf:10.5.2)), which the explorer above checks at every point:

:::eq dlmf=10.5.2
J_{\nu+1}(x)\,Y_\nu(x) - J_\nu(x)\,Y_{\nu+1}(x) = \frac{2}{\pi x}
:::

They share the recurrence and derivative rules of [DLMF 10.6.1](dlmf:10.6.1) and [DLMF 10.6.2](dlmf:10.6.2), with $Y_0' = -Y_1$ ([DLMF 10.6.3](dlmf:10.6.3)). Half orders are elementary: $Y_{1/2}(x) = -\sqrt{2/(\pi x)}\cos x$ ([DLMF 10.16.1](dlmf:10.16.1)).

## When you need it {#when}

<p class="takeaway">Whenever the region does not include the axis. In a solid cylinder, Y is discarded because it is infinite at r = 0. In a tube, a ring or a coaxial cable, r = 0 is not part of the problem, and the solution must be a mix of J and Y to meet the conditions on both the inner and the outer surface.</p>

That is why the [[cylinder-conduction|solid cylinder]] and the [[membrane-vibration|drumhead]] use $J$ alone. Put a hole in the middle, of radius $a$ inside an outer radius $b = ca$, and a mode becomes $R(r) = A\,J_n(kr) + B\,Y_n(kr)$. Asking for zero value on both edges gives two equations for $A$ and $B$. They have a non-zero solution only when the determinant vanishes, which is the **cross product** ([DLMF 10.21.48](dlmf:10.21.48)):

:::eq dlmf=10.21.48
J_n(x)\,Y_n(cx) - Y_n(x)\,J_n(cx) = 0, \qquad x = ka
:::

With zero slope on both edges, every function is replaced by its derivative ([DLMF 10.21.49](dlmf:10.21.49)). The zeros have an expansion in $m$ ([DLMF 10.21.50](dlmf:10.21.50), coefficients [10.21.51](dlmf:10.21.51) and [10.21.52](dlmf:10.21.52)) whose first term is $m\pi/(c-1)$ for zero value and $(m-1)\pi/(c-1)$ for zero slope: a thin wall behaves like a flat slab of thickness $b - a$. With zero slope, $m = 1$ is the uniform mode ($k = 0$) when $n = 0$, and the small first zero, where the expansion does not apply, when $n \ge 1$.

::widget{name="annulus-modes"}

<ul class="keyline">
<li><b>Coaxial cable</b>the TE₁₁ mode (n = 1, zero slope) is the first wave pattern other than the plain TEM wave that can travel down the line; above its cut-off the line is no longer single-mode. Its cut-off wavelength is close to the mean circumference, so k<sub>c</sub> ≈ 2/(a + b). For a 50 Ω air line, with b/a = 2.30, this estimate is 2.0 % low; it is within 3 % up to b/a = 10, but 4 % high by b/a = 20</li>
<li><b>Pipe walls</b>a tube whose inner and outer faces are suddenly held at the same new temperature relaxes as Σ R<sub>m</sub>(r) e<sup>−x<sub>m</sub>² αt/a²</sup>, with n = 0 and zero value on both edges: the same [[separation-of-variables|separation]] as the [[cylinder-conduction|solid cylinder]], with the cross product in place of J₀</li>
<li><b>Annular membranes</b>a ring-shaped membrane clamped on both rims vibrates at frequencies set by the same zeros</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">Not from 10.2.3: near integer order it subtracts two nearly equal numbers and divides by a small sine. Three methods cover the range, each delivering Y at two neighbouring orders μ and μ + 1, and the recurrence then climbs to the order wanted. Climbing is stable for Y, because Y grows with the order.</p>

<details class="maths"><summary>Implementation notes</summary>

- **x ≤ 2: Temme's series.** The order is split as $\nu = n + \mu$ with $|\mu| \le \tfrac12$, and $Y_\mu$, $Y_{\mu+1}$ are summed from Temme's series. The awkward combinations $\bigl(1/\Gamma(1-\mu) - 1/\Gamma(1+\mu)\bigr)/2\mu$ are formed from the [[gamma-function|Taylor series of 1/Γ]] ([DLMF 5.7.1](dlmf:5.7.1)) term by term, so the limit μ → 0 needs no special case and Y at ν = 10⁻⁹ agrees with Y₀.
- **2 < x ≤ 25: Steed's method** (Barnett, Feng, Steed and Goldfarb, 1974). Here $\mu = \nu - n$ with $n = \max(0, \lfloor \nu - x + 1.5 \rfloor)$, so μ stays below about x and the continued fractions converge; for ν ≤ x it is ν itself. A continued fraction for $J_\nu'/J_\nu$ comes from the recurrence and is carried down to order μ; a complex continued fraction gives $(p + iq) = H_\mu^{(1)\prime}/H_\mu^{(1)}$. With the Wronskian these fix $J_\mu$, $Y_\mu$ and their derivatives without any series.
- **x > 25: Hankel's expansion** [DLMF 10.17.3](dlmf:10.17.3)–[10.17.4](dlmf:10.17.4) for orders μ = ν − ⌊ν⌋ and μ + 1, summed until its terms stop shrinking (they are below 10⁻¹⁷ long before that at x = 25).
- **Accuracy.** Within 2 × 10⁻¹⁴ of $\sqrt{J^2 + Y^2}$ up to x = 100. Near a zero of Y, an error relative to Y itself means nothing, so the modulus ([DLMF 10.18.6](dlmf:10.18.6)) is the honest yardstick. Past that the error grows like x × 4 × 10⁻¹⁶. That is not the method: the phase ω of a cosine at x = 10⁵ is only known to the rounding error of x.
- **Overflow.** For high order and tiny x, Y is beyond the largest double (Y₅₀(10⁻⁶) ≈ −2 × 10³⁷⁷); the routine reports −∞ rather than NaN.

</details>

| Range | Method | Max error vs mpmath |
|---|---|---|
| $0 < x \le 2$ | Temme series, then recurrence (10.6.1) | under $10^{-14}$ relative where Y is large; $10^{-14}$ of the modulus near its zeros |
| $2 < x \le 25$ | Steed's continued fractions | under $2 \times 10^{-14}$ of the modulus |
| $25 < x \le 100$ | Hankel expansion (10.17.3–4) | under $2 \times 10^{-14}$ of the modulus |
| cross-product zeros | scan and safeguarded secant | under $10^{-13}$ |

Implemented for real $0 \le \nu \le 50$, $0 < x \le 10^5$. Source: `src/numerics/besselY.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[bessel-j|Bessel J_ν]]</b>the solution that stays finite at the axis</li>
<li><b>[[modified-bessel|Modified I_n, K_n]]</b>K plays Y's part when the solutions decay instead of oscillating, as in the [[annular-fin|annular fin]]</li>
<li><b>[[spherical-bessel|Spherical Bessel]]</b>y<sub>n</sub> is Y at half-integer order</li>
</ul>
