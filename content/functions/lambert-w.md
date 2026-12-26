---
id: lambert-w
title: Lambert W function
short: Lambert W
glyph: lambert-w
type: function
status: checked
summary: "The inverse of w eʷ. It turns equations where the unknown sits both outside and inside an exponential (or a logarithm) into closed forms: pipe friction by Colebrook, a diode with a series resistor, Wien's displacement law. Two real branches meet at x = −1/e, where W is infinitely sensitive."
keywords: [Lambert W, product logarithm, omega function, Wright omega, w e^w = x, W0, W-1, branch point, transcendental equation, Colebrook, diode, Wien displacement, Halley's method]
relations:
  - { type: related-identity, target: exponential-function, note: "W is the inverse of w eʷ, as ln is the inverse of eʷ" }
  - { type: uses, target: root-finding, note: "Halley's and Newton's methods polish the starting values" }
references:
  - { label: DLMF 4.13.1, url: "https://dlmf.nist.gov/4.13", kind: dlmf }
  - { label: DLMF 4.13.4, url: "https://dlmf.nist.gov/4.13", kind: dlmf }
  - { label: DLMF 4.13.9_1, url: "https://dlmf.nist.gov/4.13", kind: dlmf }
  - { label: "Corless, Gonnet, Hare, Jeffrey & Knuth (1996), On the Lambert W function, Adv. Comput. Math. 5, 329–359", url: "https://doi.org/10.1007/BF02124750", kind: text }
  - { label: "Wikipedia: Wien's displacement law", url: "https://en.wikipedia.org/wiki/Wien%27s_displacement_law", kind: wikipedia }
verification: "W₀, W₋₁ and Wright's ω agree with 50-digit mpmath at 58 points, from the branch point to x = 1.7 × 10³⁰⁸ and down to x = −10⁻³⁰⁰ for W₋₁, within a few units in the last place times the conditioning 1/|1 + W|. Given the offset e x + 1 directly, both branches are accurate to 10⁻¹⁵ down to an offset of 10⁻³⁰. Also tested: the special values, w eʷ = x, W(x eˣ) = x, the derivative, the Maclaurin series, the large-x form, ω + ln ω = z, the branch-point offset formed to full precision, and Wien's constant (src/numerics/lambertw.test.ts)."
---

::widget{name="lambert-explorer"}

## What it is {#definition}

<p class="takeaway">W(x) is the number w with w eʷ = x. For x between −1/e and 0 there are two such numbers, so W has two real branches. They join at the branch point x = −1/e, w = −1.</p>

:::eq dlmf=4.13.1
W(x)\,e^{W(x)} = x
:::

The function $w e^w$ falls to its minimum $-1/e$ at $w = -1$ and rises on either side. Inverting the right-hand part gives the principal branch $W_0(x) \ge -1$ for $x \ge -1/e$; inverting the left-hand part gives $W_{-1}(x) \le -1$ for $-1/e \le x < 0$. Special values ([DLMF 4.13.2](dlmf:4.13.2)) are $W_0(0) = 0$, $W_0(e) = 1$ and $W_0(-1/e) = W_{-1}(-1/e) = -1$; $W_0(1) = 0.567143\ldots$ is the "omega constant".

Differentiating the definition ([DLMF 4.13.4](dlmf:4.13.4)),

$$\frac{dW}{dx} = \frac{W}{x\,(1 + W)},$$

which is infinite at the branch point: there a tiny change in $x$ makes a large change in $W$. Near zero, $W_0(x) = x - x^2 + \tfrac32 x^3 - \dots$ ([DLMF 4.13.5](dlmf:4.13.5), for $|x| < 1/e$), and for large $x$, $W_0(x) \approx \ln x - \ln\ln x$ ([DLMF 4.13.10](dlmf:4.13.10)).

Many problems arrive as $W(e^z)$ for large $z$, which overflows if computed literally. Wright's omega function $\omega(z) = W_0(e^z)$ solves

:::eq dlmf=4.13.1_2
\omega(z) + \ln \omega(z) = z
:::

directly, so $e^z$ is never formed.

## Where it comes from {#uses-intro}

<p class="takeaway">Whenever the unknown appears both outside and inside an exponential, as in x = a + b·e<sup>c x</sup>, or inside and outside a logarithm. Rearranging into the form y eʸ = (known) hands the problem to W.</p>

<ul class="keyline">
<li><b>[[colebrook-friction|Pipe friction]]</b>Colebrook's equation 1/√f = −2 log₁₀(ε/3.7D + 2.51/(Re√f)) has f on both sides; ω gives f in one step, with no overflow even for rough pipes at high Reynolds number</li>
<li><b>[[diode-resistor|A diode with a series resistor]]</b>the current sets the resistor's drop, which sets the diode's exponential, which sets the current: I = (nV<sub>T</sub>/R) ω(z) − I<sub>s</sub></li>
<li><b>[[thermal-radiation-bands|Wien's displacement law]]</b>the peak of black-body radiation per unit wavelength solves x = 5(1 − e<sup>−x</sup>), so x = 5 + W₀(−5e<sup>−5</sup>) = 4.965114…, and λ<sub>max</sub>T = hc/(k<sub>B</sub>x) = 2.8978 × 10⁻³ m·K</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">A good starting value from a series, then two or three steps of Halley's method. The branch point and the far tails get special care, because there the obvious formulas lose all their digits.</p>

<details class="maths"><summary>Implementation notes</summary>

- **Near the branch point:** with $p = \pm\sqrt{2(ex + 1)}$ ($+$ for $W_0$, $-$ for $W_{-1}$), $W = -1 + p - \tfrac13 p^2 + \tfrac{11}{72}p^3 - \tfrac{43}{540}p^4 + \dots$ ([DLMF 4.13.9_1](dlmf:4.13.9_1) gives it for $W_0$, coefficients [DLMF 4.13.9_2](dlmf:4.13.9_2); taking $-p$ gives $W_{-1}$, as in Corless et al. (1996). Continued to $p^{10}$ by series reversion). Within $ex + 1 < 10^{-3}$ the series alone is accurate to rounding.
- **The distance $ex + 1$ itself** would be ruined by rounding if formed naively: at $x = -0.36787944117144$ the plain $e x + 1$ is 0.4 % wrong. Here $1/e$ is split into two doubles and $e\,((x + 1/e_\text{hi}) + 1/e_\text{lo})$ is exact to rounding. When the offset is known directly (as in many physical problems), pass it instead of $x$. Below about $10^{-16}$ that is the only way, because neighbouring doubles near $-1/e$ are $5.6\times10^{-17}$ apart. The explorer's slider passes its offset this way for $ex + 1 < 10^{-3}$.
- **Elsewhere:** Halley's method on $w e^w - x$, which triples the number of correct digits per step.
- **Large $x$, and $W_{-1}$ for $ex + 1 \ge 0.5$ (that is, $-0.184 < x < 0$):** Newton's method on $w + \ln|w| = \ln|x|$, which avoids $e^w$ entirely ([DLMF 4.13.11](dlmf:4.13.11) gives the starting value for $W_{-1}$ near $0^-$).
- **Accuracy:** a few units in the last place, times the conditioning $1/|1 + W|$. Near the branch point that factor is large, and no method can do better from $x$ alone.

</details>

| Range | Method | Error vs mpmath |
|---|---|---|
| $ex + 1 < 10^{-3}$ | branch-point series (4.13.9_1) | rounding, times $1/\lvert 1+W\rvert$ |
| $W_0$ with $x \le 10^3$; $W_{-1}$ with $10^{-3} \le ex + 1 < 0.5$ | Halley's method | a few units in the last place |
| $W_0$ with $x > 10^3$; $W_{-1}$ with $ex + 1 \ge 0.5$ | Newton on $w + \ln\lvert w\rvert = \ln\lvert x\rvert$ | a few units in the last place |

Implemented for real $x \ge -1/e$ ($W_0$), $-1/e \le x < 0$ ($W_{-1}$), and any real $z$ for $\omega(z)$. Source: `src/numerics/lambertw.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[exponential-function|The exponential function]]</b>W undoes w eʷ the way ln undoes eʷ</li>
<li><b>[[root-finding|Root finding]]</b>Halley and Newton iterations, with W's starting values</li>
<li><b>[[exponential-integral|Exponential integral E₁]]</b>the function behind line sources and pumped wells</li>
</ul>
