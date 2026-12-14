---
id: hyperbolic-functions
title: Hyperbolic functions sinh, cosh, tanh
short: Hyperbolic functions
glyph: cosh
type: function
status: checked
summary: "cosh, sinh and tanh: sums and differences of a growing and a decaying exponential. They describe fins, hanging cables and beam modes, and they cancel and overflow in ways that need care."
keywords: [sinh, cosh, tanh, sech, csch, coth, hyperbolic sine, hyperbolic cosine, hyperbolic tangent, catenary, fin, cancellation, overflow, e^-x]
relations:
  - { type: derived-from, target: exponential-function }
references:
  - { label: DLMF 4.28.1, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
  - { label: DLMF 4.28.2, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
  - { label: DLMF 4.28.3, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
  - { label: DLMF 4.28.4, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
  - { label: DLMF 4.33.1, url: "https://dlmf.nist.gov/4.33", kind: dlmf }
  - { label: DLMF 4.34.7, url: "https://dlmf.nist.gov/4.34", kind: dlmf }
  - { label: DLMF 4.34.11, url: "https://dlmf.nist.gov/4.34", kind: dlmf }
  - { label: DLMF 4.35.11, url: "https://dlmf.nist.gov/4.35", kind: dlmf }
verification: The built-in sinh, cosh and tanh are checked against 60-digit mpmath values from 1e-10 to 710 (4e-16 relative). Every number in the pitfalls section (the cancellation, the overflow points and the sech form) is measured in src/numerics/hyperbolic.test.ts. DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="hyperbolic-explorer"}

## What they are {#definition}

<p class="takeaway">cosh is the average of eˣ and e<sup>−x</sup>, sinh is half their difference. For large x both are close to ½eˣ, and their ratio tanh settles at 1.</p>

:::eq dlmf=4.28.1
\sinh x = \frac{e^{x} - e^{-x}}{2}
:::

:::eq dlmf=4.28.2
\cosh x = \frac{e^{x} + e^{-x}}{2}
:::

:::eq dlmf=4.28.4
\tanh x = \frac{\sinh x}{\cosh x}
:::

cosh is even and never below 1; sinh and tanh are odd. The reciprocals are csch, sech and coth ([DLMF 4.28.5](dlmf:4.28.5)–[4.28.7](dlmf:4.28.7)). The identity $\cosh^2 x - \sinh^2 x = 1$ ([DLMF 4.35.11](dlmf:4.35.11)) puts the point $(\cosh t, \sinh t)$ on the hyperbola $x^2 - y^2 = 1$, which is where the name comes from. Each is the derivative of the other, $\frac{d}{dx}\sinh x = \cosh x$ ([DLMF 4.34.1](dlmf:4.34.1)), and $\frac{d}{dx}\tanh x = \operatorname{sech}^2 x$ ([DLMF 4.34.3](dlmf:4.34.3)).

## Where they come from in engineering {#odes}

<p class="takeaway">Whenever something grows or decays along a length instead of oscillating, the solution is cosh and sinh. The equation y″ = a²y has the general solution A cosh ax + B sinh ax.</p>

:::eq dlmf=4.34.7
\frac{d^2 w}{dz^2} - a^2 w = 0
:::

:::eq dlmf=4.34.11
w = A\cosh az + B\sinh az
:::

<ul class="keyline">
<li><b>[[straight-fin|Fins]]</b>the excess temperature along a fin with an insulated tip is cosh m(L − x) / cosh mL</li>
<li><b>[[beam-equation|Beam modes]]</b>φ'''' = β⁴φ adds cosh βx and sinh βx to cos βx and sin βx</li>
<li><b>Hanging cables</b>a chain under its own weight hangs in a catenary, y = a cosh(x / a)</li>
<li><b>tanh as a smooth limit</b>the speed of a body falling with quadratic drag, and the depth term in the water-wave dispersion relation ω² = gk tanh kh</li>
</ul>

## Numerical pitfalls {#pitfalls}

<p class="takeaway">Never subtract one hyperbolic function from another at large x, and do not code sinh from its definition near zero. Both throw digits away; the plot above shows cosh x − sinh x falling to exactly zero.</p>

<ul class="keyline">
<li><b>Small x</b>(eˣ − e<sup>−x</sup>)/2 subtracts two numbers close to 1. At x = 10<sup>−10</sup> it is wrong in the eighth digit (relative error 8 × 10<sup>−8</sup>). The library sinh is correct to rounding; near zero the series x + x³/3! + … (DLMF 4.33.1) is the safe form</li>
<li><b>Large x, differences</b>cosh x − sinh x is exactly e<sup>−x</sup> (DLMF 4.28.3). Computed directly it has a relative error of 3 × 10<sup>−8</sup> at x = 10 and 10<sup>−4</sup> at x = 15, first comes out as exactly 0 at x ≈ 18.7, and is always 0 past x = 22 in the usual fdlibm-style libraries (including browsers), which switch both functions to ½e<sup>x</sup> there. cosh² x − sinh² x is off by 3 × 10<sup>−8</sup> at x = 10 and gives 0, not 1, at x = 20</li>
<li><b>Overflow</b>cosh and sinh overflow past x ≈ 710.48, and their squares past x ≈ 355.6, where cosh² x − sinh² x becomes NaN. Past 710.48 1/cosh x gives 0. Written as 2e<sup>−|x|</sup>/(1 + e<sup>−2|x|</sup>), sech stays nonzero until x ≈ 745 (with fewer digits past 709, where it is subnormal) and agrees with 1/cosh x to within 9 × 10<sup>−16</sup> where both are nonzero. tanh is fine everywhere</li>
<li><b>The fix in practice</b>write cosh βx and sinh βx with e<sup>−βx</sup> and e<sup>β(x−L)</sup>, which never exceed 1 on 0 ≤ x ≤ L. The [[beam-equation|beam solver]] does this for every pair of supports</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The browser's own Math.sinh, Math.cosh and Math.tanh, checked against 60-digit values; sech uses the exponential form above.</p>

Across the tested range, from $x = 10^{-10}$ to the overflow point, all three agree with mpmath to $4\times10^{-16}$ relative. The explorer prints the direct differences next to the exact values so the cancellation is visible as you move x.

## Used in {#uses}

<ul class="keyline">
<li><b>[[cantilever-natural-frequencies|Cantilever frequencies]]</b>cos λ cosh λ = −1, and its stable rewritten form</li>
<li><b>[[beam-equation|Beam equation]]</b>mode shapes for every combination of supports</li>
<li><b>[[straight-fin|Straight fin]]</b>temperature profile and fin efficiency tanh mL / mL</li>
<li><b>[[exponential-function|Exponential function]]</b>the building block of all of them</li>
</ul>
