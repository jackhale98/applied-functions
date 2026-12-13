---
id: exponential-function
title: Exponential function
glyph: exp-decay
type: function
status: checked
summary: The function that is its own rate of change. Every decaying mode, charging capacitor and cooling part follows it; with a complex exponent it also oscillates.
keywords: [exp, e, time constant, decay, growth, half-life, Euler's formula, complex exponential]
relations:
  - { type: related-identity, target: hyperbolic-functions }
verification: Time-constant fractions and the link to second-order responses are checked in src/numerics/oscillator.test.ts. DLMF equation numbers confirmed against dlmf.nist.gov.
references:
  - { label: DLMF 4.2.19, url: "https://dlmf.nist.gov/4.2", kind: dlmf }
  - { label: DLMF 4.14.3, url: "https://dlmf.nist.gov/4.14", kind: dlmf }
---

::widget{name="exp-explorer"}

## Definition {#definition}

<p class="takeaway">Anything that changes in proportion to how much there is follows an exponential: heat leaving a small part, charge leaving a capacitor, a mode of a vibrating structure.</p>

:::eq dlmf=4.2.19
\exp z = 1 + \frac{z}{1!} + \frac{z^2}{2!} + \frac{z^3}{3!} + \cdots
:::

## Time constants {#time-constant}

<p class="takeaway">For e<sup>−t/τ</sup> about 63 % of the change is done after τ, 95 % after 3τ and over 99 % after 5τ. RC circuits, [[lumped-capacitance|lumped cooling]] and [[motor-winding-heating|motor windings]] are all specified this way.</p>

## Complex exponents {#complex}

<p class="takeaway">With s = σ + iω, e<sup>st</sup> = e<sup>σt</sup>(cos ωt + i sin ωt): σ sets growth or decay and ω the oscillation. That is why the poles of a [[second-order-ode|second-order system]] are drawn in the complex plane.</p>

:::eq dlmf=4.14.3
\cos z \pm i\sin z = e^{\pm iz}
:::

The size of $e^{z}$ depends only on the real part: $|e^{z}| = e^{\operatorname{Re} z}$ ([DLMF 4.2.22](dlmf:4.2.22)), and $e^{-z} = 1/e^{z}$ ([DLMF 4.2.21](dlmf:4.2.21)).

## Used in {#uses}

<ul class="keyline">
<li><b>[[rc-circuit-transient|RC and RL circuits]]</b>charging with time constant RC</li>
<li><b>[[plane-wall-conduction|Conduction modes]]</b>each mode fades as e<sup>−λ²Fo</sup></li>
<li><b>[[mass-spring-damper|Vibration]]</b>decaying envelope e<sup>−ζω<sub>n</sub>t</sup></li>
<li><b>[[hyperbolic-functions|cosh, sinh]]</b>sums of growing and decaying exponentials</li>
</ul>
