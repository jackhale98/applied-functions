---
id: shaft-critical-speed
title: "Critical speed of a rotating shaft (Jeffcott rotor)"
short: Shaft critical speed
glyph: resonance
type: application
status: checked
domains: [dynamics, structures]
group: Rotating machinery
summary: "Every rotor is slightly out of balance, so it pushes its shaft round in a circle once per revolution. If that matches the shaft's bending natural frequency, the critical speed, the whirl grows to many times the imbalance. The Jeffcott model gives the critical speed, how big the whirl gets, and why a rotor runs smoothly again once it is well above critical."
keywords: [critical speed, whirl, whirling, Jeffcott rotor, Laval rotor, unbalance, imbalance, balance quality grade, ISO 21940-11, G 6.3, fan, pump, spindle, self-centring, Dunkerley, Rayleigh, natural frequency, resonance, bearing load, rotordynamics]
facets: { equation: [ode2], geometry: [beam] }
relations:
  - { type: analogous-to, target: mass-spring-damper, note: "the same response curve, driven by a force that grows as speed squared" }
  - { type: uses, target: bode-plot, note: "amplitude and phase against frequency" }
references:
  - { label: "IRD Balancing, Technical Paper 1: balance quality requirements of rigid rotors (ISO 1940/1, now ISO 21940-11) — grades and e·Ω", url: "https://www.slideshare.net/slideshow/tech-paper1balqualityreqmts/41657209", kind: other }
  - { label: "ISO 21940-11:2016, Mechanical vibration — Rotor balancing — Part 11: Procedures and tolerances for rotors with rigid behaviour (sample pages)", url: "https://cdn.standards.iteh.ai/samples/54074/7b5d6915d7e74d65818f33e1aadf70cb/ISO-21940-11-2016.pdf", kind: other }
verification: "Checked in src/numerics/rotor.test.ts: the whirl formula solves the rotor's equation of motion with the unbalance force; it equals 1/(2ζ) with a 90° phase at the critical speed (the true peak, 1/(2ζ√(1−ζ²)), is a hair above) and tends to the eccentricity (self-centring) far above; Dunkerley's estimate lies below Rayleigh's (an upper bound) and within 0.2 % of it for the fan; and every speed, amplification and whirl quoted below."
---

::widget{name="jeffcott"}

## Why a shaft has a critical speed {#idea}

<p class="takeaway">The disc's centre of mass sits a few micrometres off the shaft axis. Spinning, it pulls the shaft outwards with a force that grows with speed squared, once per revolution. At the speed where that matches the shaft's bending natural frequency, the shaft whirls hard.</p>

Model the rotor as a disc of mass $m$ at the middle of a shaft on stiff bearings (Jeffcott, 1919). The shaft is a spring of stiffness $k = 48EI/L^3$, with $I = \pi d^4/64$ for a round shaft. The disc's centre of mass sits $e$ off the axis. Spinning at $\Omega$, the shaft centre whirls round a circle of radius

$$r = e\,\frac{(\Omega/\omega_n)^2}{\sqrt{\big(1 - (\Omega/\omega_n)^2\big)^2 + (2\zeta\Omega/\omega_n)^2}}, \qquad \omega_n = \sqrt{k/m},$$

with damping ratio $\zeta$. The deflection lags the heavy spot by $\phi$, with $\tan\phi = 2\zeta(\Omega/\omega_n)/(1 - (\Omega/\omega_n)^2)$ and $\phi$ running from 0 to 180° (a four-quadrant arctangent). This is the [[mass-spring-damper|mass–spring–damper]] resonance, driven by a force that grows as $\Omega^2$.

## Three regimes {#regimes}

- **Below critical:** the shaft bends towards the heavy spot (φ ≈ 0) and the whirl is small.
- **At critical:** $r = e/(2\zeta)$, 25 times the eccentricity at $\zeta$ = 0.02, with the deflection 90° behind the heavy spot. This is the speed to avoid or to pass through quickly.
- **Well above critical:** the phase approaches 180°: the shaft bends *away* from the heavy spot, the disc turns about its own centre of mass, and the whirl settles to $r \to e$. This **self-centring** is why turbines and centrifuges run happily above their first critical speed.

## The fan example {#fan}

A 60 kg fan impeller sits in the middle of a 50 mm steel shaft ($E$ = 207 GPa) between bearings 1.2 m apart, with a damping ratio $\zeta$ = 0.02. The shaft's own mass (18.5 kg) is added by Dunkerley's rule, $1/\omega^2 \approx 1/\omega_n^2 + 1/\omega_s^2$, where $\omega_s = \pi^2\sqrt{EI/\rho AL^4}$ is the bare shaft's first mode. Dunkerley's estimate is a lower bound, and Rayleigh's energy estimate, an upper bound, agrees within 0.2 %.

| Case | First critical | Running | Whirl ÷ eccentricity |
|---|---|---|---|
| 50 mm shaft | 1526 rpm (disc alone 1637, shaft alone 4201) | 1480 rpm: 97 % of critical | 13.3 |
| 60 mm shaft | 2136 rpm | 1480 rpm: 69 % | 0.92 |
| 50 mm shaft, run faster | 1526 rpm | 3000 rpm: 197 % | 1.35 |

So close to critical, the first row is only a warning: it falls to 8.3 at $\zeta$ = 0.05 and rises to 20.6 if $E$ is 200 GPa.

**Balance quality.** ISO 21940-11 grades express the residual imbalance as a speed: grade G 6.3, usual for fans and pumps, means the centre of mass moves at no more than 6.3 mm/s, so $e \le 6.3/\Omega$ mm with $\Omega$ in rad/s.

- **At 1480 rpm:** that allows $e$ = 40.6 µm.
- **Next to critical:** the 50 mm shaft whirls about 0.54 mm, and the bearings carry an unbalance force several times what a well-separated design sees.
The G grades are written for rotors that behave rigidly, running well below their first critical speed; a rotor at 97 % of critical is outside that standard's scope (flexible rotors are covered by ISO 21940-12), which is one more reason to move the critical speed.

- **The fix:** stiffen the shaft (here 60 mm, raising the critical to 2136 rpm), shorten the span, or move the running speed well clear of the critical speed.

## Assumptions {#assumptions}

- **Stiff bearings:** rigid, simply supported bearings and a disc at mid-span. Flexible bearings lower the critical speed. A disc off-centre or overhung tilts as it whirls, and its gyroscopic stiffening makes the critical speed depend on the running speed.
- **Linear, viscous damping:** real damping comes mostly from the bearings and seals, and is uncertain.
- **First mode only:** the first bending mode. Long or slender rotors have more critical speeds above it.

## Related {#related}

<ul class="keyline">
<li><b>[[mass-spring-damper|Mass–spring–damper]]</b>the same resonance with a fixed-size force</li>
<li><b>[[bode-plot|Bode plots]]</b>reading amplitude and phase against frequency</li>
<li><b>[[thick-walled-cylinder|Press fits]]</b>holding the disc on the shaft</li>
</ul>
