---
id: modified-bessel
title: Modified Bessel functions I_n and K_n
short: "Modified Bessel I_n, K_n"
glyph: modified-bessel
type: function
status: checked
summary: "The non-oscillating relatives of J: I_n grows like eˣ and K_n decays like e⁻ˣ. They describe annular fins, the Kaiser window in filter design and the von Mises distribution, and they must be computed in scaled form to survive large arguments."
keywords: [modified Bessel function, I0, I1, K0, K1, Bessel I, Bessel K, Macdonald function, scaled Bessel, Miller algorithm, Kaiser window, annular fin, von Mises distribution, Wronskian]
relations:
  - { type: related-identity, target: bessel-j, note: "the same equation with x² replaced by −x²" }
  - { type: related-identity, target: kelvin-functions }
  - { type: analogous-to, target: hyperbolic-functions, note: "cosh and sinh are to cos and sin what I and K are to J and Y" }
references:
  - { label: DLMF 10.25.1, url: "https://dlmf.nist.gov/10.25", kind: dlmf }
  - { label: DLMF 10.25.2, url: "https://dlmf.nist.gov/10.25", kind: dlmf }
  - { label: DLMF 10.28.2, url: "https://dlmf.nist.gov/10.28", kind: dlmf }
  - { label: DLMF 10.29.1, url: "https://dlmf.nist.gov/10.29", kind: dlmf }
  - { label: DLMF 10.32.1, url: "https://dlmf.nist.gov/10.32", kind: dlmf }
  - { label: DLMF 10.32.9, url: "https://dlmf.nist.gov/10.32", kind: dlmf }
  - { label: DLMF 10.35.2, url: "https://dlmf.nist.gov/10.35", kind: dlmf }
  - { label: DLMF 10.40.1, url: "https://dlmf.nist.gov/10.40", kind: dlmf }
  - { label: DLMF 10.40.2, url: "https://dlmf.nist.gov/10.40", kind: dlmf }
verification: e^{−x}I_n and eˣK_n checked against 50-digit mpmath at 189 points (n = 0 … 100, x = 10⁻⁶ … 3 × 10⁴) to 2e-15 and 4e-15 relative; the Wronskian, recurrence, derivatives, differential equation, sum rules, small- and large-x limits and the von Mises normalisation are tested, as are the overflow points and the numerical claims below (src/numerics/modbessel.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="modbessel-explorer"}

## What they are {#definition}

<p class="takeaway">Change the sign of one term in Bessel's equation and the oscillations disappear. One solution, I<sub>n</sub>, grows like eˣ; the other, K<sub>n</sub>, decays like e⁻ˣ and is infinite at x = 0.</p>

:::eq dlmf=10.25.1
x^2 w'' + x w' - (x^2 + n^2)\,w = 0
:::

:::eq dlmf=10.25.2
I_n(x) = \left(\tfrac12 x\right)^n \sum_{k=0}^{\infty} \frac{\left(\tfrac14 x^2\right)^k}{k!\,(n+k)!}
:::

Every term of the series is positive. For large $x$ ([DLMF 10.40.1](dlmf:10.40.1), [DLMF 10.40.2](dlmf:10.40.2))

$$I_n(x) \sim \frac{e^{x}}{\sqrt{2\pi x}}, \qquad K_n(x) \sim \sqrt{\frac{\pi}{2x}}\,e^{-x},$$

and near zero $I_n \sim (x/2)^n/n!$, $K_0 \sim -\ln x$ and $K_n \sim \tfrac12 (n-1)!\,(x/2)^{-n}$ ([DLMF 10.30.1](dlmf:10.30.1)–[10.30.3](dlmf:10.30.3)). Their Wronskian is simple ([DLMF 10.28.2](dlmf:10.28.2)):

$$I_n(x)K_{n+1}(x) + I_{n+1}(x)K_n(x) = \frac1x.$$

They are to $J_n$ and $Y_n$ what [[hyperbolic-functions|cosh and sinh]] are to cos and sin: the same structure without the oscillation. Differentiating gives $I_0' = I_1$ and $K_0' = -K_1$ ([DLMF 10.29.3](dlmf:10.29.3)).

## Where they come from in engineering {#uses-intro}

<p class="takeaway">Anything radial that decays instead of oscillating: heat leaking out of a disc fin, a field soaking into a cylinder. And, less obviously, I₀ is the shape of one of the best windows in signal processing.</p>

<ul class="keyline">
<li><b>[[annular-fin|Annular fins]]</b>θ″ + θ′/r − m²θ = 0 is the modified Bessel equation of order 0 in mr</li>
<li><b>[[kaiser-window-filter|Kaiser window]]</b>w[n] = I₀(β√(1 − r²))/I₀(β), with r running from −1 to 1 along the filter, tapers an FIR filter with one parameter</li>
<li><b>Statistics</b>the von Mises distribution of an angle, e<sup>κ cos θ</sup>/(2π I₀(κ)), is normalised by I₀ (from DLMF 10.32.1); the Rice distribution of a noisy signal's amplitude uses I₀ too</li>
<li><b>[[kelvin-functions|Kelvin functions]]</b>the same equation with a complex argument, behind the skin effect</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The library computes e<sup>−x</sup>I<sub>n</sub> and e<sup>x</sup>K<sub>n</sub>, which stay ordinary numbers for any x. I<sub>0</sub> itself overflows past x ≈ 714 and K<sub>0</sub> underflows past x ≈ 705.</p>

<details class="maths"><summary>Implementation notes</summary>

- **I<sub>n</sub>, small x or high order:** the power series above, when $x \le 1$ or $n \ge x^2/4 + 1$.
- **I<sub>n</sub>, otherwise: Miller's method.** The recurrence $I_{k-1} = (2k/x)I_k + I_{k+1}$ ([DLMF 10.29.1](dlmf:10.29.1)) is run downwards, where it is stable, from an index well above both $n$ and $\sqrt{90x}$ (98 at $x = 50$, 330 at $x = 1000$). The arbitrary scale is fixed by the sum rule $e^{x} = I_0 + 2(I_1 + I_2 + \dots)$, which is [DLMF 10.35.2](dlmf:10.35.2) at θ = 0. Its terms are all positive and it delivers $e^{-x}I_n$ directly.
- **K<sub>0</sub>, K<sub>1</sub>:** the series [DLMF 10.31.2](dlmf:10.31.2) and [DLMF 10.31.1](dlmf:10.31.1) for $x \le 2$. Above that, the integral $e^{x}K_\nu(x) = \int_0^\infty e^{-x(\cosh t - 1)}\cosh\nu t\,dt$ ([DLMF 10.32.9](dlmf:10.32.9)) by the trapezoidal rule. For this smooth, doubly exponentially decaying integrand the rule converges geometrically, with a step of $\min(0.1, 0.6/\sqrt x)$.
- **One hyperbolic trap.** $\cosh t - 1$ near $t = 0$ is a [[hyperbolic-functions|cancellation]]; written as $2\sinh^2(t/2)$ it is exact. Computing it directly costs about two digits at $x = 5000$.
- **K<sub>n</sub>, n ≥ 2:** the recurrence $K_{k+1} = K_{k-1} + (2k/x)K_k$ upwards, which is stable for K.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[annular-fin|Annular fin on a tube]]</b>I₀, I₁, K₀, K₁ in the temperature and heat flow</li>
<li><b>[[kaiser-window-filter|Kaiser-window FIR filter]]</b>I₀ shapes the window</li>
<li><b>[[bessel-j|Bessel J]]</b>the oscillating relatives</li>
</ul>
