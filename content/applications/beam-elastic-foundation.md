---
id: beam-elastic-foundation
title: Beam on an elastic foundation
glyph: damped
type: application
status: checked
domains: [structures]
group: Beams and columns
summary: "A rail on its track bed, a floating walkway, a footing on soil: a beam held up all along its length by something springy. The load spreads over a length 1/β = (4EI/k)^{1/4}, and the deflection decays as e^{−βx} times a cosine, so a little way from a wheel the rail actually lifts."
keywords: [Winkler foundation, Hetényi, rail, track modulus, railway track deflection, beam on elastic foundation, characteristic length, floating beam, pontoon, buoyancy, footing, subgrade, uplift, e^(−βx) cos βx]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: exponential-function, note: "e^{−βx} cos βx and e^{−βx} sin βx" }
  - { type: uses, target: beam-equation, note: "with a spring term k v added" }
  - { type: related-identity, target: beam-deflection, note: "the same beam with k = 0" }
  - { type: analogous-to, target: straight-fin, note: "both spread a concentrated input over a decay length; the fin's equation is second order, so it decays without the overshoot" }
references:
  - { label: "F. D. Fischer & E. Gamsjäger, Beams on foundation, Winkler bedding or halfspace – a comparison, Technische Mechanik 28 (2008) 152–155", url: "https://journals.ub.ovgu.de/index.php/techmech/article/download/835/811/2224", kind: other }
  - { label: "A. M. Zarembski & J. Choros, On the measurement and calculation of vertical track modulus, AREA Bulletin 675 (1979)", url: "https://udspace.udel.edu/server/api/core/bitstreams/b2684b7a-11d3-4b84-85a6-94263a0730e1/content", kind: other }
verification: "Deflection agrees with an independent finite-element model (480 Hermite elements with a consistent foundation matrix) to 1e-8 for six pairs of ends under one combined set of three point loads and a partial uniform load. Tested against Hetényi's closed forms: the infinite beam (Pβ/2k and P/4β under the load, zeros at 3π/4β and π/4β), the end-loaded semi-infinite beam (2Pβ/k, and 0.3224 P/β at βx = π/4), and exact uniform settlement q/k of a free beam. Also tested: the rail, two-wheel and weightless lift-off numbers quoted below, the differential equation, load balance between supports and foundation, the soft-foundation limit (the plain beam), no overflow at βL = 500, and the derivative identities of the auxiliary functions (src/numerics/foundation.test.ts). The worked numbers below come from the same code."
---

::widget{name="beam-foundation"}

## The equation {#equation}

<p class="takeaway">Add a bed of springs under the beam. Each bit pushes back in proportion to its own deflection, k v per unit length, and the static beam equation gains one term.</p>

$$EI\,\frac{d^4 v}{dx^4} + k\,v = q(x), \qquad \beta = \left(\frac{k}{4EI}\right)^{1/4}.$$

$k$ is the foundation modulus: the force per unit length of beam per unit deflection (N/m per m, so N/m²). This bed of independent springs is Winkler's model, published in 1867 and applied to railway track in his 1871 book. $1/\beta$ is a length, and for a long beam it is the only one in the problem: a stiff beam on a soft bed spreads a load a long way, a flexible beam on a hard bed only a short way.

The solutions of the unloaded equation are $e^{\pm\beta x}\cos\beta x$ and $e^{\pm\beta x}\sin\beta x$: [[exponential-function|exponentials]] times sines and cosines, because the characteristic equation $r^4 = -4\beta^4$ has the four roots $\beta(\pm1 \pm i)$.

## One load on a long beam {#infinite}

<p class="takeaway">Under a single load P, the deflection is a decaying, slightly overshooting wave. It crosses zero at βx = 3π/4, so a short distance from a wheel the rail rises a little.</p>

With $A(t) = e^{-t}(\cos t + \sin t)$ and $C(t) = e^{-t}(\cos t - \sin t)$,

$$v(x) = \frac{P\beta}{2k}\,A(\beta|x|), \qquad M(x) = \frac{P}{4\beta}\,C(\beta|x|).$$

