---
id: kelvin-functions
title: Kelvin functions ber and bei
short: Kelvin functions
glyph: kelvin
type: function
status: checked
summary: "Bessel functions along a rotated line in the complex plane. They describe anything that diffuses while oscillating in a round body: AC current in wires, eddy currents, oscillating heat flow."
keywords: [ber, bei, ker, kei, Bessel function of complex argument, Thomson functions, skin effect, eddy current, AC impedance]
relations:
  - { type: special-case-of, target: bessel-j, note: "J₀ of argument x·e^(3πi/4)" }
  - { type: related-identity, target: modified-bessel }
verification: ber, bei and their derivatives checked against mpmath (40 digits) to 1e-12 of |ber + i bei| for 0 ≤ x ≤ 60; series and asymptotic branches agree at the switch; leading series terms and the large-x growth rate checked (src/numerics/kelvin.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
references:
  - { label: DLMF 10.61.1, url: "https://dlmf.nist.gov/10.61", kind: dlmf }
  - { label: DLMF 10.65.2, url: "https://dlmf.nist.gov/10.65", kind: dlmf }
  - { label: DLMF 10.67.3, url: "https://dlmf.nist.gov/10.67", kind: dlmf }
---

::widget{name="kelvin-explorer"}

## What they are {#definition}

<p class="takeaway">Take Bessel's J₀ and feed it points along the line at 135° in the complex plane. The real part of the result is ber, the imaginary part bei. Together they spiral outwards: oscillating and growing at the same time.</p>

:::eq dlmf=10.61.1
\operatorname{ber}_\nu x + i\operatorname{bei}_\nu x = J_\nu\!\left(x e^{3\pi i/4}\right)
:::

:::eq dlmf=10.65.2
\operatorname{ber}x = 1 - \frac{(\tfrac14x^2)^2}{(2!)^2} + \frac{(\tfrac14x^2)^4}{(4!)^2} - \cdots,\qquad \operatorname{bei}x = \tfrac14x^2 - \frac{(\tfrac14x^2)^3}{(3!)^2} + \cdots
:::

## Behaviour for large x {#asymptotics}

<p class="takeaway">Both grow like e<sup>x/√2</sup>/√(2πx) while rotating with phase x/√2: the spiral in the right-hand plot (<a href="dlmf:10.67.3">DLMF 10.67.3</a>, <a href="dlmf:10.67.4">10.67.4</a>). In a wire, x/√2 = a/δ: the growth is the current piling up towards the surface.</p>

## How they are computed here {#numerics}

| Range | Method | Error vs mpmath |
|---|---|---|
| $x \le 26$ | power series of $J_0$, $J_1$ in complex arithmetic | $< 10^{-12}$ of $\lvert\operatorname{ber} + i\operatorname{bei}\rvert$ |
| $x > 26$ | Hankel expansion for complex argument (10.17.3) | $< 10^{-12}$ |

<details class="maths"><summary>Why the switch is at 26, not 18</summary>

The series loses about $0.13x$ significant digits to cancellation. The asymptotic expansion also carries a small term proportional to $e^{-x/\sqrt2}$ whose coefficient is only approximate, so its relative error is about $e^{-\sqrt2 x}$: $9\times10^{-12}$ at $x = 18$, measured against mpmath, but $10^{-16}$ at $x = 26$. DLMF §10.67 makes the same point about its ker and kei terms. The tests caught the first choice.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[skin-effect|Skin effect]]</b>AC resistance of round wire</li>
<li><b>Eddy currents</b>in round cores and shafts</li>
<li><b>Oscillating heat flow</b>periodic heating of a cylinder</li>
<li><b>Related</b>ker, kei: the companions singular at x = 0, for tubes</li>
</ul>
