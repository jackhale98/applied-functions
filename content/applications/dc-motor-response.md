---
id: dc-motor-response
title: DC motor speed and current
short: DC motor response
glyph: torque-speed
type: application
status: checked
domains: [electrical, control]
group: Motors and actuators
summary: Switch a brushed DC motor on, then load it. How fast it spins up, why the current spikes at start, and how much it slows under load.
keywords: [brushed DC motor, permanent magnet motor, back EMF, torque constant, inrush current, start-up current, stall torque, no-load speed, gearmotor, servo, time constant]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: second-order-ode }
  - { type: uses, target: exponential-function }
  - { type: analogous-to, target: rlc-transient }
  - { type: analogous-to, target: mass-spring-damper }
verification: The two-state model is integrated with RK4 and checked against the closed-form second-order speed response (1e-6 relative), steady states with and without load, an energy balance (input = copper loss + friction + load work + stored energy, to 1e-4), stall values, and the start-up current peak of the default motor (10.0 A at 1.33 ms, against V/R = 12 A) (src/numerics/motor.test.ts).
---

::widget{name="dc-motor"}

## Two coupled lags {#model}

<p class="takeaway">The winding's inductance delays the current; the rotor's inertia delays the speed. The back-EMF Kω ties them together, so speed responds to voltage like a second-order system.</p>

$$L\frac{di}{dt} = V - Ri - K\omega, \qquad J\frac{d\omega}{dt} = Ki - b\omega - T_{\text{load}}$$

$$\frac{\Omega(s)}{V(s)} = \frac{K}{LJ\,s^2 + (RJ + Lb)\,s + (Rb + K^2)}$$

Its natural frequency and damping ratio follow from the [[second-order-ode|second-order standard form]]; most small motors are overdamped, because the electrical time constant L/R is much shorter than the mechanical one RJ/K².

## Why the current spikes {#inrush}

<p class="takeaway">At standstill there is no back-EMF, so only R limits the current: it shoots towards V/R, then falls as the motor speeds up. That start-up peak, not the running current, often sizes the driver and the fuse.</p>

## The torque–speed line {#torque-speed}

<p class="takeaway">In steady state, motor torque falls linearly from the stall torque KV/R at zero speed to zero at V/K, the ideal no-load speed; with friction b the actual no-load speed, KV/(Rb + K²), is slightly lower. Adding load slides the operating point down the line: slower, more current. The blue path in the plot is the motor finding that line during start-up.</p>

<details class="maths"><summary>Steady-state formulas</summary>

With constant $V$ and load $T$: $\omega = (KV - RT)/(Rb + K^2)$ and $i = (bV + KT)/(Rb + K^2)$. With $b = 0$ these reduce to the familiar $\omega = (V - RT/K)/K$ and $i = T/K$.

</details>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Linear model</b>constant R, L, K; no saturation or brush drop</li>
<li><b>Viscous friction only</b>no Coulomb friction or cogging</li>
<li><b>Ideal supply</b>voltage held regardless of current</li>
<li><b>Illustrative values</b>replace with your datasheet</li>
<li><b>One constant, two jobs</b>in SI units the torque constant (N·m/A) and the back-EMF constant (V·s/rad) are the same number K. If the datasheet gives a speed constant K<sub>v</sub> in rpm/V, use K = 60/(2π K<sub>v</sub>): 100 rpm/V is 0.0955 N·m/A</li>
</ul>
