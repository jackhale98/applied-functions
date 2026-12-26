---
id: convective-cooling-biot
title: Cooling with surface convection (finite Biot number)
short: Convective cooling
glyph: cos
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A wall, bar or ball losing heat to a fluid through a coefficient h. The Biot number decides whether the inside or the surface limits the cooling; the decay rates are roots of equations such as λ tan λ = Bi.
keywords: [Biot number, convection, heat transfer coefficient, Heisler chart, quench, air cooling, water cooling, eigenvalues, transcendental equation, Robin boundary condition]
facets: { equation: [diffusion], geometry: [slab, cylinder, sphere] }
relations:
  - { type: generalization-of, target: plane-wall-conduction }
  - { type: generalization-of, target: cylinder-conduction }
  - { type: generalization-of, target: sphere-conduction }
  - { type: uses, target: root-finding }
  - { type: uses, target: bessel-j }
  - { type: uses, target: spherical-bessel }
verification: Eigenvalues checked against 40-digit bisection (mpmath) to 1e-14 for Bi from 0.01 to 100 and against textbook values at Bi = 1; one root per bracket for 200 modes. The temperature series is checked against an independent finite-volume solver with a convective surface (5e-4), the surface condition, the initial state, an energy balance and both limits (src/numerics/biot.test.ts).
---

::widget{name="biot-cooling"}

## Inside or outside: the Biot number {#biot}

<p class="takeaway">Heat has to cross two resistances in series: conduction to the surface, then convection into the fluid. Their ratio is the Biot number. Small Bi: the surface is the bottleneck and the body stays nearly uniform. Large Bi: the inside is the bottleneck and the surface snaps to the fluid temperature.</p>

$$\mathrm{Bi} = \frac{hL}{k} = \frac{L/k}{1/h}, \qquad -k\frac{\partial T}{\partial r}\bigg|_\text{surface} = h\,(T_s - T_\infty)$$

Here $L$ is the half-thickness of a wall or the radius of a cylinder or sphere. With Bi → ∞ the surface is held at $T_\infty$: the [[plane-wall-conduction|wall]], [[cylinder-conduction|cylinder]] and [[sphere-conduction|sphere]] pages. With Bi → 0 the body cools as one lump: [[lumped-capacitance]].

## Same shapes, new decay rates {#modes}

<p class="takeaway">The modes are still cosines, J₀ or sin z / z, but the surface no longer forces them to zero. Each decay rate λ<sub>n</sub> is the root of an equation that mixes λ and Bi, and has to be found numerically.</p>

$$\theta = \frac{T - T_\infty}{T_i - T_\infty} = \sum_{n=1}^{\infty} C_n\,X(\lambda_n\rho)\,e^{-\lambda_n^2\mathrm{Fo}}$$

<div class="scroll"><table class="wtable">
<thead><tr><th>Shape</th><th>X(z)</th><th>λ<sub>n</sub> solves</th><th>C<sub>n</sub></th></tr></thead>
<tbody>
<tr><td>Wall</td><td>cos z</td><td>λ tan λ = Bi</td><td>4 sin λ / (2λ + sin 2λ)</td></tr>
<tr><td>Cylinder</td><td>J₀(z)</td><td>λ J₁(λ) / J₀(λ) = Bi</td><td>(2/λ) J₁ / (J₀² + J₁²)</td></tr>
<tr><td>Sphere</td><td>sin z / z</td><td>1 − λ cot λ = Bi</td><td>4 (sin λ − λ cos λ) / (2λ − sin 2λ)</td></tr>
</tbody></table></div>

::widget{name="biot-roots"}

<details class="maths"><summary>Show where these come from</summary>

Separating variables in the [[heat-equation]] gives the same mode shapes as with a fixed surface. The surface condition $-\partial\theta/\partial\rho = \mathrm{Bi}\,\theta$ at $\rho = 1$ then becomes the eigenvalue equation: for the wall, $\lambda\sin\lambda = \mathrm{Bi}\cos\lambda$. The coefficients follow from [[orthogonality]] of the modes, which still holds with this boundary condition.

Heat leaving the surface is heat lost from the inside, which gives a check that the tests use: $d\bar\theta/d\mathrm{Fo} = -(d+1)\,\mathrm{Bi}\,\theta_s$, with $d = 0, 1, 2$ for the wall, cylinder and sphere.

</details>

## Finding the roots reliably {#roots}

<p class="takeaway">Each equation is rewritten without poles, for the wall λ sin λ − Bi cos λ = 0. The n-th root then lies alone in a known bracket, and a bracketing solver cannot miss it or jump to its neighbour.</p>

<ul class="keyline">
<li><b>Wall</b>((n − 1)π, (n − ½)π)</li>
<li><b>Cylinder</b>between the (n − 1)-th zero of J₁ and the n-th zero of J₀</li>
<li><b>Sphere</b>((n − 1)π, nπ)</li>
<li><b>Solver</b>Illinois regula falsi: secant steps that never leave the bracket ([[root-finding]])</li>
</ul>

As Bi grows, each root slides to the right end of its bracket, which is the fixed-surface value. As Bi shrinks, the first root falls towards zero with $\lambda_1^2 \approx (d+1)\,\mathrm{Bi}$, the lumped limit.

## Assumptions {#limits}

<ul class="keyline">
<li><b>One h</b>the same coefficient over the whole surface and constant in time</li>
<li><b>Constant properties</b>k, ρ, c<sub>p</sub> fixed</li>
<li><b>Radial flow</b>a long cylinder, a wide wall, a whole sphere</li>
<li><b>No radiation, no boiling</b>both make h depend on temperature. In a real water quench boiling dominates the early cooling, so the water-quench preset is a rough constant-h estimate</li>
<li><b>Uniform start, steady fluid</b>the body starts at one temperature and the fluid temperature and h stay constant</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[laminar-pipe-heat-transfer|Laminar pipe heat transfer]]</b>where h comes from when the fluid runs in a tube</li>
<li><b>[[thermal-radiation-bands|Thermal radiation in a band]]</b>the heat that leaves by radiation, and how a camera reads it</li>
</ul>
