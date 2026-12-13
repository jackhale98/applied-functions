---
id: plane-wall-conduction
title: Transient conduction in a plane wall
short: Plane-wall conduction
type: application
status: checked
domains: [thermal]
group: Transient conduction
summary: A plate or wall whose faces are suddenly held at a new temperature. How long the middle takes to follow, and why the answer is a cosine series.
keywords: [plate cooling, quenching, heat treatment, slab, wall heating, thermal soak, mould wall, Fourier number, Heisler]
facets: { equation: [diffusion], geometry: [slab] }
relations:
  - { type: uses, target: heat-equation }
  - { type: uses, target: separation-of-variables }
  - { type: uses, target: fourier-series }
  - { type: uses, target: exponential-function }
  - { type: analogous-to, target: cylinder-conduction }
  - { type: analogous-to, target: sphere-conduction }
verification: Series checked against 40-digit mpmath sums (agreement 1e-12) and an independent finite-volume Crank–Nicolson solver (agreement 5e-4, the solver's discretisation error). Initial, boundary, symmetry, energy and dimensional-scaling checks in src/numerics/conduction.test.ts.
---

A plate of thickness $2L$ starts at a uniform temperature $T_i$. At $t = 0$ both faces are brought to $T_s$ and held there. Heat leaves through the faces, the surface layers follow at once, and the middle lags behind. Typical cases: a steel plate in a quench, a mould wall after a temperature change, a battery cell pressed between cold plates.

::widget{name="conduction" geometry="slab"}

## The model {#model}

By symmetry only half the plate is needed: $x = 0$ is the mid-plane and $x = L$ the surface. Temperature obeys the one-dimensional [[heat-equation]]

$$\frac{\partial T}{\partial t} = \alpha\,\frac{\partial^2 T}{\partial x^2}, \qquad \alpha = \frac{k}{\rho c_p},$$

with $T(x,0) = T_i$, $T(L,t) = T_s$ and $\partial T/\partial x = 0$ at $x = 0$ (no heat crosses the mid-plane). In terms of $\theta = (T - T_s)/(T_i - T_s)$, $\xi = x/L$ and the Fourier number $\mathrm{Fo} = \alpha t/L^2$ the solution is

$$\theta(\xi,\mathrm{Fo}) = \sum_{n=0}^{\infty} \frac{4(-1)^n}{(2n+1)\pi}\,\cos\!\Big(\frac{(2n+1)\pi\xi}{2}\Big)\,\exp\!\Big(-\frac{(2n+1)^2\pi^2}{4}\,\mathrm{Fo}\Big).$$

The same result written with $\lambda_n = (n - \tfrac12)\pi$, $n = 1, 2, \dots$, is $\theta = \sum 2(-1)^{n+1}\lambda_n^{-1}\cos(\lambda_n\xi)\,e^{-\lambda_n^2\mathrm{Fo}}$, the form shared with the [[cylinder-conduction|cylinder]] and the [[sphere-conduction|sphere]].

## Why a cosine series {#why}

[[separation-of-variables|Separation of variables]] looks for solutions whose shape stays fixed while their size decays. Each such solution is a cosine across the wall, multiplied by an exponential in time. The shapes are forced by the two boundary conditions: zero slope at the mid-plane allows only cosines, and zero temperature at the surface allows only those cosines with a node at $\xi = 1$, so $\lambda_n = \pi/2, 3\pi/2, 5\pi/2, \dots$

Mode $n$ has $n - 1$ internal nodes and decays at rate $\lambda_n^2\alpha/L^2$. Mode 2 therefore dies 9 times faster than mode 1, mode 3 25 times faster. A uniform starting temperature is not one of these shapes, so it is built as a sum of them: a [[fourier-series|Fourier cosine series]]. The coefficients come from orthogonality of the cosines on $[0,1]$.

## What the Fourier number tells you {#fourier-number}

$\mathrm{Fo} = \alpha t/L^2$ compares the elapsed time with the time heat needs to diffuse across the half-thickness. Doubling the thickness quadruples every time in the transient; doubling the diffusivity halves them. Plates of copper and of concrete pass through identical states at identical $\mathrm{Fo}$.

Once $\mathrm{Fo}$ exceeds about 0.2 only the first mode is visible, and the whole wall cools in one fixed cosine shape. That is the basis of the "one-term" approximations and Heisler charts in heat-transfer texts.

## Truncating the series {#truncation}

At $t = 0$ the series has to reproduce a temperature that jumps from $T_i$ to $T_s$ at the surface. It converges there only in the mean: near the jump every partial sum overshoots, by about 18 % of $T_i - T_s$ however many terms are used (the Gibbs phenomenon, see [[fourier-series#gibbs|Fourier series]]). For any $t > 0$ each term carries $e^{-\lambda_n^2\mathrm{Fo}}$, the overshoot dies away, and the number of terms needed falls quickly. The widget's convergence plot shows the largest error over the profile for each number of terms.

Below $\mathrm{Fo} = 10^{-6}$ the widget shows the initial state rather than an unconverged sum. At such early times the wall behaves like a [[semi-infinite-heating|thick body]] and an error-function solution is more efficient.

## Same method, other shapes {#geometries}

The cylinder and sphere follow the same steps with different eigenfunctions: $J_0$ for the cylinder and $\sin z/z$ for the sphere. At equal $\mathrm{Fo}$, with $L$ the half-thickness or the radius, the sphere cools fastest and the wall slowest, because surface area per unit volume is $3/R$, $2/R$ and $1/L$ respectively.

::widget{name="geometry-compare"}

## Assumptions and limits {#limits}

- **One-dimensional.** The plate is wide compared with its thickness, so edges do not matter.
- **Constant properties.** $k$, $\rho$ and $c_p$ do not change with temperature.
- **Faces held exactly at $T_s$.** This is the limit of infinite Biot number $hL/k$. A real quench has a finite heat-transfer coefficient; that case is [[convective-cooling-biot]].
- **Uniform start, no internal heat generation, no phase change.**
- **Surface heat flux is infinite at $t = 0$.** The idealised step makes the surface gradient unbounded at the first instant.
