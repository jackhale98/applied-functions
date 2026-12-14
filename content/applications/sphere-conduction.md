---
id: sphere-conduction
title: Transient conduction in a sphere
short: Sphere conduction
glyph: sinc
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A ball or pellet whose surface is suddenly held at a new temperature. The series uses sin(λr)/(λr), the spherical Bessel function j₀, and a sphere cools faster than a wall or a bar of the same size.
keywords: [ball bearing, pellet, quench, sphere cooling, shot, catalyst bead, fruit cooling, food sterilisation, j0, sinc]
facets: { equation: [diffusion], geometry: [sphere] }
relations:
  - { type: uses, target: heat-equation }
  - { type: uses, target: separation-of-variables }
  - { type: uses, target: spherical-bessel }
  - { type: analogous-to, target: cylinder-conduction }
  - { type: analogous-to, target: plane-wall-conduction }
verification: The same series code as the wall and the cylinder, checked against 40-digit mpmath sums and an independent finite-volume solver (src/numerics/conduction.test.ts). The substitution u = rθ, the one-term accuracy for Fo ≥ 0.2, the non-converging centre series at Fo = 0, the worked steel-ball time and the comparison with a wall are tested in src/numerics/spherical.test.ts.
---

::widget{name="conduction" geometry="sphere"}

## The sphere is a wall in disguise {#substitution}

<p class="takeaway">Multiply the temperature by the radius and the sphere's equation becomes the plane wall's. So the modes are sine waves divided by r, sin(nπr/R)/(nπr/R), and the decay rates are set by nπ: simpler than the cylinder, which needs the zeros of J₀.</p>

$$\theta = \sum_{n=1}^{\infty} \underbrace{2(-1)^{n+1}}_{\text{how much}}\;\underbrace{\frac{\sin(n\pi r/R)}{n\pi r/R}}_{\text{shape}}\;\underbrace{e^{-n^2\pi^2\,\mathrm{Fo}}}_{\text{fade}}, \qquad \mathrm{Fo} = \frac{\alpha t}{R^2}$$

::widget{name="mode-stack" geometry="sphere"}

<details class="maths"><summary>Show the derivation</summary>

The radial [[heat-equation]] in a sphere is $\partial\theta/\partial t = \alpha\,(\theta_{rr} + 2\theta_r/r)$. With $u = r\theta$ this becomes $u_t = \alpha\,u_{rr}$, the slab equation, with $u = 0$ at the centre (θ finite) and at the surface. Sines fit: $u = \sin(n\pi r/R)$. Dividing by $r$ gives the mode shape $\sin z / z$, which is the [[spherical-bessel|spherical Bessel function]] $\mathsf{j}_0$, and its zeros $n\pi$ are the eigenvalues.

The amounts $2(-1)^{n+1}$ come from expanding $u = r$ (θ = 1 at the start) in those sines. The mean temperature is $\bar\theta = \sum (6/n^2\pi^2)\,e^{-n^2\pi^2\mathrm{Fo}}$.

</details>

## One term is usually enough {#one-term}

<p class="takeaway">From Fo = 0.2 on, the first term alone gives the centre temperature to within 0.3 %. Solve it for time and you have a hand formula.</p>

$$\theta_\text{centre} \approx 2\,e^{-\pi^2\mathrm{Fo}} \quad\Rightarrow\quad t \approx \frac{R^2}{\pi^2\alpha}\,\ln\frac{2}{\theta_\text{centre}}, \qquad \bar\theta \approx \frac{6}{\pi^2}\,e^{-\pi^2\mathrm{Fo}}$$

A 25 mm-radius carbon-steel ball at 600 °C, its surface held at 20 °C, has its centre down to 100 °C after about 14 s. That is an idealised bound with room-temperature properties: a real water quench limited by h ≈ 5000 W/(m² K) takes about 25 s, and averaged over 600 → 20 °C steel's k is lower and its c<sub>p</sub> higher, which lengthens both.

## How many terms you need {#truncation}

<p class="takeaway">Worse than the wall at early times: at the centre the amounts 2(−1)<sup>n+1</sup> do not shrink with n, so at t = 0 the partial sums just alternate 2, 0, 2, 0. A moment later the fading factors take over.</p>

::widget{name="truncation" geometry="sphere"}

## Shape matters {#geometries}

<p class="takeaway">A sphere has 3/R of surface per unit volume, a long cylinder 2/R, a wall 1/L. Its centre reaches θ = 0.1 in about 1/3.4 of the time the mid-plane of a wall takes, for a half-thickness equal to the radius.</p>

::widget{name="geometry-compare"}

## Assumptions {#limits}

<ul class="keyline">
<li><b>Radial flow</b>a whole sphere, uniform surface condition</li>
<li><b>Constant properties</b>a simplification for steel over hundreds of degrees</li>
<li><b>Surface held at T<sub>s</sub></b>infinite Biot number; finite h: [[convective-cooling-biot|convective cooling]]</li>
<li><b>No generation</b>uniform start, no phase change</li>
</ul>
