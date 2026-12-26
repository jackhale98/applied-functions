---
id: hole-stress-concentration
title: "Stress around a circular hole: the Kirsch solution"
short: Stress around a hole
glyph: kirsch
type: application
status: checked
domains: [structures]
group: Stress concentration and contact
summary: "Drill a small round hole in a plate pulled in one direction and the stress at the edge of the hole is three times the stress far away, whatever the hole's size. Kirsch's 1898 solution gives the whole field: 3× for a bolt hole in tension, 2× under equal tension both ways, 4× in shear, and how fast it fades away from the hole."
keywords: [stress concentration factor, Kt, Kirsch solution, circular hole, bolt hole, rivet hole, plate with a hole, pressure vessel nozzle, biaxial stress, hoop stress, ligament, finite width, Heywood, Peterson, fatigue crack initiation, plane stress, elasticity]
facets: { equation: [laplace], geometry: [slab] }
references:
  - { label: "Hong Kong Polytechnic University, AAE virtual lab: stress concentration (Kirsch K_t = 3; Heywood's finite-width fit K_t,net = 2 + (1 − d/W)³)", url: "https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/fatigue-crack-growth/stress-concentration.html", kind: other }
  - { label: "MIT OpenCourseWare 2.002, Lab 4: stress concentration around a circular hole (Kirsch field, ligament stress)", url: "https://ocw.mit.edu/courses/2-002-mechanics-and-materials-ii-spring-2004/09e8137971e754b1b7290a33a100bb05_lab_4_s04.pdf", kind: other }
  - { label: "Central circular hole in a finite-width plate: Peterson's polynomial fit for K_t (AMES calculator, after Pilkey)", url: "https://amesweb.info/stress-concentration-factor-calculator/central-circular-hole-in-plate.aspx", kind: other }
verification: "Checked in src/numerics/elasticity.test.ts: the field is traction-free on the hole and returns to the remote stresses far away; it satisfies both equilibrium equations (finite differences) at sample points; the edge peaks 3, 2 and 4 and the 2.5 for a 2:1 vessel shell; the ligament formula and its values at 2a and 3a; and Heywood's finite-width fit against Peterson's polynomial (within 1.5 % for d/W ≤ 0.5)."
---

::widget{name="kirsch"}

## Why a hole triples the stress {#idea}

<p class="takeaway">Load has to flow round the hole. The lines of force that would have passed through it crowd into the material at its sides, so the stress there rises, to exactly three times the remote stress at the edge of a round hole in a wide plate.</p>

For a plate in tension $\sigma$ along $x$, with a hole of radius $a$, the stresses in polar coordinates are (Kirsch, 1898)

$$\sigma_{rr} = \tfrac{\sigma}{2}\Big(1-\tfrac{a^2}{r^2}\Big) + \tfrac{\sigma}{2}\Big(1-\tfrac{4a^2}{r^2}+\tfrac{3a^4}{r^4}\Big)\cos2\theta,$$
$$\sigma_{\theta\theta} = \tfrac{\sigma}{2}\Big(1+\tfrac{a^2}{r^2}\Big) - \tfrac{\sigma}{2}\Big(1+\tfrac{3a^4}{r^4}\Big)\cos2\theta,\qquad \tau_{r\theta} = -\tfrac{\sigma}{2}\Big(1+\tfrac{2a^2}{r^2}-\tfrac{3a^4}{r^4}\Big)\sin2\theta.$$

At the edge $\sigma_{\theta\theta} = \sigma(1 - 2\cos2\theta)$:

- **On the diameter at right angles to the load** (θ = 90°): $3\sigma$, the peak. In the widget the load is horizontal, so these are the top and bottom of the hole.
- **On the load axis** (θ = 0): $-\sigma$, compression even though the plate is in tension.

Only $a/r$ appears, so the size of the hole does not matter, only its shape.

## Other loads {#biaxial}

<p class="takeaway">Stresses in two directions add. At the edge the hoop stress is σₓ(1 − 2cos2θ) + σᵧ(1 + 2cos2θ), so a second tension partly cancels the peak, and a compression makes it worse.</p>

- **Equal tension both ways** (a hole in a pressurised sphere, or a small hole at the centre of a spinning disc, where the stress is the same in every direction): $K_t = 2$.
- **A pressure-vessel shell**, where the hoop stress is twice the axial: the peak is $3 \times 2 - 1 = 5$ times the axial stress, or **2.5×** the hoop stress, at the two edge points on the hole's axial diameter, where the edge runs parallel to the hoop stress. This is why nozzle openings in vessels are reinforced.
- **Pure shear** ($\sigma_x = -\sigma_y$, as in a twisted tube): **4×**, with tension on one diagonal and compression on the other.

## How fast it fades {#ligament}

Along the section through the hole, at right angles to the load,

$$\sigma_x(r, 90°) = \sigma\Big(1 + \frac{a^2}{2r^2} + \frac{3a^4}{2r^4}\Big).$$

It falls from $3\sigma$ at the edge to $1.22\sigma$ one radius out ($r = 2a$) and to within 8 % of $\sigma$ by $r = 3a$. The concentration is local, which is why it matters most for fatigue, where cracks start at the peak, and less for static strength in ductile metals, which yield locally and redistribute the load.

## Finite width {#finite}

In a strip of width $W$ the hole also removes part of the section. Heywood's widely used fit gives the peak on the net-section stress as

$$K_{t,\mathrm{net}} = 2 + (1 - d/W)^3,$$

or $K_{t,\mathrm{net}}/(1 - d/W)$ on the remote stress. It matches Peterson's tabulated polynomial within 1.5 % up to $d/W$ = 0.5. A hole a fifth of the width ($d/W$ = 0.2) gives 3.14 times the remote stress.

## Assumptions {#assumptions}

- **Linear elastic, isotropic, plane stress:** a thin plate.
- **The hole is small** compared with the plate and far from edges and other holes. For finite width, use the fit above.
- **A smooth, round, empty hole:** a bolt that bears on the hole, a crack or a burr at the edge changes everything.

## Related {#related}

<ul class="keyline">
<li><b>[[thick-walled-cylinder|Thick-walled cylinders]]</b>the other classical plane-elasticity solution, the same 1/r² decay</li>
<li><b>[[hertz-contact|Hertz contact]]</b>stress concentrated by contact rather than by a hole</li>
<li><b>[[weibull-life|Weibull life]]</b>fatigue life, which starts at concentrations like these</li>
</ul>
