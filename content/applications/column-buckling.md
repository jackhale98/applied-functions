---
id: column-buckling
title: Column buckling
glyph: modes
type: application
status: checked
domains: [structures]
group: Beams and columns
summary: "When a slender strut, actuator rod or post suddenly bows sideways. Euler's critical load π²EI/(KL)² for long columns, the Johnson parabola for short ones, and effective-length factors from 0.5 to 2 set by the ends."
keywords: [Euler buckling, critical load, effective length, K factor, slenderness ratio, radius of gyration, Johnson parabola, actuator rod, strut, compression member, tan λ = λ]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: beam-equation }
  - { type: uses, target: root-finding, note: "tan λ = λ for a fixed–pinned column" }
  - { type: related-identity, target: spherical-bessel, note: "tan λ = λ also gives the zeros of j₁" }
verification: Critical loads for all four end conditions checked against an independent finite-element model (40 Hermite elements with geometric stiffness) to 1e-6; tan λ = λ against the first zero of the spherical Bessel j₁ to 1e-13; mode shapes satisfy the buckling equation and their ends; the Johnson parabola's tangency and the worked examples are tested in src/numerics/buckling.test.ts.
---

::widget{name="buckling"}

## The buckling load {#euler}

<p class="takeaway">A straight column under an axial load P stays straight until P reaches a critical value. Above it, a bent shape is also in equilibrium and the column bows sideways. For long columns that value is Euler's load.</p>

A sideways deflection $w$ lets the load bend the column, and the [[beam-equation|beam equation]] with an axial load becomes

$$EI\,w'''' + P\,w'' = 0, \qquad k^2 = \frac{P}{EI}, \qquad w = A + Bx + C\cos kx + D\sin kx.$$

The four end conditions leave a nonzero $w$ only when $\lambda = kL$ solves a characteristic equation. The lowest root gives

$$P_{cr} = \frac{\lambda^2 EI}{L^2} = \frac{\pi^2 EI}{(KL)^2}, \qquad K = \frac{\pi}{\lambda}.$$

| Ends | Equation | λ | K |
|---|---|---|---|
| Pinned–pinned | $\sin\lambda = 0$ | π | 1 |
| Fixed–free (flagpole) | $\cos\lambda = 0$ | π/2 | 2 |
| Fixed–pinned | $\tan\lambda = \lambda$ | 4.4934 | 0.699 |
| Fixed–fixed | $\lambda\sin\lambda = 2(1 - \cos\lambda)$ | 2π | 0.5 |

Fixing both ends quadruples a pinned column's load, and a flagpole carries a quarter of it. $\tan\lambda = \lambda$ is solved as $\sin\lambda - \lambda\cos\lambda = 0$, which has no poles ([[root-finding]]). Its first root, 4.4934, is also the first zero of the [[spherical-bessel|spherical Bessel function]] $j_1$.

## Short columns {#johnson}

<p class="takeaway">A short, stocky column yields before it buckles elastically. The Johnson parabola bridges the yield stress and Euler's curve, and touches the Euler curve where both give half the yield stress.</p>

With the slenderness $KL/r$, where $r = \sqrt{I/A}$ is the radius of gyration,

$$\sigma_{cr} = \frac{\pi^2 E}{(KL/r)^2} \ \text{(Euler)}, \qquad \sigma_{cr} = \sigma_y - \left(\frac{\sigma_y}{2\pi}\right)^2\frac{(KL/r)^2}{E} \ \text{(Johnson)},$$

with the switch at $(KL/r)_t = \sqrt{2\pi^2E/\sigma_y}$. For structural steel ($E = 200$ GPa, $\sigma_y = 250$ MPa) this is $KL/r = 126$.

Take a 20 mm steel rod, pinned at both ends:

- **1 m long:** $KL/r = 200$, so it is in Euler's range and buckles at 15.5 kN.
- **300 mm long:** $KL/r = 60$, in the Johnson range: 222 MPa, or 69.6 kN. Euler's formula alone would claim 172 kN, well above what the rod can carry.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Perfectly straight, centric load</b>real columns are slightly crooked and loaded slightly off-centre. They bend from the start and fail below the ideal load, most of all near the transition slenderness. Design codes use reduced column curves for this reason</li>
<li><b>Ideal ends</b>a real "fixed" end rotates a little, so codes recommend effective-length factors larger than the ideal 0.5, 0.699 and 2</li>
<li><b>No local buckling</b>thin-walled tubes and open sections can crumple or twist before the whole column bows; that needs other checks</li>
<li><b>Johnson is an empirical fit</b>the parabola was the AISC allowable-stress column formula until 2005 and is still common in aerospace practice, but it is not the curve of current steel codes (AISC 360, Eurocode 3)</li>
<li><b>Buckles about the weaker axis</b>for a rectangle the widget uses the thinner side as the bending depth</li>
</ul>
