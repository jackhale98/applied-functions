---
id: skin-effect
title: Skin effect in a round conductor
short: Skin effect
glyph: skin
type: application
status: checked
domains: [electrical]
group: Conductors and magnetic fields
summary: At high frequency current crowds to the surface of a wire and its resistance rises. How much, at what frequency, and how thin strands must be to avoid it.
keywords: [AC resistance, skin depth, litz wire, eddy currents, motor windings, inverter harmonics, busbar, high-frequency loss, PWM, induction heating, proximity effect]
facets: { equation: [diffusion], geometry: [wire] }
relations:
  - { type: uses, target: kelvin-functions }
  - { type: uses, target: bessel-j }
  - { type: analogous-to, target: cylinder-conduction, note: same radial diffusion equation with a complex coefficient }
verification: AC/DC resistance and internal reactance checked against an independent mpmath evaluation with complex Bessel functions (1e-10), plus the low-frequency limit 1 + x⁴/192, the thick-wire limit a/(2δ) + 1/4, monotonicity, and copper's 50 Hz skin depth (src/numerics/kelvin.test.ts).
---

::widget{name="skin-effect"}

## Why current moves outward {#why}

<p class="takeaway">An alternating current induces eddy currents that oppose it in the middle of the wire and reinforce it near the surface. In a wire much thicker than the skin depth δ, the current density falls to about 1/e (37 %) of its surface value one δ down, so at high frequency the wire behaves much like a tube a little more than δ thick. In a thinner wire it falls less: to 45 % at a radius of 3δ.</p>

$$\delta = \frac{1}{\sqrt{\pi f \mu \sigma}}$$

## The exact answer uses Kelvin functions {#kelvin}

<p class="takeaway">Inside the wire the field obeys the same radial diffusion equation as the [[cylinder-conduction|cooling cylinder]], but with an imaginary coefficient. Its solution is J₀ of a complex argument, which is what the [[kelvin-functions|Kelvin functions]] ber and bei are.</p>

$$\frac{R_{ac}}{R_{dc}} = \frac{x}{2}\,\frac{\operatorname{ber}x\,\operatorname{bei}'x - \operatorname{bei}x\,\operatorname{ber}'x}{(\operatorname{ber}'x)^2 + (\operatorname{bei}'x)^2}, \qquad x = \frac{\sqrt2\,a}{\delta}$$

<details class="maths"><summary>Derivation and limits</summary>

With $E_z \propto J_0(\kappa r)$ and $\kappa^2 = -i\omega\mu\sigma$, Faraday's law gives the internal impedance per unit length $Z = i\omega\mu E(a)/(2\pi a E'(a))$. Writing $J_0(\kappa r)$ with $\kappa = e^{3\pi i/4}\sqrt{\omega\mu\sigma}$ as $\operatorname{ber} + i\operatorname{bei}$ ([DLMF 10.61.1](dlmf:10.61.1)) and dividing by $R_{dc} = 1/(\pi a^2\sigma)$:

$$\frac{Z}{R_{dc}} = \frac{ix}{2}\,\frac{\operatorname{ber}x + i\operatorname{bei}x}{\operatorname{ber}'x + i\operatorname{bei}'x}.$$

The real part is the resistance ratio above; the imaginary part is the internal reactance. Thin wire: $R_{ac}/R_{dc} \approx 1 + x^4/192$. Thick wire: $R_{ac}/R_{dc} \approx a/(2\delta) + 1/4$.

</details>

## Using it {#practice}

<ul class="keyline">
<li><b>Litz and strand size</b>the readout gives the largest isolated strand with at most 5 % extra loss from its own skin effect (d ≤ 2.5δ). In a bundle the proximity effect of neighbouring strands usually matters more, so real litz strands are finer</li>
<li><b>Inverter harmonics</b>check the ratio at PWM frequencies, not just the fundamental</li>
<li><b>Copper at 50 Hz</b>at 20 °C δ ≈ 9.3 mm, and a solid round conductor 20 mm across has R/R<sub>dc</sub> = 1.03, 30 mm 1.12 and 40 mm 1.33. At 90 °C copper resists more, so δ is 10.6 mm and the ratios are 1.02, 1.08 and 1.22. This is why heavy busbars are flat or hollow and the largest cables have insulated segments (Milliken conductors). Ordinary stranding makes a cable flexible but does not help here: the bare strands touch, and the current crowds outwards as in a solid bar</li>
<li><b>Not included</b>proximity effect between neighbouring turns, often larger in windings</li>
</ul>
