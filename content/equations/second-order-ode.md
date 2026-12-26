---
id: second-order-ode
title: Second-order linear ODE
short: Second-order ODE
glyph: step2
type: equation
status: checked
summary: The equation behind every mass on a spring, RLC circuit and servo loop. One damping ratio decides whether it rings, crawls or snaps into place.
keywords: [damping ratio, natural frequency, characteristic equation, poles, underdamped, overdamped, critically damped, step response, impulse response, frequency response, transfer function]
facets: { equation: [ode2] }
relations:
  - { type: uses, target: exponential-function }
  - { type: uses, target: laplace-transform }
verification: Free, step and impulse responses checked against RK4 integration; pole positions, overshoot, resonance and bandwidth formulas checked numerically (src/numerics/oscillator.test.ts).
---

::widget{name="ode2-explorer"}

## The standard form {#definition}

<p class="takeaway">Divide a linear second-order system with constant coefficients, and no derivatives of the input on the right-hand side, by its leading coefficient and two numbers remain (plus a gain): ω<sub>n</sub> sets the time scale, ζ the character. Drag ζ above and watch all four views change together.</p>

$$\ddot y + 2\zeta\omega_n\dot y + \omega_n^2 y = \omega_n^2\,u(t)$$

## Poles decide the shape {#poles}

<p class="takeaway">Try y = e<sup>st</sup>: s must solve the characteristic equation. Below ζ = 1 the two roots sit on a circle of radius ω<sub>n</sub>: their real part is minus the decay rate, their imaginary part the ringing frequency. At ζ = 1 they meet; above it they split along the real axis and one becomes slow.</p>

$$s^2 + 2\zeta\omega_n s + \omega_n^2 = 0 \quad\Longrightarrow\quad s = -\zeta\omega_n \pm \omega_n\sqrt{\zeta^2 - 1}$$

<details class="maths"><summary>The responses in closed form</summary>

Underdamped ($\zeta < 1$, $\omega_d = \omega_n\sqrt{1-\zeta^2}$), from $y(0) = y_0$, $\dot y(0) = v_0$:

$$y(t) = e^{-\zeta\omega_n t}\Big(y_0\cos\omega_d t + \frac{v_0 + \zeta\omega_n y_0}{\omega_d}\sin\omega_d t\Big)$$

Critically damped ($\zeta = 1$): $y(t) = e^{-\omega_n t}\big(y_0 + (v_0 + \omega_n y_0)t\big)$. Overdamped ($\zeta > 1$): replace $\omega_d$ by $\omega_n\sqrt{\zeta^2 - 1}$, cos by cosh and sin by sinh.

Step response: $1 - y(t)$ with $y_0 = 1$, $v_0 = 0$; for $\zeta < 1$, overshoot $e^{-\pi\zeta/\sqrt{1-\zeta^2}}$ at $t = \pi/\omega_d$. Frequency response: $H(i\omega) = \omega_n^2/(\omega_n^2 - \omega^2 + 2i\zeta\omega_n\omega)$, with a peak of $1/(2\zeta\sqrt{1-\zeta^2})$ at $\omega_n\sqrt{1 - 2\zeta^2}$ when $\zeta < 1/\sqrt2$.

</details>

## Where it appears {#uses}

<ul class="keyline">
<li><b>[[mass-spring-damper|Mass–spring–damper]]</b>vibration, suspensions, servo stiffness</li>
<li><b>[[rlc-transient|RLC circuits]]</b>ringing, filters, snubbers</li>
<li><b>[[dc-motor-response|DC motors]]</b>electrical and mechanical lags together</li>
<li><b>[[step-response|Control loops]]</b>overshoot and settling specifications</li>
</ul>
