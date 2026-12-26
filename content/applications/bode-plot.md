---
id: bode-plot
title: "Frequency response and Bode plots: margins and resonance"
short: Bode plots
glyph: bode
type: application
status: checked
domains: [control, dynamics]
group: Frequency domain
summary: "Drive a system with a sine wave and measure how much comes out and how late: that, at every frequency, is its Bode plot. It shows how close a feedback loop is to oscillating (gain and phase margins) and how high a lightly damped mount or sensor rings at resonance."
keywords: [Bode plot, frequency response, gain margin, phase margin, crossover frequency, servo, position control, robot joint, proportional control, stability, Routh-Hurwitz, overshoot, resonance peak, damping ratio, asymptotes, corner frequency, decibels, transfer function]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: laplace-transform, note: "the transfer function evaluated on s = jω" }
  - { type: uses, target: mass-spring-damper, note: "the second-order resonance" }
references:
  - { label: "K. J. Åström & R. M. Murray, Feedback Systems: An Introduction for Scientists and Engineers, ch. 9–10 (Bode plots, stability margins), free electronic edition", url: "https://www.cds.caltech.edu/~murray/amwiki/Second_Edition.html", kind: other }
verification: "Checked in src/numerics/bode.test.ts: the phase is exactly −180° at ω_pc = 1/√(τₘτₑ) and |L| there equals 1/GM; |L(ω_gc)| = 1; stability flips exactly where GM = 1 (Routh–Hurwitz) and the step response then grows; the type-1 loop settles to the command; the asymptote error at a corner is 3.01 dB; the resonance peak formula matches a fine search; and every margin, overshoot and peak quoted below."
---

::widget{name="bode"}

## What a Bode plot is {#definition}

<p class="takeaway">Put a sine wave into a linear system and, once things settle, a sine wave of the same frequency comes out, scaled and delayed. Plot the scaling (in dB) and the delay (as a phase angle) against log frequency: that is the Bode plot.</p>

For a transfer function $G(s)$ the output amplitude ratio is $|G(j\omega)|$ and the phase shift is $\angle G(j\omega)$. Because the scales are logarithmic, factors multiply into sums: each simple factor contributes a straight-line asymptote.

- **An integrator $1/s$:** −20 dB per decade and −90°.
- **A lag $1/(\tau s + 1)$:** flat until its corner $1/\tau$, then −20 dB per decade. The phase swings from 0 to −90°, passing −45° at the corner, where the true curve sits 3 dB below the asymptotes.
- **A second-order resonance:** −40 dB per decade beyond $\omega_n$, with a peak whose height depends on the damping.

## How close to oscillating: the margins {#margins}

<p class="takeaway">A feedback loop oscillates if, at some frequency, the signal comes back round the loop the same size and exactly inverted (gain 1, phase −180°). The margins say how far it is from that: how much more gain it could take, and how much more lag.</p>

The example is a robot joint (or any motor-driven axis) under proportional position control:

$$L(s) = \frac{K}{s\,(\tau_m s + 1)(\tau_e s + 1)},$$

with mechanical time constant $\tau_m$ (inertia over damping) and a faster electrical or amplifier lag $\tau_e$. The phase reaches −180° at $\omega_{pc} = 1/\sqrt{\tau_m\tau_e}$, where the gain is $K\tau_m\tau_e/(\tau_m + \tau_e)$, so

$$\text{gain margin} = \frac{\tau_m + \tau_e}{K\,\tau_m\tau_e}, \qquad \text{phase margin} = 180° + \angle L(j\omega_{gc}),\ \ |L(j\omega_{gc})| = 1.$$

With $\tau_m$ = 0.1 s and $\tau_e$ = 0.01 s:

| Gain K (1/s) | Phase margin | Gain margin | Step overshoot |
|---|---|---|---|
| 5 | 62.9° | 26.8 dB | 5.8 % |
| 10 | 47.4° | 20.8 dB | 20.6 % |
| 20 | 31.7° | 14.8 dB | 39.4 % |
| 110 | 0° | 0 dB | oscillates |

As the phase margin shrinks, the closed-loop step rings more. A common rule of thumb reads the closed loop's damping ratio as roughly the phase margin in degrees divided by 100; here that gives 0.63, 0.47 and 0.32 against 0.67, 0.45 and 0.28 implied by the overshoots. It only holds for margins below about 60–70°. The loop goes unstable at $K = (\tau_m + \tau_e)/(\tau_m\tau_e)$ = 110 1/s, which is also what the Routh–Hurwitz test gives for the closed-loop characteristic polynomial. The drawing swings the joint through the closed-loop step response, slowed down.

## Resonance {#resonance}

<p class="takeaway">A lightly damped mass on a spring (a machine on its mounts, a sensor's seismic mass, a long robot link) amplifies motion near its natural frequency. The Bode plot shows how much, and the phase passes −90° exactly at ω<sub>n</sub>.</p>

$G(s) = \omega_n^2/(s^2 + 2\zeta\omega_n s + \omega_n^2)$ is the displacement of a mass on a spring and damper driven by a force, divided by the deflection that force would give if it were steady. (For a sensor's seismic mass it is the mass's motion relative to the case, per unit case acceleration, times ω<sub>n</sub>².) If $\zeta < 1/\sqrt2$ the gain peaks at

$$M_r = \frac{1}{2\zeta\sqrt{1-\zeta^2}} \quad\text{at}\quad \omega_r = \omega_n\sqrt{1-2\zeta^2}.$$

- **ζ = 0.05** (a lightly damped mount): a peak of 10.0×, or +20 dB, just below $\omega_n$.
- **ζ = 0.3:** a peak of 1.75×.
- **ζ ≥ 1/√2 ≈ 0.7071:** no peak at all. The response is flat up towards $\omega_n$, which is why sensors and loudspeaker systems are often designed near that damping.

Above $\omega_n$ the gain falls at 40 dB per decade: the mass is too heavy to follow the force. A different question has a different transfer function. The force a damped mount passes to the floor, or the motion it passes from a shaking floor to the machine, is $(1 + 2\zeta s/\omega_n)\,G(s)$: its phase at ω<sub>n</sub> is not −90°, and it falls at only 20 dB per decade, because the damper pushes straight through.

## Assumptions {#assumptions}

- **Linear, time-invariant models:** no saturation, friction, backlash or sampling delay. A digital controller adds phase lag that eats into the margin.
- **Simple plant:** the servo is an integrator plus two lags (three poles). Real axes have structural resonances further up that can limit the gain before the margins here do.

## Related {#related}

<ul class="keyline">
<li><b>[[mass-spring-damper|Mass–spring–damper]]</b>the resonance in the time domain</li>
<li><b>[[lowpass-filters|Low-pass filters]]</b>Bode plots of Butterworth, Chebyshev and elliptic designs</li>
<li><b>[[sampling-aliasing|Sampling and aliasing]]</b>why a digital loop must sample well above its crossover</li>
</ul>
