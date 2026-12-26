---
id: mass-spring-damper
title: Mass–spring–damper
glyph: damped
type: application
status: checked
domains: [dynamics, control]
group: Single-degree-of-freedom systems
summary: A mass on a spring with a damper. How fast it settles, how much it overshoots, and when a vibrating force makes it resonate.
keywords: [vibration, damping ratio, natural frequency, resonance, overshoot, settling time, vibration isolation, suspension, servo stiffness, one degree of freedom, SDOF]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: second-order-ode }
  - { type: uses, target: exponential-function }
  - { type: analogous-to, target: rlc-transient }
  - { type: special-case-of, target: manipulator-dynamics, note: one joint, linearised }
verification: Closed-form free, step and impulse responses checked against an independent RK4 integration (1e-9; impulse 1e-8) for ζ from 0 to 2.5. Overshoot, peak time, logarithmic decrement, resonance peak, half-power bandwidth and settling time checked numerically, as are the design statements on this page (src/numerics/oscillator.test.ts).
---

::widget{name="oscillator" kind="mechanical"}

## Two numbers decide everything {#two-numbers}

<p class="takeaway">Mass, stiffness and damping combine into a natural frequency and a damping ratio. The shape of every curve above depends only on these two, and the size of the displacement on F/k. Change m, k and c in a way that keeps ω<sub>n</sub> and ζ the same, and only that scale changes.</p>

$$m\ddot x + c\dot x + kx = F(t) \quad\Longrightarrow\quad \ddot x + 2\zeta\omega_n\dot x + \omega_n^2 x = \omega_n^2\frac{F}{k}, \qquad \omega_n = \sqrt{\frac{k}{m}},\quad \zeta = \frac{c}{2\sqrt{km}}$$

The poles in the plot are the roots of the [[second-order-ode|characteristic equation]]: their distance left of the axis is the decay rate, their height the ringing frequency. Explore all damping ratios at once on that page.

## Resonance {#resonance}

<p class="takeaway">Choose “Vibrating force” and sweep the drive frequency. Near the natural frequency the motion is amplified, by about Q = 1/(2ζ) for light damping (exactly Q at ω<sub>n</sub>; the peak, 1/(2ζ√(1 − ζ²)), is slightly higher and slightly lower in frequency). Above √2 times the natural frequency the motion is smaller than the static deflection whatever the damping, and so is the force passed to the base: the principle behind vibration isolation. Above √2, though, more damping lets more force through, so isolators use as little as the resonance crossing allows.</p>

## The electrical twin {#twin}

<p class="takeaway">A series RLC circuit obeys the same equation. The button under the controls opens it with the same natural frequency and damping ratio.</p>

| Mechanical | Electrical |
|---|---|
| mass $m$ | inductance $L$ |
| damping $c$ | resistance $R$ |
| stiffness $k$ | $1/C$ |
| displacement $x$ | charge $q$ |
| force $F$ | voltage $V$ |

## Design numbers {#design}

<ul class="keyline">
<li><b>ζ ≈ 0.7</b>quick response, about 4–5 % overshoot (4.3 % at ζ = 0.707), almost no resonance peak</li>
<li><b>Q = 1/(2ζ)</b>peak amplification for light damping</li>
<li><b>Settling ≈ 4/(ζω<sub>n</sub>)</b>to 2 %, light damping</li>
<li><b>Log decrement</b>a tap test gives ζ: with δ = ln(x<sub>1</sub>/x<sub>2</sub>) from two successive peaks on the same side, ζ = δ/√(4π² + δ²), about δ/2π when it is small</li>
</ul>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Linear spring</b>force proportional to stretch</li>
<li><b>Viscous damping</b>force proportional to velocity; friction behaves differently</li>
<li><b>One degree of freedom</b>a rigid mass on a massless spring</li>
<li><b>Several masses</b>several modes: [[manipulator-dynamics|robot arm dynamics]]</li>
</ul>
