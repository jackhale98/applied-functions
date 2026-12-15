---
id: theis-well
title: Drawdown around a pumped well (Theis)
short: Pumped well (Theis)
glyph: drawdown
type: application
status: checked
domains: [fluids]
group: Groundwater
summary: "Switch on a pump in a confined aquifer and the water level drops in a widening cone. Theis's 1935 solution gives the drawdown everywhere as (Q/4πT) W(u), where the 'well function' W(u) is the exponential integral E₁: the same curve as a heated wire in a solid."
keywords: [Theis equation, well function, W(u), exponential integral, drawdown, cone of depression, pumping test, aquifer test, transmissivity, storativity, Cooper–Jacob, groundwater, confined aquifer, hydrogeology]
facets: { equation: [diffusion], geometry: [line] }
relations:
  - { type: uses, target: exponential-integral, note: "the well function W(u) = E₁(u)" }
  - { type: uses, target: heat-equation, note: "radial diffusion of pressure head, with S/T in place of 1/α" }
references:
  - { label: "C. D. McElwee, The Theis equation: evaluation, sensitivity to storage and transmissivity, and automated fit of pumptest data, Kansas Geological Survey Ground Water Series 3 (1980)", url: "https://www.kgs.ku.edu/Publications/Bulletins/GW3", kind: other }
  - { label: "Groundwater Project, Groundwater Resource Development, ch. 4: Storage depletion", url: "https://books.gw-project.org/groundwater-resource-development/?p=111", kind: other }
  - { label: "Wikipedia: Aquifer test", url: "https://en.wikipedia.org/wiki/Aquifer_test", kind: wikipedia }
verification: "The well function is the library's E₁, tested against 50-digit mpmath to 3 × 10⁻¹⁵. The drawdown formula, the Cooper–Jacob error figures (1 % at u = 0.030, 0.25 % at 0.01, 0.1 % at 0.0048) and the rise per log cycle are tested in src/numerics/lambertw.test.ts; the worked numbers below come from the same code."
---

::widget{name="theis-well"}

## The problem {#theis}

<p class="takeaway">A confined aquifer is a water-bearing layer sealed above and below, so pumping lowers its pressure rather than draining it. The pressure head then spreads outwards by diffusion, and the well acts as a line sink switched on at t = 0.</p>

Charles Theis wrote down the solution in 1935, drawing on the heat-conduction literature (Wikipedia, Aquifer test). The drawdown $s$ at distance $r$ and time $t$ after pumping starts at a steady rate $Q$ is

$$s = \frac{Q}{4\pi T}\,W(u), \qquad u = \frac{r^2 S}{4Tt}, \qquad W(u) = \int_u^\infty \frac{e^{-x}}{x}\,dx = E_1(u).$$

$T$ is the transmissivity (how easily the whole thickness of the aquifer passes water, m²/s or m²/day) and $S$ the storativity (the water released per unit area per metre of head drop). A confined aquifer releases water only by the slight expansion of the water and compression of the rock, so $S$ is small: typically $5 \times 10^{-5}$ to $5 \times 10^{-3}$, against 0.01 to 0.30 for an unconfined aquifer that drains (Freeze and Cherry, as quoted by the Groundwater Project). The well function $W$ is the [[exponential-integral|exponential integral]] $E_1$; outside hydrogeology it is also known as the incomplete gamma function $\Gamma(0, u)$.

## The straight line {#jacob}

<p class="takeaway">Once u is small (late times, or near the well), W(u) ≈ −γ − ln u, so the drawdown rises by the same amount, 2.303Q/(4πT), every time t grows tenfold. That straight line on a log-time plot is how T is read from a pumping test.</p>

This is the Cooper–Jacob approximation. McElwee states its condition as $u \ll 1$. Computed here, it is within 1 % of the full solution for $u < 0.030$, 0.25 % at $u = 0.01$ and 0.1 % for $u < 0.0048$. The slope gives $T$, and where the straight line crosses zero drawdown gives $S$.

- **Town supply well (illustrative).** $Q = 20$ L/s, $T = 500$ m²/day, $S = 10^{-4}$. One day in, an observation well 100 m away is down 1.93 m ($u = 5 \times 10^{-4}$, $W = 7.02$). The straight line is already within 0.01 %, and the drawdown grows by 0.63 m for every tenfold increase in time.
- **The same well after 10 minutes.** $u = 0.072$: only 0.58 m down, and the straight line is 3.3 % low. Early data must be fitted with the full Theis curve.
- **A small well in fractured rock (illustrative).** $Q = 1$ L/s but $T = 10$ m²/day, with $S = 5 \times 10^{-4}$: 3.4 m of drawdown 30 m away after 3 days. Low transmissivity costs far more than low flow saves.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Ideal aquifer</b>confined, of uniform thickness, homogeneous and isotropic, unlimited in extent; water released instantly from storage as the head falls</li>
<li><b>Ideal well</b>fully penetrating, of negligible radius, pumped at a constant rate; the drawdown inside a real well also includes losses through the screen</li>
<li><b>Real aquifers have edges</b>rivers recharge them and faults or clay lenses bound them. Both bend the late-time line away from straight, which is how pumping tests find them</li>
<li><b>Leaky confining layers</b>real clays pass some water. Leakage from the layers above and below feeds the cone, so the drawdown levels off instead of rising along the straight line (Hantush's leaky-aquifer solution)</li>
<li><b>Unconfined aquifers</b>drain by gravity as well as by compression, with a far larger storage (0.01 to 0.30) and a delayed response; they need a different solution</li>
</ul>
