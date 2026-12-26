---
id: annular-fin
title: Annular fin on a tube
short: Annular fin
glyph: modified-bessel
type: application
status: checked
domains: [thermal]
group: Fins and heat sinks
summary: "Disc-shaped fins around a tube, a motor housing or an air-cooled cylinder. The temperature across the fin uses the modified Bessel functions I₀, K₀, I₁ and K₁, and the fin is always less efficient than a straight fin of the same length."
keywords: [circumferential fin, annular fin, radial fin, finned tube, motor housing fins, air-cooled cylinder, heat exchanger tube, fin efficiency, modified Bessel]
facets: { equation: [ode2], geometry: [disc] }
relations:
  - { type: uses, target: modified-bessel }
  - { type: analogous-to, target: straight-fin, note: "becomes the straight fin when the tube is very large" }
references:
  - { label: DLMF 10.25.1, url: "https://dlmf.nist.gov/10.25", kind: dlmf }
  - { label: DLMF 10.29.3, url: "https://dlmf.nist.gov/10.29", kind: dlmf }
verification: Temperature checked against an independent finite-volume solution of (rθ′)′ = m²rθ (Richardson-extrapolated) to 1e-8; base heat equals convection from both faces to 1e-12; θ(r₁) = 1 and θ′(r₂) = 0; on a 100 m tube it reduces to the straight fin to 1e-5; finite for m r₂ = 10 000. The worked numbers are tested in src/numerics/fin.test.ts.
---

::widget{name="annular-fin"}

## The fin equation {#equation}

<p class="takeaway">Heat spreads outward through a disc that gets larger as it goes, so the area for conduction grows with radius. That extra 1/r term turns the straight fin's cosh into modified Bessel functions.</p>

A disc fin of thickness $t$ on a tube of radius $r_1$, losing heat from both faces with coefficient $h$:

$$\frac{d^2\theta}{dr^2} + \frac1r\frac{d\theta}{dr} - m^2\theta = 0, \qquad m^2 = \frac{2h}{kt},$$

which is [DLMF 10.25.1](dlmf:10.25.1) with $n = 0$ in the variable $mr$. Its solutions are $I_0(mr)$ and $K_0(mr)$ ([[modified-bessel]]).

## Temperature and heat {#solution}

<p class="takeaway">With the tube wall at θ<sub>b</sub> and an insulated rim, the solution and the heat flow are ratios of I and K. Using the rim radius r<sub>2</sub> + t/2 allows for the rim's own heat loss.</p>

$$\frac{\theta}{\theta_b} = \frac{I_0(mr)K_1(mr_2) + K_0(mr)I_1(mr_2)}{I_0(mr_1)K_1(mr_2) + K_0(mr_1)I_1(mr_2)}$$

$$q = 2\pi k t\, r_1 m\,\theta_b\,\frac{K_1(mr_1)I_1(mr_2) - I_1(mr_1)K_1(mr_2)}{K_0(mr_1)I_1(mr_2) + I_0(mr_1)K_1(mr_2)}$$

The insulated rim, $\theta'(r_2) = 0$, uses $I_0' = I_1$ and $K_0' = -K_1$ ([DLMF 10.29.3](dlmf:10.29.3)). The efficiency is $\eta = q/(h A_f\theta_b)$, with $A_f = 2\pi(r_2^2 - r_1^2)$ for the two faces.

## Compared with a straight fin {#compare}

<p class="takeaway">The outer part of a disc fin has the most area but is the coolest, so an annular fin is always less efficient than a straight fin of the same length, and the gap widens as the fin gets bigger relative to the tube.</p>

An aluminium-alloy fin ($k = 170$ W/(m K)) 1 mm thick on a 25 mm tube, with $h = 50$ W/(m² K) and no heat lost from the rim:

| Outside diameter | Efficiency | Straight fin, same length | Heat per kelvin |
|---|---|---|---|
| 50 mm | 95.9 % | 97.0 % | 0.141 W/K |
| 80 mm | 79.4 % | 87.4 % | 0.360 W/K |

On a very large tube the 1/r term vanishes and the annular fin becomes the [[straight-fin|straight fin]], with efficiency tanh(mL)/(mL).

## How it is computed here {#computing}

<p class="takeaway">The products I₀(mr)K₁(mr₂) and K₀(mr)I₁(mr₂) mix huge and tiny numbers. They are built from the scaled functions e<sup>−x</sup>I and e<sup>x</sup>K, with the exponentials collected so that every one is at most 1.</p>

Dividing the numerator and denominator by $e^{m(r_2 - r_1)}$ leaves

$$\frac{\theta}{\theta_b} = \frac{\hat I_0(mr)\hat K_1(mr_2)\,e^{m(r - r_2) - m(r_2 - r_1)} + \hat K_0(mr)\hat I_1(mr_2)\,e^{m(r_1 - r)}}{\hat K_0(mr_1)\hat I_1(mr_2) + \hat I_0(mr_1)\hat K_1(mr_2)\,e^{-2m(r_2 - r_1)}},$$

with $\hat I = e^{-x}I$ and $\hat K = e^{x}K$. All exponents are zero or negative, so the result stays finite even for $mr_2 = 10\,000$, where $I_0$ alone would overflow.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Thin fin</b>temperature uniform across the thickness: h(t/2)/k ≪ 1; the widget shows this Biot number</li>
<li><b>Constant h on both faces</b>closely spaced fins on a tube share the air, which lowers h; the model takes h as given</li>
<li><b>Perfect contact with the tube</b>a press-fitted or wound fin has a contact resistance at the root that can matter as much as the fin itself</li>
<li><b>Uniform thickness, steady state, no radiation</b>tapered fins need other solutions</li>
</ul>
