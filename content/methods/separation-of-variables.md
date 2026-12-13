---
id: separation-of-variables
title: Separation of variables
type: method
status: draft
summary: Solving a linear PDE by looking for solutions whose shape stays fixed while their size changes, then adding them up.
keywords: [product solution, eigenvalue problem, Sturm–Liouville, modes, boundary-value problem]
relations:
  - { type: solves, target: heat-equation }
  - { type: solves, target: wave-equation }
  - { type: uses, target: eigenfunction-expansion }
  - { type: uses, target: orthogonality }
verification: The worked plane-wall and cylinder results are the series checked in the conduction tests. The general statements have not yet been machine-checked.
---

## Intuition {#intuition}

Some patterns keep their shape while they decay or oscillate: a vibrating string's fundamental, the slowest-cooling temperature profile in a wall. These are the *modes* of the problem. Separation of variables finds them, then builds the actual initial state as a weighted sum of modes. Because each mode evolves independently, the whole solution follows.

## The steps {#steps}

Take the [[heat-equation]] in a plane wall, $\theta_t = \theta_{\xi\xi}$, with $\theta_\xi(0) = 0$, $\theta(1) = 0$ and $\theta(\xi, 0) = 1$.

1. **Assume a product.** $\theta = X(\xi)\,G(\mathrm{Fo})$. Substituting and dividing by $XG$ gives $G'/G = X''/X$.
2. **Separate.** The left side depends only on time and the right only on position, so both equal a constant, written $-\lambda^2$.
3. **Solve the spatial eigenvalue problem.** $X'' + \lambda^2 X = 0$ with the two homogeneous boundary conditions. Only $X = \cos\lambda\xi$ with $\cos\lambda = 0$ survive: $\lambda_n = (n - \tfrac12)\pi$.
4. **Solve in time.** $G' = -\lambda_n^2 G$ gives $G = e^{-\lambda_n^2 \mathrm{Fo}}$.
5. **Superpose.** $\theta = \sum c_n \cos(\lambda_n\xi)\,e^{-\lambda_n^2\mathrm{Fo}}$.
6. **Fit the initial condition** using [[orthogonality]]: multiply by $\cos\lambda_m\xi$ and integrate, which isolates $c_m = 2(-1)^{m+1}/\lambda_m$.

## Geometry decides the functions {#geometry}

The same six steps in other shapes change only step 3, the spatial equation and therefore its eigenfunctions:

| Geometry | Spatial equation | Eigenfunction | Eigenvalues |
|---|---|---|---|
| Plane wall | $X'' + \lambda^2 X = 0$ | $\cos\lambda\xi$ | $(n - \tfrac12)\pi$ |
| Long cylinder | $\rho^2 R'' + \rho R' + \lambda^2\rho^2 R = 0$ | [[bessel-j\|$J_0(\lambda\rho)$]] | zeros of $J_0$ |
| Sphere | $(\rho^2 R')' + \lambda^2\rho^2 R = 0$ | [[spherical-bessel\|$\sin(\lambda\rho)/(\lambda\rho)$]] | $n\pi$ |
| Circular membrane | Bessel's equation of order $m$ | $J_m(\lambda\rho)\cos m\phi$ | zeros of $J_m$ |

This is the main reason special functions matter in engineering: they are the eigenfunctions of the standard geometries. See [[plane-wall-conduction]] and [[cylinder-conduction]] for the full worked solutions with interactive plots.

## When it works and when it does not {#limits}

Requirements:

- **Linear equation and linear boundary conditions.** Superposition must hold.
- **Homogeneous boundary conditions** on the spatial coordinate. Non-zero fixed values are handled by first subtracting the steady-state solution, as $\theta = (T - T_s)/(T_i - T_s)$ does.
- **A coordinate system in which the boundary is a coordinate surface**: planes, circles, spheres, rectangles.

It is the wrong tool for nonlinear problems (temperature-dependent conductivity), irregular shapes, or boundary conditions that vary in time; use [[laplace-transform|Laplace transforms]], Duhamel's principle or [[finite-differences|numerical methods]] instead.
