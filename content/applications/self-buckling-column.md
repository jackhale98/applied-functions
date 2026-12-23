---
id: self-buckling-column
title: How tall can a pole stand? Buckling under its own weight
short: Self-buckling column
glyph: heavy-column
type: application
status: checked
domains: [structures]
group: Beams and columns
summary: "A flagpole, mast or tree is compressed by its own weight, more at the bottom than the top. Past a critical height it bows over with no load at all: L = 1.986 (EI/w)^{1/3} (Greenhill, 1881). Below that height the weight still eats into the load the top can carry. Both come from the Airy functions."
keywords: [self-buckling, heavy column, Greenhill, own weight, flagpole, mast, antenna mast, tree height, critical height, "7.837", clamped free column, Euler buckling, Timoshenko, variable axial force, Airy equation]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: airy-functions, note: "the slope of the buckled pole is A Ai(−λ(s + c)) + B Bi(−λ(s + c))" }
  - { type: uses, target: beam-equation, note: "with an axial force that grows linearly down the column" }
  - { type: related-identity, target: column-buckling, note: "with no weight it reduces to Euler's clamped–free load π²EI/4L²" }
  - { type: related-identity, target: bessel-j, note: "equivalently J_{−1/3}(⅔y^{3/2}) = 0, Greenhill's original form" }
references:
  - { label: "A. G. Greenhill (1881), Determination of the greatest height consistent with stability that a vertical pole or mast can be made…, Proc. Camb. Phil. Soc. 4, 65–73", url: "https://en.wikipedia.org/wiki/Self-buckling", kind: wikipedia }
  - { label: "T. Wierzbicki, MIT 2.080J Structural Mechanics, lecture 10 (l³ = 7.837 EI/q)", url: "https://ocw.mit.edu/courses/2-080j-structural-mechanics-fall-2013/68c42799d8ec61fe7933cc5f7f74f8c1_MIT2_080JF13_Lecture10.pdf", kind: other }
  - { label: DLMF 9.2.1, url: "https://dlmf.nist.gov/9.2", kind: dlmf }
verification: "The root y₁ = 1.9863527 of √3 Ai(−y) + Bi(−y) = 0 matches the 40-digit first zero of J_{−1/3} (mpmath), so wL³/EI = 7.837347. Critical top loads from the Airy determinant are checked independently by RK4 shooting on θ″ = −(P̂ + qξ)θ from q = 0 to Greenhill's value; the start of the curve has slope −2(¼ − 1/π²) from the Rayleigh quotient, and Timoshenko's P + 0.3wL rule is within 5 %. The worked examples are tested in src/numerics/airyApps.test.ts."
---

::widget{name="self-buckling"}

## The problem {#greenhill}

<p class="takeaway">A column standing upright carries the weight of everything above each section, so its compression rises steadily from nothing at the top to its full weight at the base. A tall enough column bows over under that load alone.</p>

Measure $s$ down from the free top and let $\theta = dy/ds$ be the slope of the bowed column. The weight $w$ per unit length above a section, plus any load $P$ on top, bends it as it bows. Taking moments about the section and differentiating once (the shear balance) gives

$$EI\,\theta'' + (P + w s)\,\theta = 0, \qquad \theta'(0) = 0\ \text{(no moment at the free top)}, \quad \theta(L) = 0\ \text{(clamped base)}.$$

The coefficient grows linearly with $s$. With $\lambda = (w/EI)^{1/3}$ and $c = P/w$, the substitution $z = -\lambda(s + c)$ turns this into Airy's equation $\theta_{zz} = z\theta$ ([DLMF 9.2.1](dlmf:9.2.1)):

$$\theta = A\,\mathrm{Ai}(-\lambda(s + c)) + B\,\mathrm{Bi}(-\lambda(s + c)).$$

The two end conditions leave a nonzero $\theta$ only when

$$\mathrm{Ai}'(-\lambda c)\,\mathrm{Bi}(-\lambda(L + c)) - \mathrm{Bi}'(-\lambda c)\,\mathrm{Ai}(-\lambda(L + c)) = 0.$$

## Greenhill's height {#height}

<p class="takeaway">With nothing on top, the column stands until wL³/EI = 7.837. Its height grows only as the cube root of EI/w.</p>

With $P = 0$, $\mathrm{Ai}'(0)/\mathrm{Bi}'(0) = -1/\sqrt3$, and the condition becomes $\sqrt3\,\mathrm{Ai}(-y) + \mathrm{Bi}(-y) = 0$ with $y = \lambda L$. Its first root is $y_1 = 1.98635$, so

$$L_\text{crit} = 1.98635\left(\frac{EI}{w}\right)^{1/3}, \qquad \frac{wL^3}{EI} = 7.8373.$$

Greenhill found this in 1881, written as the first zero of $J_{-1/3}$ (the same thing: $\sqrt3\,\mathrm{Ai}(-y) + \mathrm{Bi}(-y) = 2\sqrt{y/3}\,J_{-1/3}(\tfrac23 y^{3/2})$). He used it to estimate how tall a tree could grow. For a uniform solid rod $EI/w = Ed^2/(16\rho g)$, so the height grows only as $d^{2/3}$: doubling the diameter raises it by a factor of 1.59.

- **A 100 mm solid softwood pole** ($E = 10$ GPa, 500 kg/m³) stands to **21.5 m**.
- **A 60 × 3 mm steel tube** stands to **20.2 m**, and **a 20 mm solid steel rod** to **8.0 m**.

Every one of these heights is a limit with no margin, no wind and a perfectly straight column. Real masts are guyed or tapered long before they get there.

## A load on top {#interaction}

<p class="takeaway">Below Greenhill's height the column can carry a load on top, but less than Euler's formula says, because the weight has used up part of its strength.</p>

In terms of $q = wL^3/EI$ and $\hat P = PL^2/EI$, the critical top load falls from Euler's clamped–free value $\pi^2/4$ at $q = 0$ to zero at $q = 7.837$. Near the start it falls with slope $2(\tfrac14 - 1/\pi^2) = 0.297$, from the Rayleigh quotient with the Euler mode $\cos(\pi s/2L)$. That is the origin of Timoshenko's rule of thumb, $P + 0.3\,wL \approx \pi^2EI/4L^2$: a load on top plus about 30 % of the column's weight. The left side stays within 5 % of Euler's load all the way to Greenhill's height, but that is not the same as predicting the top load within 5 %. From about $q = 1.2$ the rule overestimates the load the top can carry, by 5 % at $q = 5.1$ and by 32 % at $q = 7$. At Greenhill's height it still allows a positive load where the true answer is zero. Near the self-buckling height, use the exact curve. The widget's chart shows the exact curve from the Airy determinant, with Euler's weightless value for comparison.

The *antenna mast* preset is a 60 × 3 mm steel tube, 12 m tall, with 150 N on top. Its own weight is 496 N. The Airy curve gives a critical top load of 600 N there, while Euler's formula, ignoring the weight, says 750 N: leaving out the weight would overstate the margin by a quarter.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Straight, uniform, elastic</b>no initial crookedness, constant section and material; real poles taper, which raises the height a lot</li>
<li><b>Clamped base, free top</b>a rigid footing; a footing that rotates lowers the height</li>
<li><b>No wind</b>for real masts, flagpoles and trees wind bending usually governs long before self-buckling</li>
<li><b>Material values</b>typical, not design values: a design uses characteristic strengths, partial factors and a code's buckling curves</li>
</ul>
