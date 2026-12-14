---
id: rlc-transient
title: RLC circuit response
short: RLC circuit
glyph: step2
type: application
status: checked
domains: [electrical]
group: Circuit transients
summary: A resistor, inductor and capacitor in series. Why switching makes it ring, how resistance tames it, and where it resonates.
keywords: [RLC, ringing, LC filter, resonance, damping, snubber, decoupling capacitor, switching transient, series resonance]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: second-order-ode }
  - { type: uses, target: exponential-function }
  - { type: analogous-to, target: mass-spring-damper }
verification: Same second-order solutions and tests as the mass–spring–damper; the RLC-to-standard-form mapping and the critical resistance 2√(L/C) are checked in src/numerics/oscillator.test.ts.
---

::widget{name="oscillator" kind="electrical"}

## Same equation as a mass on a spring {#equation}

<p class="takeaway">Kirchhoff's voltage law around the loop gives a second-order equation for the capacitor voltage: inductance plays the mass, resistance the damper, 1/C the spring.</p>

$$LC\,\ddot v_C + RC\,\dot v_C + v_C = V(t), \qquad \omega_n = \frac{1}{\sqrt{LC}},\quad \zeta = \frac{R}{2}\sqrt{\frac{C}{L}}$$

The dots in the schematic move with the charge that has flowed, $q = Cv_C$. The twin button opens the [[mass-spring-damper]] with identical behaviour.

## Ringing and how to stop it {#ringing}

<p class="takeaway">Low resistance means light damping: a switched voltage overshoots and rings at about the natural frequency. Raising R to 2√(L/C) makes it critically damped. This is the job of snubbers in motor drives and of the damping resistor in an LC filter, usually placed in a parallel R–C branch so it does not carry the load current.</p>

## Resonance {#resonance}

<p class="takeaway">Choose “AC voltage” and sweep the frequency: the capacitor voltage peaks near the natural frequency, by about Q = 1/(2ζ) times the input for light damping (exactly Q at the natural frequency, a little more at the peak). See the [[second-order-ode]] page for every damping ratio at once.</p>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Ideal parts</b>no winding resistance or leakage beyond R</li>
<li><b>Lumped</b>circuit much smaller than the wavelength</li>
<li><b>Linear</b>no saturating cores or diodes</li>
<li><b>Output</b>capacitor voltage; current is C dv<sub>C</sub>/dt</li>
</ul>
