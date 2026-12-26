---
id: semi-infinite-heating
title: Sudden surface heating of a thick body
short: Thick-body heating
glyph: erfc
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: Early-time heating of a body that looks infinitely thick. The profile is a complementary error function of x/(2√(αt)), and the heat reaches a depth that grows as √t.
keywords: [semi-infinite solid, penetration depth, quenching, brake disc, laser heating, heat flux, convection, contact temperature, effusivity, thermal shock, erfc, fire]
facets: { equation: [diffusion], geometry: [half-space] }
relations:
  - { type: uses, target: error-function }
  - { type: uses, target: heat-equation }
  - { type: special-case-of, target: plane-wall-conduction, note: early-time limit }
verification: Each solution checked against the heat equation by finite differences, against its surface condition and initial state, and by an energy balance (heat stored equals heat taken in, to 1e-10). Large and small h reduce to the fixed-temperature and fixed-flux answers. The thickness rule is checked against the plane-wall series. The 3.64√(αt) depth and contact-temperature flux balance are tested (src/numerics/erf.test.ts).
---

::widget{name="semi-infinite"}

## Thick means "the heat has not reached the back yet" {#idea}

<p class="takeaway">Just after the surface temperature changes, only a thin layer knows about it. Until that layer reaches the far side, the body behaves as if it went on for ever, and the answer is a single erfc instead of a series.</p>

:::eq
\frac{T - T_i}{T_s - T_i} = \operatorname{erfc}\eta, \qquad \eta = \frac{x}{2\sqrt{\alpha t}}
:::

The [[heat-equation]] with $T = T_i$ at the start and $T = T_s$ at the surface has only one length available, $\sqrt{\alpha t}$, so the profile can depend only on $\eta$. That reduces it to an ordinary differential equation whose solution is the [[error-function|error function]].

## How deep, how fast {#depth}

<p class="takeaway">The change reaches 1 % of its surface value at a depth of 3.64√(αt). Four times the time gets twice as deep. The heat flux through the surface falls as 1/√t.</p>

$$q_s = \frac{k\,(T_s - T_i)}{\sqrt{\pi\alpha t}}, \qquad Q(t) = \int_0^t q_s\,dt = \frac{2\,(T_s - T_i)\sqrt{k\rho c_p}\,\sqrt{t}}{\sqrt{\pi}}$$

Steel's diffusivity is about 12 mm²/s, so after one second the change has reached about 13 mm; concrete's is about 0.7 mm²/s, so after an hour it has reached about 180 mm.

## Other surface conditions {#conditions}

<p class="takeaway">A fixed heat flux gives a profile in ierfc, with a surface temperature rising as √t. A fluid with heat transfer coefficient h gives a mixture: at small h it looks like the fixed-flux case with q<sub>0</sub> = h(T<sub>f</sub> − T<sub>i</sub>), and as h grows, or as time passes, it approaches the fixed-temperature case.</p>

$$T - T_i = \frac{2q_0\sqrt{\alpha t}}{k}\operatorname{ierfc}\eta, \qquad T_s - T_i = \frac{2q_0}{\sqrt{\pi}}\frac{\sqrt{t}}{\sqrt{k\rho c_p}}$$

$$\frac{T - T_i}{T_f - T_i} = \operatorname{erfc}\eta - e^{-\eta^2}\,\big[e^{(\eta+\beta)^2}\operatorname{erfc}(\eta + \beta)\big], \qquad \beta = \frac{h\sqrt{\alpha t}}{k}$$

<details class="maths"><summary>Why the convection formula is written this way</summary>

The textbook form is $\operatorname{erfc}\eta - \exp(hx/k + h^2\alpha t/k^2)\operatorname{erfc}(\eta + \beta)$. For large $\beta$ the exponential overflows while erfc underflows, and the product is lost. The exponents combine exactly to $-\eta^2 + (\eta+\beta)^2$, so the bracket is the scaled function $e^{z^2}\operatorname{erfc} z$, which the [[error-function#computing|library]] computes directly. The widget stays accurate for any h.

</details>

## Touching two bodies {#contact}

<p class="takeaway">Press two thick bodies together and the interface jumps at once to a fixed temperature, weighted by each body's effusivity √(kρc<sub>p</sub>). Copper's is about 74 times that of ABS plastic, which is why metal at room temperature feels much colder.</p>

$$T_c = \frac{e_1 T_1 + e_2 T_2}{e_1 + e_2}, \qquad e = \sqrt{k\rho c_p}$$

Each body then sees a fixed surface temperature $T_c$, and the two surface heat fluxes balance at every instant. This assumes perfect contact, with no contact resistance, and both bodies thick over the time considered.

## When is a wall thick enough? {#limits}

<p class="takeaway">For a wall of thickness L heated on one face, with the other face insulated, the erfc answer is within 0.2 % of the temperature change everywhere while αt/L² ≤ 0.05, that is while L ≥ 4.47√(αt).</p>

The error is close to $\operatorname{erfc}\!\big(1/(2\sqrt{\alpha t/L^2})\big)$, so it shrinks very fast at earlier times: below $10^{-6}$ at $\alpha t/L^2 = 0.02$. By $0.2$ it is over 10 %, and the [[plane-wall-conduction|plane-wall series]] is needed instead. A wall heated on both faces behaves the same, with L its half-thickness.

<ul class="keyline">
<li><b>One-dimensional</b>flat surface, sideways flow ignored</li>
<li><b>Constant properties</b>k, ρ, c<sub>p</sub> fixed; real steel's change a lot with temperature</li>
<li><b>Uniform start</b>the whole body at T<sub>i</sub>, no heat generated inside</li>
<li><b>Constant h, no radiation</b>radiation can only be included as part of h. Between hot gas and a hot wall it dominates: with 25 W/(m² K) of convection plus radiation at an emissivity of 0.8, a concrete wall facing 800 °C reaches 747 °C at the surface and 351 °C at 50 mm after an hour (finite-volume solution). Convection alone would give 442 and 187 °C, far too low to be safe. The fire preset uses h = 200 W/(m² K), which gives 739 and 349 °C</li>
</ul>
