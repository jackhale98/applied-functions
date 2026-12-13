---
id: heat-equation
title: Heat equation
glyph: spread
type: equation
status: draft
summary: How temperature spreads through a solid. The same diffusion equation governs moisture, dopants and, with a complex coefficient, AC current in a conductor.
keywords: [diffusion equation, Fourier's law, thermal diffusivity, conduction, parabolic PDE]
facets: { equation: [diffusion] }
relations:
  - { type: generalization-of, target: laplace-equation, note: steady state }
verification: The slab, cylinder and sphere forms below are the ones solved by the independent finite-volume solver in the test suite. The boundary-condition and maximum-principle statements have not yet been machine-checked.
---
::widget{name="diffusion-demo"}

## The equation {#definition}

<p class="takeaway">Temperature changes at a rate set by its curvature: peaks flatten, dips fill in, and the total heat stays the same. Try the three starting shapes above.</p>

$$\frac{\partial T}{\partial t} = \alpha\,\nabla^2 T, \qquad \alpha = \frac{k}{\rho c_p}$$

<details class="maths"><summary>Where it comes from, and its 1-D forms</summary>

Fourier's law $\mathbf q = -k\nabla T$ plus conservation of energy. In one dimension, with $d = 0, 1, 2$ for a wall, a long cylinder and a sphere,

$$\frac{\partial T}{\partial t} = \frac{\alpha}{r^{d}}\frac{\partial}{\partial r}\!\left(r^{d}\frac{\partial T}{\partial r}\right).$$

The factor $r^d$ is the area heat passes through; it is why the [[plane-wall-conduction|wall]] gives cosines and the [[cylinder-conduction|cylinder]] gives [[bessel-j|Bessel J₀]]. Copper ($\alpha \approx 10^{-4}\,\mathrm{m^2/s}$) responds about a hundred times faster than concrete ($\approx 10^{-6}$).

</details>

## Boundary conditions {#conditions}

| Type | Condition | Meaning |
|---|---|---|
| Fixed temperature | $T = T_s$ | surface held |
| Fixed flux | $-k\,\partial T/\partial n = q$ | heater; $q = 0$ insulated |
| Convection | $-k\,\partial T/\partial n = h(T - T_\infty)$ | cooled by a fluid |

The Biot number $hL/k$ picks between them: large means fixed temperature, small means [[lumped-capacitance|lumped]].

## What to expect {#properties}

<ul class="keyline">
<li><b>Smoothing</b>sharp features vanish first</li>
<li><b>No new extremes</b>without sources, temperature stays within its starting and boundary range</li>
<li><b>Steady state</b>[[laplace-equation|Laplace's equation]] ∇²T = 0</li>
<li><b>Solved by</b>[[separation-of-variables|separation]], [[error-function|erfc]], [[finite-differences|grids]]</li>
</ul>
