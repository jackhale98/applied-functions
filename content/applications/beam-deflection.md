---
id: beam-deflection
title: Beam deflection (Euler–Bernoulli)
glyph: deflection
type: application
status: checked
domains: [structures]
group: Beams and columns
summary: "How far a robot link, shelf, gantry or pipe sags under load, and how hard it is working. The static beam equation EI d⁴v/dx⁴ = q integrates to cubics joined at the loads; the ends decide the constants. Deflection, bending moment, shear and peak stress for any pair of clamped, pinned or free ends."
keywords: [beam deflection, cantilever, simply supported, fixed–fixed, propped cantilever, bending moment diagram, shear force diagram, Macaulay, flexural rigidity, EI, second moment of area, bending stress, robot link stiffness, sag, superposition]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: beam-equation, note: "the same equation with no inertia: EI d⁴v/dx⁴ = q" }
  - { type: related-identity, target: cantilever-natural-frequencies, note: "the static tip stiffness 3EI/L³ sets the payload's first frequency" }
  - { type: related-identity, target: column-buckling, note: "the same ends and the same EI; an axial load adds P v''" }
references:
  - { label: "Wikipedia: Euler–Bernoulli beam theory", url: "https://en.wikipedia.org/wiki/Euler%E2%80%93Bernoulli_beam_theory", kind: wikipedia }
  - { label: "Wikipedia: Macaulay's method", url: "https://en.wikipedia.org/wiki/Macaulay%27s_method", kind: wikipedia }
verification: "Deflection and slope at the nodes, for all six workable pairs of ends under one combined set of point and uniform loads, agree with an independent finite-element model (80 Hermite elements, exact at the nodes) to 1e-10. Moment and shear are checked against eight textbook cases (cantilever, simply supported and fixed–fixed under point and uniform loads, the propped cantilever under a uniform load), equilibrium of forces and moments, the end conditions, V = dM/dx, the shear jump at a load, superposition and the refusal of mechanisms, and the three worked examples below, are tested in src/numerics/beamStatic.test.ts."
---

::widget{name="beam-static"}

## The equation {#equation}

<p class="takeaway">With nothing moving, the beam equation loses its inertia term. The fourth derivative of the deflection, times the bending stiffness EI, equals the load per unit length.</p>

$$EI\,\frac{d^4 v}{dx^4} = q(x), \qquad M = -EI\,v'', \qquad V = \frac{dM}{dx} = -EI\,v'''.$$

Here $v$ is the deflection (downwards positive, like the loads), $M$ the bending moment (sagging positive) and $V$ the shear force. $E$ is the material's Young's modulus and $I$ the second moment of area of the cross-section about the bending axis: $bh^3/12$ for a rectangle, $\pi(D^4 - d^4)/64$ for a tube. Depth counts as its cube, which is why beams are deep and links are tubes.

Integrating four times gives a cubic between loads. A point load $P$ at $x = a$ adds $P\langle x - a\rangle^3/6$ to $EI\,v$, and a uniform load $q$ from $c$ to $d$ adds $q(\langle x - c\rangle^4 - \langle x - d\rangle^4)/24$, where $\langle u\rangle = \max(u, 0)$ (Macaulay's brackets). So

$$EI\,v = C_0 + C_1 x + \tfrac12 C_2 x^2 + \tfrac16 C_3 x^3 + \sum \tfrac16 P\langle x - a\rangle^3 + \sum \tfrac1{24} q\bigl(\langle x - c\rangle^4 - \langle x - d\rangle^4\bigr).$$

## The ends {#supports}

<p class="takeaway">Each end supplies two conditions, so the four constants are fixed. A clamp holds position and slope, a pin holds position but carries no moment, a free end carries neither moment nor shear.</p>

| End | Conditions |
|---|---|
| Clamped (built in) | $v = 0$, $v' = 0$ |
| Pinned (simple support) | $v = 0$, $M = 0$ |
| Free | $M = 0$, $V = 0$ |

The constants $C_0 \dots C_3$ are $EI$ times $v$, $v'$, $v''$, $v'''$ at the left end, so that end sets two of them to zero directly. The right end's two conditions, evaluated just beyond the beam so that a load at the very tip is counted, give two linear equations for the other two. Free–free, pinned–free and free–pinned beams are mechanisms: the equations have no solution, and the widget says so.

The standard results all follow, and the tests check each one:

| Case | Largest deflection | Largest moment |
|---|---|---|
| Cantilever, end load $P$ | $PL^3/3EI$ | $PL$ at the clamp |
| Cantilever, uniform $q$ | $qL^4/8EI$ | $qL^2/2$ at the clamp |
| Simply supported, central $P$ | $PL^3/48EI$ | $PL/4$ |
| Simply supported, uniform $q$ | $5qL^4/384EI$ | $qL^2/8$ |
| Both ends clamped, uniform $q$ | $qL^4/384EI$ | $qL^2/12$ at the ends |
| Clamped–pinned, uniform $q$ | $qL^4/184.6EI$ at $0.578L$ from the clamp | $qL^2/8$ at the clamp |

Clamping both ends of a uniformly loaded beam cuts its sag to a fifth of the simply supported value. Because everything is linear, loads add: the deflection under several loads is the sum of the deflections under each.

## Worked examples {#examples}

<p class="takeaway">The three presets in the widget, with the beam's own weight included.</p>

- **Robot link.** An aluminium tube, 40 mm × 2 mm, 1 m long, clamped at the shoulder with a 5 kg payload (49 N) at the tip. $I = 43\,216\ \text{mm}^4$, $EI = 2982\ \text{N·m}^2$. The payload alone deflects the tip $PL^3/3EI = 5.48$ mm, and the tube's own weight (6.3 N/m) adds 0.27 mm, for 5.74 mm in all. The peak stress at the shoulder is only 24 MPa: the link is limited by stiffness, not strength. The same $3EI/L^3$ is the [[cantilever-natural-frequencies|spring that sets its first natural frequency]].
- **Gantry beam.** A solid 20 × 60 mm aluminium bar (illustrative; real gantries use hollow extrusions) spanning 1.5 m between pins, with a 300 N carriage at mid-span: 0.93 mm of sag, L/1600.
- **Welded pipe.** DN 50 steel pipe (60.3 × 3.9 mm) spanning 3 m between two welded ends, carrying 250 N/m plus its own 53 N/m: 1.16 mm at mid-span. The largest moment, 227 N·m, is at the welds rather than at mid-span (twice the mid-span value), so the joints carry the highest stress.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Slender beam</b>shear deformation is ignored. For a simply supported rectangle under a central load it adds a fraction (E/κG)(h/L)² of the bending deflection, with κ = 5/6: about 3 % at span ÷ depth = 10 for steel, under 1 % at 20. It is four times that with both ends clamped, and more again for thin-walled tubes, whose shear coefficient is lower. Short, deep beams need Timoshenko's theory</li>
<li><b>Small slopes</b>the curvature is v″/(1 + v′²)<sup>3/2</sup>, taken here as v″. At a slope of 0.1 that is 1.5 % out. Larger rotations make the geometry nonlinear (the elastica), and a beam held axially at both ends also starts to stretch once its deflection approaches its depth</li>
<li><b>Linear elastic</b>stresses stay below yield. The widget compares the peak bending stress Mc/I with a typical yield strength; real grades vary widely</li>
<li><b>Ideal supports</b>a real clamp lets the beam rotate a little, so a "fixed" end is somewhere between the clamped and pinned answers</li>
<li><b>Uniform section and material</b>tapered or stepped beams need EI(x) inside the integrals</li>
</ul>
