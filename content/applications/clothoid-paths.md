---
id: clothoid-paths
title: Smooth robot and vehicle paths with clothoids
short: Clothoid paths
glyph: curvature-ramp
type: application
status: checked
domains: [dynamics]
group: Robot dynamics
summary: Paths whose curvature changes gradually, so steering and lateral acceleration never jump. The same curve as railway transitions and optical diffraction.
keywords: [path planning, trajectory, clothoid, Euler spiral, curvature continuity, G2 continuity, mobile robot, AGV, autonomous vehicle, transition curve, steering, lateral jerk, spiral easement]
facets: { equation: [algebraic], geometry: [lumped] }
relations:
  - { type: uses, target: fresnel-integrals }
  - { type: uses, target: gauss-quadrature, note: segments where the Fresnel form would cancel }
verification: Turn geometry checked by brute-force integration of the heading, by curvature recovered from neighbouring path points, and by exact limits (no transition gives the plain arc; Ls = RΔ leaves no arc). The exit lies on the second straight with heading Δ; p ≈ Ls²/(24R) and q ≈ Ls/2 within 1 % for Ls ≤ R; jerk v³/(R·Ls) and steering rate vW/(R·Ls) checked by finite differences (src/numerics/fresnel.test.ts).
---

::widget{name="clothoid-turn"}

## Why a plain arc is not enough {#problem}

<p class="takeaway">A straight joined directly to a circular arc keeps the heading continuous, but the curvature jumps from 0 to 1/R. At speed v the lateral acceleration jumps by v²/R, and a car-like robot would have to swing its steering to a new angle instantly. It cannot, so it either slows to a stop to steer or runs wide of the planned path.</p>

Set the transition length to zero in the figure to see the step.

## The clothoid transition {#transition}

<p class="takeaway">Let the curvature grow in proportion to distance over a length L<sub>s</sub>. Lateral acceleration then rises at a constant jerk and the steering turns at a finite rate. The curve that does this is the Cornu spiral of the Fresnel integrals.</p>

$$\kappa(s) = \frac{s}{R\,L_s}, \qquad x + iy = A\sqrt{\pi}\,\Big[C\Big(\frac{s}{A\sqrt{\pi}}\Big) + i\,S\Big(\frac{s}{A\sqrt{\pi}}\Big)\Big], \qquad A^2 = R\,L_s$$

$$j = \frac{d}{dt}\big(v^2\kappa\big) = \frac{v^3}{R\,L_s}, \qquad \dot\delta_{\max} = \frac{v\,W}{R\,L_s}$$

The steering rate is for a bicycle model with wheelbase $W$ ($\tan\delta = W\kappa$); it is largest where the transition begins. See [[fresnel-integrals#clothoid]] for why the spiral has linearly growing curvature.

<details class="maths"><summary>Geometry of a symmetric turn</summary>

Each transition turns the heading by $\tau = L_s/(2R)$, so the circular arc turns $\Delta - 2\tau$. With $L_s = R\Delta$ nothing is left of the arc and the turn is two spirals back to back.

The transitions push the arc inward by $p$ and shift its centre along the entry straight by $q$:

$$p \approx \frac{L_s^2}{24R}, \qquad q \approx \frac{L_s}{2}, \qquad T_s = (R + p)\tan\frac{\Delta}{2} + q$$

where $T_s$ is the distance from the start of the transition to the corner where the two straights meet. The approximations are within 1 % for $L_s \le R$; the figure uses the exact values.

A general segment, with any starting curvature and any rate of change, has a closed form in $C$ and $S$ after completing the square in the heading. When the rate is tiny compared with the curvature already present, that form subtracts nearly equal values of $C$ and $S$, so those segments are integrated by [[gauss-quadrature|Gaussian quadrature]] instead.

</details>

## Choosing the transition length {#design}

<p class="takeaway">Halving the transition doubles the jerk. For a jerk limit j<sub>max</sub>, L<sub>s</sub> ≥ v³/(R·j<sub>max</sub>). Speed enters cubed: twice the speed needs eight times the transition for the same jerk on the same radius.</p>

<ul class="keyline">
<li><b>Path planners</b>clothoid pieces join lines and arcs with continuous curvature (G2 continuity)</li>
<li><b>Roads and railways</b>the same transitions between straights and bends</li>
<li><b>Price</b>the curve itself is L<sub>s</sub> longer than the plain arc but starts about L<sub>s</sub>/2 earlier on each straight, so the drive between the same two points barely changes (it is slightly shorter). The arc is pulled in by p ≈ L<sub>s</sub>²/(24R), and at mid-turn the path sits p/cos(Δ/2) further toward the centre of the turn (1.41p for 90°): check clearance to walls and racking</li>
<li><b>Not included</b>wheel slip, speed changes through the turn, and how fast a real steering actuator can move</li>
</ul>
