---
id: laser-flash
title: "Laser flash: measuring thermal diffusivity in a fraction of a second"
short: Laser flash (thermal diffusivity)
glyph: flash-rise
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: "Fire a short flash at one face of a small disc and time how long the other face takes to reach half its final temperature rise. The diffusivity is 0.1388 L²/t½. The exact curve is a theta function. The page shows what heat loss and a long flash do to the answer, and how to correct for both."
keywords: [laser flash analysis, LFA, flash method, thermal diffusivity measurement, half-rise time, Parker, Parker formula, ASTM E1461, xenon flash, Clark and Taylor, heat loss correction, finite pulse correction, thermal conductivity measurement, disc sample]
facets: { equation: [diffusion], geometry: [slab] }
relations:
  - { type: uses, target: theta-functions, note: "the rear face follows θ₄(0, e^(−π²Fo))" }
  - { type: uses, target: exponential-function, note: "with heat loss, the exponentials keep their form and the decay rates shift" }
  - { type: solves, target: heat-equation, note: "a plate with a burst of heat on one face" }
  - { type: analogous-to, target: needle-probe, note: "the other way to measure it: a heated needle in soil or foam" }
references:
  - { label: DLMF 20.2.4, url: "https://dlmf.nist.gov/20.2", kind: dlmf }
  - { label: "Parker, Jenkins, Butler & Abbott, Flash method of determining thermal diffusivity, heat capacity, and thermal conductivity, J. Appl. Phys. 32, 1679 (1961)", url: "https://doi.org/10.1063/1.1728417", kind: other }
  - { label: "Clark & Taylor, Radiation loss in the flash method for thermal diffusivity, J. Appl. Phys. 46, 714 (1975)", url: "https://doi.org/10.1063/1.321635", kind: other }
  - { label: "Wikipedia: Laser flash analysis (the 0.1388 formula and the apparatus)", url: "https://en.wikipedia.org/wiki/Laser_flash_analysis", kind: other }
verification: "Checked in src/numerics/theta.test.ts: the times to 10–99 % of the rise and the curve with surface loss against 50-digit sums; conservation of energy through the thickness; the slow decay e^(−2Bi·Fo) at small loss; the correction of Clark and Taylor against this page's own exact solution (within 1.1 % for Biot numbers up to 1); and every number in the table below."
---

::widget{name="laser-flash"}

## The measurement {#measurement}

<p class="takeaway">Heat needs a time of about L²/α to cross a thickness L. Time the crossing and you have α, without knowing how much energy the flash delivered.</p>

A disc about 10 mm across and 1 to 3 mm thick is coated black on both faces. A laser or xenon lamp heats the front for under a millisecond, and an infrared detector watches the back. If nothing is lost, the back face settles at $\Delta T_\infty = Q/(\rho c L)$, where $Q$ is the energy absorbed per unit area. On the way up it follows

$$\frac{\Delta T(t)}{\Delta T_\infty} = 1 + 2\sum_{n=1}^{\infty}(-1)^n e^{-n^2\pi^2 \alpha t/L^2} = \theta_4\big(0,\,e^{-\pi^2\alpha t/L^2}\big),$$

the [[theta-functions|theta function]] θ₄ ([DLMF 20.2.4](dlmf:20.2.4)). It passes ½ when $\alpha t/L^2 = 0.1388$. That is Parker's formula:

$$\alpha = 0.1388\,\frac{L^2}{t_{1/2}}.$$

The detector signal does not have to be calibrated, because only the *time* to half height is used. Multiply by the heat capacity $\rho c$, measured separately, and you have the conductivity $k = \alpha\rho c$.

## What goes wrong {#errors}

<p class="takeaway">Heat loss makes the peak come early and low, so half of it is reached too soon and α reads high. A long flash delays everything, so α reads low.</p>

- **Heat loss.** Above about 500 °C the disc radiates while it is still warming. The sign to look for is a curve that falls after its peak. Clark and Taylor correct for it with the ratio of two times on the way up, $t_{75}/t_{25}$, both counted from the middle of the pulse. It is 2.270 with no loss and smaller with loss.
- **A long flash.** If the pulse lasts more than about 2 % of the half-rise time, count time from the *middle* of the pulse, not its start. The page's corrected value does this. It works until the pulse is about half as long as the half-rise time; after that, no correction helps.
- **Thin, very conductive samples.** The half-rise time falls with the square of the thickness: 3 mm of copper takes 10.7 ms. Use a thicker disc or a shorter pulse.
- **Layers and coatings.** A coating of graphite adds its own delay. It matters for thin metal samples.

## Examples {#examples}

| Sample | Half-rise time | Parker's formula | Error | After both corrections |
|---|---|---|---|---|
| Stainless steel, 2 mm, 20 °C, 0.5 ms pulse | 141 ms | 3.95 mm²/s | under 0.1 % | 3.94 |
| Same at 1000 °C, h = 420 W/(m²·K) | 93.3 ms | 5.95 mm²/s | +2.6 % | 5.78 (true 5.80) |
| Copper, 3 mm, 2 ms pulse | 11.7 ms | 107 mm²/s | −8.7 % | 116.8 (true 117) |
| Graphite, 3 mm, 0.3 ms pulse | 17.3 ms | 72.4 mm²/s | −0.8 % | 72.9 (true 73) |
| Acrylic, 2 mm | 4.68 s | 0.119 mm²/s | +7.9 % | 0.1096 (true 0.11) |

Acrylic surprises people: the room is cool and the loss is ordinary convection, but the test lasts seconds, so there is time to lose heat. Its Biot number, 0.105, is 3.5 times that of the red-hot steel.

## Assumptions and range {#range}

- **One-dimensional:** the flash covers the whole front face evenly, and the disc is several times wider than thick.
- **Opaque:** all the energy is absorbed in a thin layer at the front. Clear polymers and glass need coating.
- **Equal loss from both faces**, proportional to the temperature rise. The rise is only a few kelvin, so this is a good approximation even for radiation.
- **Uniform, homogeneous material.** For layered or porous samples the answer is an effective value that may depend on the thickness.

## Related {#related}

<ul class="keyline">
<li><b>[[theta-functions|Theta functions]]</b>why there is a short-time form and a long-time form</li>
<li><b>[[needle-probe|The needle probe]]</b>measures conductivity in soil, food and insulation, where a thin disc cannot be cut</li>
<li><b>[[semi-infinite-heating|Heating a thick body]]</b>what happens before the heat reaches the far side</li>
</ul>
