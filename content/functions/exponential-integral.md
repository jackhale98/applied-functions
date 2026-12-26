---
id: exponential-integral
title: Exponential integral E₁
short: Exponential integral E₁
glyph: expint
type: function
status: checked
summary: "E₁(x), the integral of e⁻ᵗ/t from x to ∞: the response of an infinite medium to a line source switched on and left on. Groundwater engineers call it the well function W(u); the same curve gives the temperature around a heated needle, which is how soil and rock conductivity are measured."
keywords: [exponential integral, E1, Ei, Ein, well function, Theis, line source, hot wire, needle probe, incomplete gamma, continued fraction, Cooper–Jacob]
relations:
  - { type: related-identity, target: exponential-function, note: "the integral of e⁻ᵗ/t" }
  - { type: related-identity, target: gamma-function, note: "E₁(x) = Γ(0, x), an incomplete gamma function" }
  - { type: related-identity, target: error-function, note: "E₁ is the temperature around a line heated at constant power; below a plane surface the same role is played by ierfc (constant heat flux) and erfc (a step in surface temperature)" }
references:
  - { label: DLMF 6.2.1, url: "https://dlmf.nist.gov/6.2", kind: dlmf }
  - { label: DLMF 6.6.2, url: "https://dlmf.nist.gov/6.6", kind: dlmf }
  - { label: DLMF 6.9.1, url: "https://dlmf.nist.gov/6.9", kind: dlmf }
verification: "E₁ and eˣE₁ agree with 50-digit mpmath to 3 × 10⁻¹⁵ relative at 35 points from x = 10⁻³⁰⁰ to 10⁵, dense just above x = 1 where the continued fraction is longest (there to 10⁻¹⁵). E₁ itself is held to that accuracy while it is a normal double, up to x ≈ 702; beyond, it is subnormal and loses digits until it underflows near x = 740, while eˣE₁ stays accurate. Ein agrees to 3 × 10⁻¹⁵ at every point. The bounds 6.8.1–6.8.3, the asymptotic expansion 6.12.1, the small-x form, continuity at the switch between methods and the Cooper–Jacob error figures below are tested in src/numerics/lambertw.test.ts."
---

::widget{name="expint-explorer"}

## What it is {#definition}

<p class="takeaway">The integral of e⁻ᵗ/t from x to infinity. It is infinite like −ln x as x → 0 and dies away like e⁻ˣ/x for large x.</p>

:::eq dlmf=6.2.1
E_1(x) = \int_x^\infty \frac{e^{-t}}{t}\,dt, \qquad x > 0
:::

Near zero it is a logarithm plus a convergent series ([DLMF 6.6.2](dlmf:6.6.2)):

:::eq dlmf=6.6.2
E_1(x) = -\gamma - \ln x - \sum_{n=1}^{\infty} \frac{(-x)^n}{n\,n!}
:::

The series part, $\operatorname{Ein}(x) = E_1(x) + \ln x + \gamma$ ([DLMF 6.2.4](dlmf:6.2.4)), is a well-behaved entire function. For small $x$, $E_1(x) \approx -\gamma - \ln x$: straight on a logarithmic axis. For large $x$ ([DLMF 6.12.1](dlmf:6.12.1)),

$$E_1(x) \sim \frac{e^{-x}}{x}\left(1 - \frac{1!}{x} + \frac{2!}{x^2} - \frac{3!}{x^3} + \dots\right),$$

and it is bracketed for all $x > 0$ by $\tfrac12\ln(1 + 2/x) < e^x E_1(x) < \ln(1 + 1/x)$ ([DLMF 6.8.1](dlmf:6.8.1)).

## Where it comes from {#uses-intro}

<p class="takeaway">Switch on a line source of strength q in an infinite medium and leave it on. The response at distance r after time t is q/(4πk) · E₁(r²/4αt), whether the source is a heater wire and the response is temperature, or a pumped well and the response is the drop in water level.</p>

The [[heat-equation|heat equation]] in a plane around a line, started from rest, has that solution. With $u = r^2/(4\alpha t)$:

- **For small $u$** (late times, or close to the source), $E_1 \approx -\gamma - \ln u$, so the response grows by the same amount, $q/(4\pi k)$, every time $t$ is multiplied by $e$. Plotted against $\ln t$ it is a straight line whose slope gives $k$ directly.
- **That straight line is within 1 % of $E_1$ for $u < 0.030$**, 0.25 % at $u = 0.01$ and 0.1 % for $u < 0.0048$ (computed here).

<ul class="keyline">
<li><b>[[theis-well|Pumping a well]]</b>Theis (1935) wrote the drawdown of a confined aquifer as (Q/4πT) W(u) with u = r²S/(4Tt); W(u) is E₁(u), which he borrowed from the heat-conduction literature</li>
<li><b>[[needle-probe|Measuring thermal conductivity]]</b>a thin heated needle pushed into soil or rock: the slope of its temperature against ln t is q/(4πk)</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The series for x ≤ 1, a continued fraction beyond. The continued fraction gives eˣE₁(x) directly, a number near 1/x that never overflows or underflows.</p>

<details class="maths"><summary>Implementation notes</summary>

- **$0 < x \le 1$: the series 6.6.2.** Its terms are never larger than 1 in size here, so cancellation costs at most a digit. Ein is summed from its own series ([DLMF 6.6.4](dlmf:6.6.4)), so it stays accurate even at $x = 10^{-300}$, where $E_1 + \ln x + \gamma$ would be all rounding error.
- **$x > 1$: the continued fraction** ([DLMF 6.9.1](dlmf:6.9.1)), in its even (contracted) form $1/(x + 1 - 1^2/(x + 3 - 2^2/(x + 5 - \dots)))$, with 90–120 terms just above $x = 1$, 15 at $x = 10$ and 7 at $x = 100$. The modified Lentz method decides how many; the fraction is then summed from the bottom up. Lentz's running product of about a hundred factors would itself drift to $10^{-14}$ near $x = 1.1$; the bottom-up sum keeps the error to about one rounding.
- **Scaled form.** $E_1$ falls below the smallest normal double ($2 \times 10^{-308}$) near $x = 702$ and underflows to zero by $x = 740$; $e^xE_1(x) \approx 1/x$ does not, and it is what the continued fraction delivers.

</details>

| Range | Method | Error vs mpmath |
|---|---|---|
| $0 < x \le 1$ | series (6.6.2) | under $3 \times 10^{-15}$ relative |
| $x > 1$ | continued fraction (6.9.1) | under $3 \times 10^{-15}$ relative ($E_1$ to $x \approx 702$; $e^xE_1$ for all $x$) |

Implemented for real $x > 0$. Source: `src/numerics/expint.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[error-function|Error function]]</b>below a plane surface, erfc follows a step in surface temperature and ierfc a constant heat flux; E₁ plays that role around a heated line</li>
<li><b>[[gamma-function|Gamma function]]</b>E₁(x) is the incomplete gamma function Γ(0, x)</li>
<li><b>[[sine-cosine-integrals|Sine and cosine integrals]]</b>E₁ of an imaginary argument</li>
<li><b>[[lambert-w|Lambert W]]</b>another function defined by an equation with e<sup>x</sup> in it, with its own applications</li>
</ul>
