---
id: needle-probe
title: Thermal conductivity by needle probe
short: Needle probe
glyph: line-source
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: "Push a thin heated needle into soil, rock or a powder and watch its temperature. After tens of seconds to a few minutes it rises in a straight line against ln t, with slope q/(4πk): the line-source solution E₁, and how ground-source heat pumps, buried cables and lab samples get their conductivity."
keywords: [needle probe, thermal needle, transient line source, hot wire, thermal conductivity measurement, soil thermal conductivity, ASTM D5334, exponential integral, line heat source, ground-source heat pump, buried cable]
facets: { equation: [diffusion], geometry: [line] }
relations:
  - { type: uses, target: exponential-integral, note: "ΔT = q/(4πk) · E₁(a²/4αt)" }
  - { type: uses, target: heat-equation }
  - { type: related-identity, target: semi-infinite-heating, note: "the plane-surface counterpart: a constant heat flux gives ierfc instead of E₁" }
references:
  - { label: "D. Zhao, X. Qian, X. Gu, S. A. Jajja, R. Yang, Measurement techniques for thermal conductivity and interfacial thermal conductance of bulk and thin film materials (arXiv 1605.08469, 2016)", url: "https://arxiv.org/abs/1605.08469", kind: other }
  - { label: "ASTM D5334: thermal conductivity of soil and rock by thermal needle probe", url: "https://standards.iteh.ai/catalog/standards/astm/f2e986eb-ebde-4b40-a9a3-9b67674df24e/astm-d5334-22ae1", kind: other }
verification: "The temperature rise is the library's E₁ (tested against 50-digit mpmath to 3 × 10⁻¹⁵). The slope of one e-fold of time at small u, the derivative dΔT/d ln t = (q/4πk) e^{−u}, and the fitted conductivities quoted below are tested in src/numerics/lambertw.test.ts."
---

::widget{name="needle-probe"}

## The measurement {#line-source}

<p class="takeaway">A heater wire inside a thin needle gives out q watts per metre from time zero; a thermistor in the needle records its temperature. In an infinite medium around an infinitely thin line, the temperature rise at radius r is an exponential integral.</p>

$$\Delta T(r, t) = \frac{q}{4\pi k}\,E_1\!\left(\frac{r^2}{4\alpha t}\right), \qquad \alpha = \frac{k}{\rho c}.$$

For small $u = r^2/4\alpha t$, $E_1(u) \approx -\gamma - \ln u$ ([[exponential-integral|exponential integral]]), so

$$\Delta T \approx \frac{q}{4\pi k}\left(\ln\frac{4\alpha t}{r^2} - \gamma\right), \qquad \Delta T(t_2) - \Delta T(t_1) = \frac{q}{4\pi k}\ln\frac{t_2}{t_1}.$$

The slope of $\Delta T$ against $\ln t$ is $q/(4\pi k)$, so $k$ follows from the slope alone. Neither $\alpha$ nor the exact radius is needed, and any constant offset in the reading drops out (Zhao et al., eqs. 7–10). So the method is absolute in principle. In practice ASTM D5334 still has each probe checked against a reference material (glycerine or dry Ottawa sand) and requires agreement within 5 %.

## Why early data are thrown away {#window}

<p class="takeaway">The straight line is only the late-time form. Differentiating E₁ gives the exact slope at any time: (q/4πk)·e<sup>−u</sup>. A fit made while u is not yet small sees a shallower slope and overestimates k by about the factor e<sup>u</sup>, with u taken near the middle of the fitting window (in log time).</p>

- **Moist sand (illustrative):** $k = 1.5$ W/(m K), $\rho c = 2.5$ MJ/(m³ K), a 0.6 mm needle radius and 5 W/m. Fitting from 20 to 60 s ($u = 0.0075$ at the start, 0.0043 at the log-middle, 35 s) gives $k = 1.507$, 0.45 % high, as $e^{0.0043}$ predicts. The needle warms by only 1.4 K.
- **The same test fitted from 0.2 to 2 s** ($u = 0.75$ at the start, 0.24 at the log-middle) gives $1.95$, 30 % high; $e^{0.24}$ predicts 27 %. The widget's preset shows the curve still bending.
- **Dry soil (illustrative):** $k = 0.3$, $\rho c = 1.3$ MJ/(m³ K), 2 W/m, fitted over 20–60 s: 1.2 % high, because heat spreads more slowly ($u = 0.020$ at 20 s, 0.011 at 35 s).

## Assumptions {#limits}

<ul class="keyline">
<li><b>An ideal line source</b>a real needle has its own heat capacity, and there is a contact resistance between needle and soil. Both distort the first seconds, a second reason the start of the record is discarded</li>
<li><b>An infinite medium</b>the sample must be large compared with the distance heat travels in the test, about √(4αt): around a centimetre for a one-minute test in moist sand. The far end of the record bends away from the line when heat reaches a boundary</li>
<li><b>Nothing else moves</b>ASTM D5334 warns that heating can drive moisture away from the needle and melt ice in frozen samples; both change k during the test. Keeping the power and heating time small limits this</li>
<li><b>Isotropic material</b>layered soils and rocks conduct differently along and across their bedding; the needle measures √(k₁k₂), the geometric mean of the two principal conductivities across it</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[laser-flash|Laser flash]]</b>the usual method for solid, dense materials: a thin disc, a flash of light and a time of milliseconds</li>
</ul>
