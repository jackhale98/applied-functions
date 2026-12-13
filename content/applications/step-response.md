---
id: step-response
title: Step-response design
short: Step-response specs
glyph: spec-box
type: application
status: checked
domains: [control]
group: System response
summary: Turn “at most 10 % overshoot, settled in 2 seconds” into where the poles must sit, then drag them there and check.
keywords: [overshoot, settling time, rise time, pole placement, control specification, PID tuning, damping ratio, closed loop, servo tuning, design region]
facets: { equation: [ode1, ode2], geometry: [lumped] }
relations:
  - { type: uses, target: second-order-ode }
  - { type: uses, target: laplace-transform }
  - { type: analogous-to, target: mass-spring-damper }
verification: Rise time against a direct scan, first-order rise time τ ln 9, and the inversion of the overshoot formula are checked in src/numerics/motor.test.ts; overshoot and exact settling time in src/numerics/oscillator.test.ts.
---

::widget{name="step-design"}

## Specs become a region {#region}

<p class="takeaway">Each requirement fences off part of the complex plane. Less overshoot means a narrower wedge around the negative real axis; faster settling means the poles must sit further left. Any pole pair in the shaded area meets both.</p>

$$\%\mathrm{OS} \le p \iff \zeta \ge \frac{-\ln p}{\sqrt{\pi^2 + \ln^2 p}}, \qquad T_s \approx \frac{4}{\zeta\omega_n} = \frac{4}{|\sigma|}$$

## The approximation, checked {#exact}

<p class="takeaway">The 4/|σ| settling rule is approximate. The readout uses the exact settling time of the response, so poles just inside the boundary can still miss: try it.</p>

## In practice {#practice}

<ul class="keyline">
<li><b>Closed-loop poles</b>are what a controller moves; this page shows where to put them</li>
<li><b>Dominant pair</b>extra poles far to the left barely change the response</li>
<li><b>First-order systems</b>never overshoot; rise time is τ ln 9 ≈ 2.2τ</li>
<li><b>Same maths</b>[[mass-spring-damper]], [[dc-motor-response|DC motor]], [[rlc-transient|RLC]]</li>
</ul>
