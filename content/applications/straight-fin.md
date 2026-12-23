---
id: straight-fin
title: Straight fin of uniform cross-section
short: Straight fin
glyph: cosh
type: application
status: checked
domains: [thermal]
group: Fins and heat sinks
summary: "A pin or plate fin on a heat sink, a bolt or a rod sticking out of something hot. The temperature along it follows cosh, the heat it carries saturates like tanh mL, and its efficiency is tanh(mL)/(mL) for an insulated tip."
keywords: [heat sink, pin fin, plate fin, fin efficiency, fin effectiveness, extended surface, corrected length, tanh, electronics cooling, thermal management]
facets: { equation: [ode2], geometry: [beam] }
relations:
  - { type: uses, target: hyperbolic-functions }
  - { type: uses, target: heat-equation, note: steady and one-dimensional }
references:
  - { label: DLMF 4.34.7, url: "https://dlmf.nist.gov/4.34", kind: dlmf }
verification: Heat flow checked against an independent finite-difference solution (Richardson-extrapolated) to 1e-8, and the temperature profile to 1e-5, for both tip conditions and conductivities from 0.17 to 400 W/(m K). The profile satisfies the fin equation and both boundary conditions; base heat equals side plus tip convection to 1e-12; the insulated-tip formulas and every number quoted below are tested in src/numerics/fin.test.ts.
---

::widget{name="straight-fin"}

## The fin equation {#equation}

<p class="takeaway">Heat flows along the fin by conduction and leaves its sides by convection. The temperature falls off along the length like cosh, and how fast it falls is set by one number, m = √(hP / kA<sub>c</sub>).</p>

With $\theta = T - T_\infty$ the excess over the surrounding air, a slice of length $dx$ conducts $-kA_c\,\theta'$ in and loses $hP\,\theta\,dx$ from its perimeter $P$. In steady state

$$\frac{d^2\theta}{dx^2} - m^2\theta = 0, \qquad m^2 = \frac{hP}{kA_c},$$

the equation of [DLMF 4.34.7](dlmf:4.34.7), solved by $\cosh mx$ and $\sinh mx$ ([[hyperbolic-functions]]). For a round pin $P = \pi D$ and $A_c = \pi D^2/4$; for a plate $P = 2(w + t)$ and $A_c = wt$.

## The tip condition {#tip}

<p class="takeaway">The base is held at θ<sub>b</sub>. What happens at the tip changes the answer only a little for most fins, and adding the tip area to the length (the corrected length) accounts for it almost exactly.</p>

| Tip | Temperature θ/θ<sub>b</sub> | Heat q |
|---|---|---|
| Convective, $-k\theta'(L) = h\theta(L)$ | $\dfrac{\cosh m(L-x) + a\sinh m(L-x)}{\cosh mL + a\sinh mL}$ | $M\,\dfrac{\sinh mL + a\cosh mL}{\cosh mL + a\sinh mL}$ |
| Insulated, $\theta'(L) = 0$ | $\dfrac{\cosh m(L-x)}{\cosh mL}$ | $M\tanh mL$ |
| Infinitely long | $e^{-mx}$ | $M$ |

with $a = h/(mk)$ and $M = \sqrt{hPkA_c}\,\theta_b$. Using the insulated formulas with the corrected length $L_c = L + A_c/P$ ($L + D/4$ for a pin, close to $L + t/2$ for a wide plate) moves the tip area onto the sides. Over a wide range of pins whose across-fin Biot number is at most 0.1 and that are at least as long as they are thick, it is within 0.5 % of the convective-tip result.

## Efficiency and effectiveness {#efficiency}

<p class="takeaway">Efficiency compares the fin with a perfect fin at the base temperature all over. Effectiveness compares it with no fin at all. A fin is worth adding when its effectiveness is well above 1, which happens with conductive material, thin sections and low h, such as air.</p>

$$\eta = \frac{q}{hA_f\theta_b} = \frac{\tanh mL}{mL}\ \text{(insulated tip)}, \qquad \varepsilon = \frac{q}{hA_c\theta_b} \;\to\; \sqrt{\frac{kP}{hA_c}}\ \text{(infinitely long)}.$$

$A_f$ is the area that convects: $PL$, plus $A_c$ with a convective tip. A long fin brings no more: $\tanh mL$ is 76 % of the infinite fin's heat at $mL = 1$, 96 % at 2 and 99.5 % at 3, and reaching 99 % takes $mL = 2.65$. Doubling a fin that already has $mL = 2$ adds only 3.7 %.

With tip convection, as in the widget: a 3 mm aluminium pin ($k = 170$ W/(m K)), 30 mm long, in still air with $h = 15$ W/(m² K), has $mL = 0.33$ and an efficiency of 96 %. It carries 4.19 mW per kelvin of base excess temperature, 39.5 times what the 7.1 mm² of base it covers would lose without it. The same pin in stainless steel ($k = 15$) is 72 % efficient. In ABS plastic ($k = 0.17$) it is 9.5 % efficient, with an effectiveness of only 3.9, and it is already too thick for the one-dimensional model (Biot number 0.13).

## How it is computed here {#computing}

<p class="takeaway">The cosh and sinh forms are rewritten with e<sup>−mx</sup> and e<sup>−2m(L−x)</sup>, which are never larger than 1, so nothing overflows or cancels.</p>

Multiplying the numerator and denominator by $2e^{-mL}$ gives

$$\frac{\theta}{\theta_b} = e^{-mx}\,\frac{(1 + a) + (1 - a)\,e^{-2m(L-x)}}{(1 + a) + (1 - a)\,e^{-2mL}}.$$

For real fins $mL$ is at most a few tens, where the textbook form works too: the two agree to $10^{-13}$ up to $mL = 50$. The rewritten form simply never needs checking. The same idea, applied to a fourth-order problem, is what keeps the [[beam-equation|beam solver]] stable for high modes.

## Assumptions {#limits}

<ul class="keyline">
<li><b>One-dimensional</b>the fin must be nearly uniform in temperature across its thickness: h × (half-thickness) / k ≪ 1. The widget shows this Biot number and warns above 0.1</li>
<li><b>Constant h</b>in reality h varies along the fin, and on a heat sink closely spaced fins share the same air and each has a lower h. The model takes h as given</li>
<li><b>No radiation</b>for a hot fin in still air radiation can be comparable to convection; it can be folded into an effective h</li>
<li><b>Steady state, uniform section and base temperature</b>tapered fins and fins on a curved base, such as an [[annular-fin|annular fin]], need other solutions</li>
</ul>