Under the load, $v = P\beta/2k$ and $M = P/4\beta$. The moment changes sign at $\beta x = \pi/4$, and the deflection at $\beta x = 3\pi/4$. Beyond that the beam lifts, by at most $e^{-\pi} = 4.3\%$ of the central deflection, at $\beta x = \pi$. A load at the free end of a long beam is felt much more: $v = 2P\beta/k$, four times the interior value, with the largest moment $0.3224\,P/\beta$ (hogging) at $\beta x = \pi/4$.

**A rail under a wheel.** A UIC 60 rail has $EI = 6.38\ \text{MN·m}^2$ (Fischer and Gamsjäger). Track measurements on one heavy-rail, wood-sleeper test section gave a modulus of about 4700–5000 lb/in², roughly 32–35 MN/m² (Zarembski and Choros, 1979). With $k = 34\ \text{MN/m}^2$:

- $\beta = 1.074\ \text{m}^{-1}$, so the load spreads over about $1/\beta = 0.93$ m on each side;
- a 98 kN wheel (a 20-tonne axle) deflects the rail 1.55 mm and bends it with 22.8 kN·m;
- beyond 2.2 m from the wheel the solution rises above the rail's resting position, by at most 0.067 mm about 2.9 m away. Whether the rail actually leaves the ballast there depends on the dead weight pressing it down beforehand (see the assumptions).

A second wheel 2.5 m along sits in the first one's lift zone. Each wheel then pushes the other up slightly: deflection under each falls to 1.50 mm and the moment to 20.7 kN·m. Because the equation is linear, the two responses simply add.

## Finite beams and their ends {#finite}

<p class="takeaway">A beam several times 1/β long behaves like an infinite one away from its ends. A short one (βL below about π/4) is nearly rigid: it settles and tilts without bending much.</p>

The widget adds to the infinite-beam response of each load four end corrections, $e^{-\beta x}\cos\beta x$, $e^{-\beta x}\sin\beta x$ and the same functions of $L - x$, chosen so that each end meets its two conditions (free, pinned or clamped, as for the [[beam-deflection|plain beam]]). These terms only ever decay away from an end, so nothing overflows however long the beam is, and the two ends decouple when βL is large.

- **A floating walkway.** For a float of width $b$, water is an exact Winkler foundation: sinking a further $v$ displaces $b\,v$ of water per metre, so $k = \rho g b$. A 1.2 m wide pontoon has $k = 11.8\ \text{kN/m}^2$. Unlike ballast, water also pushes back where the float rises, as long as it stays wet.
- **A uniform load over the whole length of a beam with both ends free** gives no bending at all: the beam simply sinks by $q/k$ everywhere, whatever its length.
- **Short, stiff blocks.** The "Short stiff block" preset (βL ≈ 0.64) settles and tilts almost as a rigid body under an off-centre load. This is the regime of footings and pads. Keep the load inside the middle third: further out, the far edge would have to be pulled down.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Independent springs</b>real soil and ballast spread load sideways, so a point of the bed also feels its neighbours' load. Fischer and Gamsjäger compare Winkler's bed with an elastic half-space under a UIC 60 rail: for the same peak rail moment, Winkler's model gives a stiffness at the wheel (load ÷ deflection) 1.5 to 1.8 times the half-space's, so it underestimates the deflection by that factor. Two-parameter foundations (Pasternak) and half-space models address this</li>
<li><b>The bed pushes both ways</b>ballast and soil cannot pull the beam down. Contact is lost only where the solution rises by more than the settlement under the dead weight (its weight per metre divided by k): the UIC 60 rail's own weight, about 60 kg/m, gives 0.017 mm at k = 34 MN/m², and sleepers add more. Add the dead weight as the uniform load q and the widget shows where contact would be lost. A weightless beam on a bed that cannot pull keeps contact only out to βx = π/2 from a single load, and the deflection and moment under the load are then 9 % higher than Winkler's</li>
<li><b>Linear springs</b>track stiffness depends on the load level (Zarembski and Choros found modulus varying with load); measure it at the load of interest</li>
<li><b>Continuous support</b>rails actually sit on discrete sleepers; the continuous bed is their average, which is reasonable while the spacing is a fraction of 1/β. Discrete-support models are used where it is not, or where the track varies</li>
<li><b>Static, slender beam</b>moving loads at high speed, and deep beams, need more than this equation</li>
</ul>
