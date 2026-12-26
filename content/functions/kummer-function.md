---
id: kummer-function
title: Kummer's function M(a, b, x)
short: Kummer (confluent hypergeometric)
glyph: kummer
type: function
status: checked
summary: "The general solution behind many others. Choose a and b and it becomes the exponential, the error function, the incomplete gamma function, or a Hermite or Laguerre polynomial. It also solves problems that none of those can, such as the temperature in laminar pipe flow."
keywords: [Kummer function, confluent hypergeometric function, 1F1, hypergeometric, Laguerre polynomials, Whittaker function, Tricomi, U(a b x), Kummer's equation, Kummer transformation, parabolic cylinder function, hyp1f1]
relations:
  - { type: generalization-of, target: exponential-function, note: "M(a, a, x) = eˣ (DLMF 13.6.1)" }
  - { type: generalization-of, target: incomplete-gamma, note: "γ(a, x) = xᵃ M(a, a + 1, −x)/a (DLMF 13.6.5)" }
  - { type: generalization-of, target: error-function, note: "erf x = (2x/√π) M(½, 3/2, −x²)" }
references:
  - { label: DLMF 13.2.2, url: "https://dlmf.nist.gov/13.2", kind: dlmf }
  - { label: DLMF 13.2.39, url: "https://dlmf.nist.gov/13.2", kind: dlmf }
  - { label: DLMF 13.6.19, url: "https://dlmf.nist.gov/13.6", kind: dlmf }
verification: "Checked against 50-digit mpmath at 484 points, a from −250 to 100, b from ½ to 4 and |x| up to 400: within 10⁻¹¹ relative. Also tested: the differential equation; the exponential, error, incomplete gamma and polynomial special cases; and that the plain series gets every digit wrong at a = −39.5, b = 1, x = 40, where the method used here does not (src/numerics/kummer.test.ts)."
---

::widget{name="kummer-explorer"}

## The series {#definition}

<p class="takeaway">Start from the series for eˣ. In each term, multiply the top by the next value of a and the bottom by the next value of b. When a = b nothing changes and you have eˣ. Otherwise you have something new.</p>

:::eq dlmf=13.2.2
M(a,b,z) = 1 + \frac{a}{b}z + \frac{a(a+1)}{b(b+1)\,2!}z^2 + \cdots
:::

It solves Kummer's equation,

:::eq dlmf=13.2.1
z\frac{d^2w}{dz^2} + (b-z)\frac{dw}{dz} - a w = 0
:::

which is what is left of many problems after the cosines, exponentials and powers have been taken out.

- **a decides the shape.** For $x > 0$ and positive $a$, M is positive and grows like $e^x x^{a-b}$. For negative $a$ it crosses zero, more often as $a$ falls. $a = 0, -1, -2, \ldots$: the series stops, leaving a polynomial of degree $-a$.
- **Kummer's transformation** ([DLMF 13.2.39](dlmf:13.2.39)): $M(a,b,x) = e^x M(b-a, b, -x)$. It exchanges positive and negative $x$, so on the negative side it is $b - a$ that decides.
- **Slope:** $M'(a,b,x) = \tfrac{a}{b}M(a+1,b+1,x)$ ([DLMF 13.3.15](dlmf:13.3.15)).

## Familiar faces {#special-cases}

| Choose | And M becomes | Page |
|---|---|---|
| $b = a$ | $e^x$ ([DLMF 13.6.1](dlmf:13.6.1)) | [[exponential-function\|Exponential]] |
| $b = a+1$, argument $-x$ | $a x^{-a}\gamma(a,x)$ ([DLMF 13.6.5](dlmf:13.6.5)) | [[incomplete-gamma\|Incomplete gamma]] |
| $a = \tfrac12$, $b = \tfrac32$, argument $-x^2$ | $\tfrac{\sqrt\pi}{2x}\operatorname{erf}x$ | [[error-function\|Error function]] |
| $a = -n$ | a Laguerre polynomial of degree $n$ ([DLMF 13.6.19](dlmf:13.6.19)) | |
| $a = -n$, $b = \tfrac12$, argument $x^2$ | an even [[hermite-polynomials\|Hermite polynomial]], up to a factor | [[hermite-polynomials\|Hermite]] |

The useful cases are the ones *not* in the table. When a boundary condition fixes $a$ at an awkward value, there is no simpler name for the answer.

## Where it is used {#uses}

<ul class="keyline">
<li><b>[[laminar-pipe-heat-transfer|Heat transfer in laminar pipe flow]]</b>each temperature mode is e^(−λr²/2) M(½ − λ/4, 1, λr²), and the wall temperature fixes λ = 2.704, 6.679, 10.673, …</li>
<li><b>[[hermite-polynomials|Bound states in quantum mechanics]]</b>the harmonic oscillator, whose states are Hermite polynomials times a bell curve, and the hydrogen atom. In both, M must stop as a polynomial for the state to exist (DLMF 13.28 and 18.39)</li>
</ul>

## Computing it {#computing}

<p class="takeaway">For negative a the series is dangerous. At a = −39.5, b = 1, x = 40 its terms reach 10<sup>25</sup> while the answer is 4.4 × 10<sup>7</sup>. Added up with 16 digits, the sum is wrong by hundreds of millions or more: not one digit is right.</p>

<details class="maths"><summary>Implementation notes</summary>

- **a ≥ 0 and x ≥ 0:** the series. All its terms are positive, so nothing cancels.
- **Negative x:** Kummer's transformation first, if it leads to a series with positive terms.
- **a a negative whole number:** the recurrence in $a$ ([DLMF 13.3.1](dlmf:13.3.1)), starting from $M(0) = 1$ and $M(-1) = 1 - x/b$.
- **Any other negative a:** the series near 0, then Taylor steps along the differential equation. Where the function oscillates this is stable.

The figure shows which one is in use and how many digits the plain series would have lost.

</details>

## Assumptions and range {#range}

- **Real arguments, b > 0** in the figure. $M$ is not defined for $b = 0, -1, -2, \ldots$
- **The second solution**, $U(a,b,x)$, is infinite at $x = 0$ (for $b \ge 1$) and is not shown. A solid pipe or rod includes the centre line, which rules it out.
- **Names:** ${}_1F_1(a;b;x)$, $\Phi(a,b,x)$ and hyp1f1 are the same function.
