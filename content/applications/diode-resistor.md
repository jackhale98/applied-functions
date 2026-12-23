---
id: diode-resistor
title: Diode with a series resistor
short: Diode and resistor
glyph: diode
type: application
status: checked
domains: [electrical]
group: Electronics
summary: "An LED and its current-limiting resistor, a rectifier, a clamp: the diode's exponential law and the resistor's straight line meet at one point. Lambert W gives that current in closed form, where textbooks use the '0.7 V drop' rule or iterate."
keywords: [diode, Shockley equation, series resistor, LED current, load line, operating point, Lambert W, ideality factor, saturation current, thermal voltage, 0.7 V rule]
facets: { equation: [algebraic], geometry: [lumped] }
relations:
  - { type: uses, target: lambert-w, note: "I = (nV_T/R) ω(z) − I_s" }
  - { type: uses, target: exponential-function, note: "the Shockley law I = I_s(e^{V/nV_T} − 1)" }
references:
  - { label: "Wikipedia: Diode modelling", url: "https://en.wikipedia.org/wiki/Diode_modelling", kind: wikipedia }
verification: "The Lambert W current agrees with 220-step bisection at 40 digits for eight circuits (forward bias to 1e-14 relative, reverse bias to 1e-12 of I_s), with Newton's method on the diode voltage, and with the circuit equation itself; the R → 0 limit is tested too. The worked numbers below (currents, diode voltages and the 0.7 V comparisons, at V_T = 25.693 mV for 25 °C) and the 32 V overflow point of the textbook form are pinned by tests in src/numerics/colebrook.test.ts."
---

::widget{name="diode-resistor"}

## The equations {#model}

<p class="takeaway">The diode passes a current that grows exponentially with its voltage; the resistor's voltage grows in proportion to the current. In series, the same current flows through both and their voltages add up to the supply.</p>

The Shockley model of the diode, with the resistor's drop taken off the supply, is

$$I = I_s\left(e^{(V - IR)/(nV_T)} - 1\right).$$

$I_s$ is the saturation current, $n$ the ideality factor (about 1 to 2 for silicon) and $V_T = kT/q$ the thermal voltage, about 26 mV at room temperature (25.7 mV at 25 °C). $I$ appears on both sides, once inside the exponential.

Graphically, the answer is where the diode's curve meets the resistor's load line $I = (V - V_D)/R$. The usual shortcut treats the diode as a fixed 0.7 V drop once it conducts.

## Solved exactly {#lambert}

<p class="takeaway">Collect the current into y = (I + I<sub>s</sub>)R/(nV<sub>T</sub>). The circuit equation becomes y eʸ = (known), so y is a [[lambert-w|Lambert W]].</p>

$$I = \frac{nV_T}{R}\,\omega(z) - I_s, \qquad z = \ln\frac{I_s R}{nV_T} + \frac{V + I_s R}{nV_T},$$

where $\omega(z) = W(e^z)$. At forward bias $z$ is large: 101 for the 5 V example, so $e^z \approx 10^{44}$. That still fits in a double, but $e^z$ overflows once $z > 709$, which for this diode ($nV_T = 45$ mV) means supplies above about 32 V. ω never forms $e^z$, so the formula works at any voltage.

- **5 V through 1 kΩ** into a silicon signal diode (illustrative $I_s = 2.5$ nA, $n = 1.75$): 4.354 mA, with 0.646 V across the diode. The 0.7 V rule gives 4.300 mA, 1.2 % low. That is good enough here, because the resistor takes most of the supply.
- **1 V through 10 Ω**, same diode: 27.2 mA at 0.728 V. The 0.7 V rule gives 30 mA, 10.5 % high, because the diode now takes most of the supply.
- **A red LED from 3.3 V through 150 Ω** (illustrative $I_s = 10^{-18}$ A, $n = 2$): 9.4 mA at 1.89 V. The 0.7 V rule is meaningless for an LED; its turn-on voltage depends on its colour.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Ideal Shockley diode</b>no internal series resistance, no high-injection effects, no reverse breakdown. At high currents a real diode's own resistance adds to R</li>
<li><b>Fixed I<sub>s</sub> and n</b>both vary between parts and with temperature; I<sub>s</sub> rises steeply when the junction warms, so the forward voltage at a given current falls. The presets are illustrative, not datasheet values</li>
<li><b>Steady state</b>no capacitance or switching transients</li>
</ul>
