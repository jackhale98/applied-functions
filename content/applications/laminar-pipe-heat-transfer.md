---
id: laminar-pipe-heat-transfer
title: "Laminar pipe heat transfer: oil coolers, cold plates and microchannels"
short: Laminar pipe heat transfer
glyph: graetz
type: application
status: checked
domains: [thermal, fluids]
group: Convection and radiation
summary: "How much does the oil cool in 3 m of pipe? The textbook Nusselt number 3.66 applies only far from the inlet, and thick oil may never get there. Graetz's solution covers the whole length. Its modes are Kummer functions."
keywords: [Graetz problem, laminar flow heat transfer, Nusselt number, "3.66", "3.657", thermal entrance length, entry length, developing flow, Lévêque, oil cooler, cold plate, microchannel, tube heat exchanger, constant wall temperature, Hausen, Sieder–Tate, heat transfer coefficient, blood warming]
facets: { equation: [diffusion], geometry: [cylinder] }
relations:
  - { type: uses, target: kummer-function, note: "the radial modes e^(−λr²/2) M(½ − λ/4, 1, λr²)" }
  - { type: uses, target: incomplete-gamma, note: "near the inlet the temperature near the wall is P(⅓, y³/9x)" }
  - { type: uses, target: root-finding, note: "the eigenvalues λ make M zero at the wall" }
  - { type: analogous-to, target: plane-wall-conduction, note: "distance along the pipe plays the part of time" }
references:
  - { label: DLMF 13.2.2, url: "https://dlmf.nist.gov/13.2", kind: dlmf }
  - { label: "R. S. Subramanian, The Graetz Problem (lecture notes, Clarkson University; same eigenvalues)", url: "https://lin-web.clarkson.edu/projects/subramanian/ch490/notes/Graetz%20Problem.pdf", kind: other }
  - { label: "Lienhard & Lienhard, A Heat Transfer Textbook (free online), chapter on forced convection in pipes", url: "https://ahtt.mit.edu/", kind: other }
verification: "Checked in src/numerics/kummer.test.ts: the first eigenvalues and coefficients to 10⁻¹³ against 50-digit mpmath; the limit Nu = λ₀²/2 = 3.6568; printed values for the entrance region; that each mode satisfies its differential equation; that the average of the profile, weighted by velocity, is the mixed temperature; that the series and the inlet formula meet; and every number in the table below."
---

::widget{name="graetz"}

## The problem {#problem}

<p class="takeaway">In laminar flow nothing stirs the liquid. Heat reaches the middle only by conduction, so a boundary layer grows from the wall. Until it fills the pipe, heat transfer is better than the textbook value.</p>

Liquid enters at temperature $T_{in}$ and the wall is held at $T_w$. The velocity is the parabola $u = 2V(1 - r^2)$, with $V$ the mean velocity and $r$ measured in pipe radii. Let $\theta = (T - T_w)/(T_{in} - T_w)$, which is 1 at the inlet and 0 at the wall. Conduction across the pipe balances the heat carried along it:

$$(1-r^2)\,\frac{\partial\theta}{\partial z} = \frac{1}{r}\frac{\partial}{\partial r}\Big(r\frac{\partial\theta}{\partial r}\Big), \qquad z = 2x^*, \quad x^* = \frac{x/D}{\mathrm{Re}\,\mathrm{Pr}}.$$

Everything depends on the one number $x^*$: length in diameters over Re·Pr. Trying $\theta = e^{-\lambda^2 z}R(r)$ gives modes built from [[kummer-function|Kummer's function]] ([DLMF 13.2.2](dlmf:13.2.2)):

$$R(r) = e^{-\lambda r^2/2}\,M\!\big(\tfrac12 - \tfrac14\lambda,\ 1,\ \lambda r^2\big), \qquad R(1) = 0 \ \Rightarrow\ \lambda = 2.704,\ 6.679,\ 10.673,\ \ldots$$

- **Far from the inlet** only the first mode is left and the Nusselt number is $\mathrm{Nu} = hD/k = \tfrac12\lambda_0^2 = 3.657$.
- **Near the inlet** the layer is thin compared with the radius, and $\mathrm{Nu} \approx 1.077\,(x^*)^{-1/3}$, Lévêque's result. The mean value from the inlet is one and a half times that.
- **In between**, the local value comes within 5 % of 3.657 at $x^* = 0.0335$. That is the thermal entry length: $L = 0.0335\,D\,\mathrm{Re}\,\mathrm{Pr}$.

## Why oil is different {#oil}

<p class="takeaway">The entry length is proportional to the Prandtl number. For water it can be a few diameters or a few metres. For oil it is often longer than the whole pipe.</p>

| Case | Re | Pr | Entry length | Mean Nu | Outlet | Outlet if Nu were 3.66 |
|---|---|---|---|---|---|---|
| ISO VG 46 oil, 10 mm × 3 m, 2 L/min, 70 °C in, wall 30 °C | 203 | 272 | 18.5 m | 8.70 | 63.1 °C | 66.9 °C |
| Water–glycol, 8 mm × 2 m, 1 L/min, 30 °C in, wall 60 °C | 1270 | 18.9 | 6.5 m | 7.07 | 37.6 °C | 34.2 °C |
| Water microchannel, 0.5 mm × 50 mm, 0.03 L/min, 25 °C in, wall 60 °C | 1930 | 4.3 | 140 mm | 6.77 | 34.7 °C | 30.6 °C |
| Blood warmer, 3 mm × 1.5 m, 0.15 L/min, 10 °C in, wall 40 °C | 318 | 24 | 780 mm | 4.43 | 30.4 °C | 28.3 °C |

The oil gives up 388 W. With the fully developed value you would have predicted 172 W, and chosen a pipe 2.4 times as long as needed for the same cooling.

**Cutting a long pipe into short ones helps.** Each new inlet starts a new thin layer. That is the reason for offset strip fins and for the stirring inserts sold for oil coolers.

## Assumptions and range {#range}

- **Laminar:** Re below about 2300. Above that, turbulence mixes the liquid and this solution does not apply. The page warns you.
- **Velocity profile already formed.** This is right for oils: in the first example the velocity settles within about ten diameters, while the temperature takes nearly two thousand. With water, both develop together near the inlet and real heat transfer is somewhat higher.
- **Constant wall temperature from x = 0.** With uniform heat flux instead (an electric heater), the far value is 48/11 = 4.36.
- **Constant properties.** Oil cooled at the wall is thicker there. Sieder and Tate's correction, $(\mu/\mu_w)^{0.14}$, takes about 20 % off the first example.
- **No natural convection.** In wide, slow, horizontal pipes with a large temperature difference, warm liquid rises and mixes, which raises Nu.

## Related {#related}

<ul class="keyline">
<li><b>[[colebrook-friction|Pipe friction]]</b>the pressure drop; in laminar flow, simply f = 64/Re</li>
<li><b>[[pulsatile-pipe-flow|Pulsating pipe flow]]</b>the other classical laminar problem in a pipe, with Bessel functions of complex argument</li>
<li><b>[[plane-wall-conduction|Conduction in a plate]]</b>the same picture with time in place of distance</li>
</ul>
