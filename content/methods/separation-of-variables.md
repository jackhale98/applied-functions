---
id: separation-of-variables
title: Separation of variables
glyph: modes
type: method
status: checked
summary: Solving a linear PDE by looking for solutions whose shape stays fixed while their size changes, then adding them up.
keywords: [product solution, eigenvalue problem, Sturm–Liouville, modes, boundary-value problem]
relations:
  - { type: solves, target: heat-equation }
  - { type: solves, target: wave-equation }
  - { type: uses, target: eigenfunction-expansion }
  - { type: uses, target: orthogonality }
verification: "The worked examples are checked in src/numerics/series.test.ts: λₙ = (n − ½)π solve cos λ = 0; the cosine modes are orthogonal on [0, 1] and projecting θ = 1 onto them gives cₙ = 2(−1)ⁿ⁺¹/λₙ; the cylinder's J₀ modes are orthogonal with weight r and give 2/(λJ₁(λ)). The series built from them agree with an independent finite-volume solver (src/numerics/conduction.test.ts). The steps and their limits are the standard method."
---
::widget{name="mode-gallery"}

## The idea {#intuition}

<p class="takeaway">Find the shapes that keep their form while they fade or oscillate, then build the real starting state out of them. The geometry decides the shapes: above, four geometries and three modes of each.</p>

## The steps {#steps}

For the heat equation in dimensionless form, $\theta_t = \theta_{xx}$ with $t$ the Fourier number:

1. **Guess a product:** $\theta = X(x)\,G(t)$.
2. **Split:** $G'/G = X''/X = -\lambda^2$.
3. **Shapes:** solve for $X$ with the boundary conditions; only some $\lambda$ work.
4. **Time:** $G = e^{-\lambda^2 t}$ (in dimensional terms, $e^{-\lambda^2\alpha t/L^2}$ with λ dimensionless and $\alpha t/L^2$ the Fourier number; for the wave equation $G'' = -c^2\lambda^2 G$ and the modes oscillate as cos and sin instead).
5. **Add up:** $\theta = \sum c_n X_n G_n$.
6. **Fit the start** using [[orthogonality]].

<details class="maths"><summary>Worked example: the plane wall</summary>

For $\theta_t = \theta_{\xi\xi}$ with $\theta_\xi(0) = 0$, $\theta(1) = 0$, $\theta(\xi,0) = 1$: step 3 gives $X = \cos\lambda\xi$ with $\cos\lambda = 0$, so $\lambda_n = (n - \tfrac12)\pi$; step 6 gives $c_n = 2(-1)^{n+1}/\lambda_n$. Full interactive version: [[plane-wall-conduction]]. The same steps with $J_0$: [[cylinder-conduction]].

</details>

## When it works {#limits}

<ul class="keyline">
<li><b>Linear</b>superposition must hold</li>
<li><b>Homogeneous boundaries</b>subtract the steady state first; this works when the boundary values and sources do not change with time</li>
<li><b>Simple shapes</b>planes, circles, spheres, rectangles</li>
<li><b>Otherwise</b>[[laplace-transform|Laplace transforms]] or [[finite-differences|numerical methods]]</li>
</ul>
