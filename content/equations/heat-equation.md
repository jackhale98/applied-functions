---
id: heat-equation
title: Heat equation
type: equation
status: draft
summary: How temperature spreads through a solid. The same diffusion equation governs moisture, dopants and, with a complex coefficient, AC current in a conductor.
keywords: [diffusion equation, Fourier's law, thermal diffusivity, conduction, parabolic PDE]
facets: { equation: [diffusion] }
relations:
  - { type: generalization-of, target: laplace-equation, note: steady state }
verification: The slab, cylinder and sphere forms below are the ones solved by the independent finite-volume solver in the test suite. The boundary-condition and maximum-principle statements have not yet been machine-checked.
---

## Intuition {#intuition}

Heat flows from hot to cold at a rate proportional to the temperature gradient (Fourier's law, $\mathbf q = -k\nabla T$). Where more heat flows into a small region than out of it, that region warms. Combining the two gives an equation in which temperature changes in time at a rate set by its *curvature* in space: a local peak is flattened, a local dip is filled in.

## The equation {#definition}

For constant conductivity $k$, density $\rho$ and specific heat $c_p$, with no internal heat generation,

$$\frac{\partial T}{\partial t} = \alpha\,\nabla^2 T, \qquad \alpha = \frac{k}{\rho c_p}\ \ [\mathrm{m^2/s}].$$

The thermal diffusivity $\alpha$ is the ratio of how well a material conducts heat to how much heat it must absorb to warm up. Copper (about $10^{-4}\,\mathrm{m^2/s}$) responds roughly a hundred times faster than concrete (about $10^{-6}$).

## One-dimensional forms {#forms}

When temperature varies only with one coordinate, the Laplacian takes a form that depends on the geometry. With $d = 0, 1, 2$ for a plane wall, a long cylinder and a sphere:

$$\frac{\partial T}{\partial t} = \frac{\alpha}{r^{d}}\,\frac{\partial}{\partial r}\!\left(r^{d}\,\frac{\partial T}{\partial r}\right) = \alpha\left(\frac{\partial^2 T}{\partial r^2} + \frac{d}{r}\frac{\partial T}{\partial r}\right).$$

The factor $r^d$ is the area through which heat flows at radius $r$. It is the source of the different eigenfunctions in the [[plane-wall-conduction|plane wall]] (cosines), the [[cylinder-conduction|cylinder]] ([[bessel-j|Bessel J₀]]) and the [[sphere-conduction|sphere]] ($\sin z/z$).

## Dimensionless form {#dimensionless}

With a length scale $L$, $\theta = (T - T_s)/(T_i - T_s)$, $\rho = r/L$ and the Fourier number $\mathrm{Fo} = \alpha t/L^2$:

$$\frac{\partial \theta}{\partial \mathrm{Fo}} = \frac{1}{\rho^{d}}\frac{\partial}{\partial \rho}\!\left(\rho^{d}\frac{\partial\theta}{\partial\rho}\right).$$

Material and size disappear: every plate with the same boundary conditions follows the same curves in $\mathrm{Fo}$. This is why one plot covers all materials.

## Boundary and initial conditions {#conditions}

A solution needs an initial temperature field and one condition on each boundary:

| Type | Condition | Physical meaning |
|---|---|---|
| Dirichlet | $T = T_s$ | surface held at a temperature |
| Neumann | $-k\,\partial T/\partial n = q$ | prescribed flux; $q = 0$ is insulation or symmetry |
| Robin | $-k\,\partial T/\partial n = h\,(T - T_\infty)$ | convection to a fluid |

The Biot number $\mathrm{Bi} = hL/k$ compares surface resistance with internal resistance. $\mathrm{Bi} \to \infty$ recovers the Dirichlet case used in the conduction pages; small $\mathrm{Bi}$ leads to [[lumped-capacitance]] behaviour.

## Behaviour worth knowing {#properties}

- **Smoothing.** Any sharp feature in the initial temperature is smoothed instantly; high spatial frequencies decay fastest, at a rate proportional to their wavenumber squared.
- **Maximum principle.** Without heat sources, the temperature inside never exceeds the largest initial or boundary value, nor falls below the smallest.
- **Infinite signal speed.** A change at the surface is felt everywhere immediately, though exponentially weakly. This is a property of the model, accurate for engineering time scales.
- **Steady state** is the [[laplace-equation|Laplace equation]] $\nabla^2 T = 0$.

## Solution methods {#methods}

- [[separation-of-variables|Separation of variables]] for simple shapes with steady boundary conditions.
- Similarity solutions with the [[error-function]] for thick bodies at early times.
- [[laplace-transform|Laplace transforms]] for time-dependent boundary conditions.
- [[finite-differences|Finite differences or finite volumes]] for anything else; the test suite uses one to check the series solutions.
