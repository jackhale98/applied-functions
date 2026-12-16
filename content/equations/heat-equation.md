---
id: heat-equation
title: Heat equation
glyph: spread
type: equation
status: checked
summary: How temperature spreads through a solid. The same diffusion equation governs moisture, dopants and the magnetic field that carries AC current into a conductor (a complex coefficient appears once it is written for a steady sinusoid).
keywords: [diffusion equation, Fourier's law, thermal diffusivity, conduction, parabolic PDE]
references:
  - { label: "Thermal diffusivity of selected materials (copper 111, common brick 0.52, water 0.143 mm²/s), Wikipedia table with sources", url: "https://en.wikipedia.org/wiki/Thermal_diffusivity", kind: other }
facets: { equation: [diffusion] }
relations:
  - { type: generalization-of, target: laplace-equation, note: steady state }
verification: "The slab, cylinder and sphere forms below are the ones solved by the independent finite-volume solver in the test suite, which agrees with the series solutions of the conduction pages. The demo's discrete solver is tested for a maximum principle and for conserving heat with insulated ends (src/numerics/diffusion.test.ts). The boundary conditions are the standard ones (Fourier's law at the surface); the diffusivities are typical room-temperature values from the cited table."
---
::widget{name="diffusion-demo"}

## The equation {#definition}

<p class="takeaway">Temperature changes at a rate set by its curvature: peaks flatten, dips fill in, and with insulated ends, as in the demo, the total heat stays the same. Try the three starting shapes above.</p>

$$\frac{\partial T}{\partial t} = \alpha\,\nabla^2 T, \qquad \alpha = \frac{k}{\rho c_p}$$

This form assumes constant conductivity and no heat generated inside. In general $\rho c_p\,\partial T/\partial t = \nabla\cdot(k\nabla T) + \dot q$, with $\dot q$ the heat generated per unit volume.

<details class="maths"><summary>Where it comes from, and its 1-D forms</summary>

Fourier's law $\mathbf q = -k\nabla T$ plus conservation of energy. In one dimension, with $d = 0, 1, 2$ for a wall, a long cylinder and a sphere,

$$\frac{\partial T}{\partial t} = \frac{\alpha}{r^{d}}\frac{\partial}{\partial r}\!\left(r^{d}\frac{\partial T}{\partial r}\right).$$

The factor $r^d$ is proportional to the area heat passes through; it is why the [[plane-wall-conduction|wall]] gives cosines and the [[cylinder-conduction|cylinder]] gives [[bessel-j|Bessel J₀]]. Copper ($\alpha \approx 1.1\times10^{-4}\,\mathrm{m^2/s}$) responds about 200 times faster than common brick ($\approx 5.2\times10^{-7}$) and about 800 times faster than water ($1.4\times10^{-7}$). The time to soak through a thickness $L$ grows like $L^2/\alpha$, so the same brick wall twice as thick takes four times as long.

</details>

## Boundary conditions {#conditions}

| Type | Condition | Meaning |
|---|---|---|
| Fixed temperature | $T = T_s$ | surface held |
| Fixed flux | $-k\,\partial T/\partial n = q$ | $q$ leaving the body: negative for a heater, 0 if insulated |
| Convection | $-k\,\partial T/\partial n = h(T - T_\infty)$ | cooled by a fluid |

Here $n$ is the outward normal. For the convection condition, the Biot number $hL/k$ says which limit it is near: large behaves like a fixed temperature, small like a [[lumped-capacitance|lumped]] body.

## What to expect {#properties}

<ul class="keyline">
<li><b>Smoothing</b>sharp features vanish first</li>
<li><b>No new extremes</b>without sources, and with fixed-temperature or convective boundaries, temperature stays within the range of its starting values, boundary values and fluid temperature. A heater (fixed flux) breaks this</li>
<li><b>Steady state</b>[[laplace-equation|Laplace's equation]] ∇²T = 0 without internal heat generation; Poisson's equation with it</li>
<li><b>Solved by</b>[[separation-of-variables|separation]], [[error-function|erfc]], [[finite-differences|grids]]</li>
</ul>
