---
id: pendulum-large-amplitude
title: Large-amplitude pendulum
short: Large-swing pendulum
glyph: pendulum
type: application
status: checked
domains: [dynamics]
group: Single-degree-of-freedom systems
summary: The textbook period 2π√(L/g) only holds for small swings. How much longer a big swing takes, and how quickly the simple formula drifts out of step.
keywords: [pendulum period, nonlinear oscillator, large amplitude, swinging arm, crane load, elliptic integral, small-angle approximation]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: elliptic-integrals }
  - { type: generalization-of, target: mass-spring-damper, note: nonlinear restoring force }
  - { type: uses, target: ode-integration }
verification: Period from K checked against RK4 integration of the full equation at 10°, 90° and 170° (1e-6); small-angle limit, the series 1 + θ0²/16 + 11θ0⁴/3072, and the 1 %, 15 % and 18 % statements checked in src/numerics/elliptic.test.ts.
---

::widget{name="pendulum"}

## The exact period {#period}

<p class="takeaway">Gravity's pull along the swing is g sin θ, not g θ. The difference makes large swings slower, and the exact period is a complete elliptic integral. The grey ghost follows the small-angle formula and steadily pulls ahead.</p>

$$T = 4\sqrt{\frac{L}{g}}\,K\!\Big(\sin\frac{\theta_0}{2}\Big), \qquad T_0 = 2\pi\sqrt{\frac{L}{g}}$$

<details class="maths"><summary>Small-angle expansion</summary>

$T/T_0 \approx 1 + \theta_0^2/16 + 11\theta_0^4/3072$. The simple formula is about 1 % short at 23° and 15 % short at 90°, where the true period is 18 % longer than $T_0$; near 180° the period grows without bound, as $K(k)$ does when $k \to 1$.

</details>

## Where it matters {#practice}

<ul class="keyline">
<li><b>Swinging loads</b>cranes and hoists with large sway</li>
<li><b>Robot links</b>a passive joint swinging under gravity</li>
<li><b>Clocks and sensors</b>amplitude changes the rate</li>
<li><b>Same idea</b>any oscillator whose restoring force is not proportional to displacement</li>
</ul>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Point mass on a rigid, massless rod</b>a rope or cable goes slack above 90°, where the tension mg cos θ<sub>0</sub> at release is negative, so the large-angle results need a rigid link</li>
<li><b>Real bodies</b>a swinging link or load is a compound pendulum: use the equivalent length L = I<sub>pivot</sub>/(m d), with d the distance from the pivot to the centre of mass</li>
<li><b>No damping, released from rest</b>friction slowly lowers the amplitude and with it the period</li>
</ul>
