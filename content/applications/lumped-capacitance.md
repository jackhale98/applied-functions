---
id: lumped-capacitance
title: Lumped-capacitance cooling
short: Lumped cooling
glyph: exp-decay
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: When the surface, not the inside, limits heat flow (small Biot number), the whole body cools as one lump with a single time constant. How small is small enough, measured against the full solution.
keywords: [time constant, thermocouple response, small Biot number, Newton cooling, lumped model, first-order system, sensor lag, ball bearing cooling]
facets: { equation: [ode1], geometry: [lumped] }
relations:
  - { type: uses, target: exponential-function }
  - { type: special-case-of, target: convective-cooling-biot }
  - { type: analogous-to, target: rc-circuit-transient }
verification: Compared with the full convective series (src/numerics/biot.ts) for wall, cylinder and sphere. The error bounds quoted on this page, the always-optimistic cooling time, and the worked steel-ball example are tested in src/numerics/biot.test.ts.
---

::widget{name="biot-cooling" focus="lumped"}

## One temperature, one time constant {#model}

<p class="takeaway">If the inside conducts heat much faster than the surface can hand it to the fluid, the body stays nearly uniform. Then heat stored equals heat lost, and the temperature decays exponentially.</p>

$$\rho c_p V\,\frac{dT}{dt} = -hA\,(T - T_\infty) \quad\Rightarrow\quad \frac{T - T_\infty}{T_i - T_\infty} = e^{-t/\tau}, \qquad \tau = \frac{\rho c_p V}{hA}$$

The volume-to-area ratio $V/A$ is $L$ for a wall of half-thickness $L$, $R/2$ for a long cylinder and $R/3$ for a sphere. A 1 mm steel ball in still air has $h \approx 60$ W/(m² K): small bodies see a higher $h$ than the textbook 2–25 for free convection, because conduction through the air alone gives a Nusselt number of 2, $h \ge 2k_{air}/D \approx 52$. Its $\tau = \rho c_p D/(6h) \approx 10$ s, and the full solution agrees with $e^{-1}$ after one time constant to $10^{-4}$.

The same equation describes a capacitor charging through a resistor: see [[rc-circuit-transient]].

## How small must Bi be? {#accuracy}

<p class="takeaway">The usual rule is Bi < 0.1, with Bi = h(V/A)/k. Measured against the full solution at that limit, the lumped answer is never more than about 2 % of the initial difference away from the true mean. But it always predicts cooling slightly too fast, and the inside is far from uniform.</p>

<div class="scroll"><table class="wtable">
<thead><tr><th>At Bi = 0.1 (on V/A)</th><th>Wall</th><th>Cylinder</th><th>Sphere</th></tr></thead>
<tbody>
<tr><td>Largest error in the mean (of T<sub>i</sub> − T<sub>∞</sub>)</td><td colspan="3">under 2.2 %</td></tr>
<tr><td>Largest centre–surface difference (of T<sub>i</sub> − T<sub>∞</sub>)</td><td>5 %</td><td>9 %</td><td>12 %</td></tr>
<tr><td>Time for the mean to cool 95 % of the way: lumped is short by</td><td>3 %</td><td>5 %</td><td>6 %</td></tr>
<tr><td>… and at Bi = 0.3</td><td>9 %</td><td>13 %</td><td>16 %</td></tr>
</tbody></table></div>

The reason is the decay rate. The true slowest mode decays at $\lambda_1^2\,\alpha/L^2$ ($L$ the half-thickness, or $R$ for a cylinder or sphere), a little slower than the lumped $1/\tau$, so the relative error grows the longer you wait. The instrument above shows the error for your own inputs.

## When it fails {#fails}

<p class="takeaway">A 50 mm steel bar quenched in water has Bi ≈ 1.4 on V/A, far outside the lumped range. Five seconds in, its surface has made about 60 % of its drop towards the water temperature while the centre has made only 5 %. Use the full solution on [[convective-cooling-biot]].</p>

<ul class="keyline">
<li><b>Good fits</b>small metal parts in air, thermocouple beads, thin sheets</li>
<li><b>Poor fits</b>quenching in water or oil, plastics and ceramics of any real size</li>
<li><b>Also assumed</b>constant h and properties, no radiation or phase change</li>
</ul>
