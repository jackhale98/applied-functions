---
id: beam-equation
title: Euler–Bernoulli beam equation
short: Beam equation
glyph: beam-mode
type: equation
status: checked
summary: "Fourth-order equation for the bending of slender beams. Its vibrations are built from sines, cosines and hyperbolic functions, and the supports at the two ends decide the natural frequencies."
keywords: [Euler–Bernoulli, beam bending, flexural rigidity, EI, natural frequency, mode shape, boundary conditions, clamped, pinned, simply supported, free, fixed–fixed, propped cantilever, free–free, frequency equation, eigenvalue]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: hyperbolic-functions }
  - { type: uses, target: root-finding }
  - { type: analogous-to, target: wave-equation, note: "fourth order in space, so its waves disperse" }
references:
  - { label: DLMF 4.28.1, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
  - { label: DLMF 4.28.2, url: "https://dlmf.nist.gov/4.28", kind: dlmf }
verification: Eigenvalues for all six pairs of clamped, pinned and free ends checked against 60-digit bisection of the classical equations (mpmath) to 1e-14, against nπ exactly for pinned–pinned, against the cantilever solver for 60 modes, and against an independent finite-element model (60 Hermite elements) to 1e-6. Exactly one root per bracket around each asymptote (dense scan). Mode shapes satisfy the end conditions, are orthonormal, have the node counts stated below, and free–free modes are orthogonal to the rigid-body motions. Ratios quoted below are tested in src/numerics/beamBC.test.ts.
---

::widget{name="beam-modes"}

## The equation {#definition}

<p class="takeaway">A beam resists being curved. Its bending stiffness EI, times the fourth derivative of the deflection, balances the load per unit length and the beam's own inertia.</p>

$$\frac{\partial^2}{\partial x^2}\!\left(EI\,\frac{\partial^2 w}{\partial x^2}\right) + \rho A\,\frac{\partial^2 w}{\partial t^2} = q(x, t)$$

<details class="maths"><summary>Where the fourth derivative comes from</summary>

Count $w$ positive in the direction of the load $q$. For small deflections the curvature is $w''$, and the bending moment is $M = EI\,w''$, with $E$ Young's modulus and $I$ the second moment of area of the cross-section. (This $M$ is positive when the beam hogs. [[beam-deflection]] counts sagging as positive and so writes $M = -EI\,v''$.) Equilibrium of a short slice gives the shear force $V = -M'$ and the load $q = -V'$. Put together, $(EI\,w'')'' = q$ for a static beam. Adding the inertia $\rho A\,\ddot w$ of the mass per length $\rho A$ gives the equation above. For a uniform beam it is $EI\,w'''' + \rho A\,\ddot w = q$.

</details>

## End conditions {#conditions}

<p class="takeaway">Each end needs two conditions. A clamp fixes the deflection and slope, a pin fixes the deflection and lets the moment vanish, and a free end carries no moment and no shear.</p>

| Support | Conditions | Meaning |
|---|---|---|
| Clamped (fixed) | $w = 0,\ w' = 0$ | welded, bolted rigidly or built in |
| Pinned (simply supported) | $w = 0,\ w'' = 0$ | a hinge or a knife edge: no moment |
| Free | $w'' = 0,\ w''' = 0$ | no moment and no shear force |

A sliding (guided) end, $w' = 0$ and $w''' = 0$, is the fourth classical case; it is not in the explorer.

## Free vibration {#vibration}

<p class="takeaway">Fix both ends and the first frequency is 6.36 times a cantilever's; pin both and it is 2.81 times. The supports change the frequencies far more than most changes of material or section.</p>

With $w = \phi(x)\cos\omega t$ and no load, a uniform beam gives $\phi'''' = \beta^4\phi$ with $\beta^4 = \rho A\omega^2/EI$. Its solutions are $\cos\beta x$, $\sin\beta x$, $\cosh\beta x$ and $\sinh\beta x$ ([[hyperbolic-functions]]). The four end conditions leave a nonzero solution only for special values $\lambda = \beta L$, and then

$$\omega_n = \lambda_n^2\sqrt{\frac{EI}{\rho A L^4}}.$$

| Supports | Frequency equation | λ₁ | λ₂ | λ₃ | f₁ ÷ cantilever f₁ |
|---|---|---|---|---|---|
| Clamped–free | $\cos\lambda\cosh\lambda = -1$ | 1.8751 | 4.6941 | 7.8548 | 1 |
| Pinned–pinned | $\sin\lambda = 0$ | π | 2π | 3π | 2.81 |
| Clamped–pinned | $\tan\lambda = \tanh\lambda$ | 3.9266 | 7.0686 | 10.2102 | 4.39 |
| Clamped–clamped | $\cos\lambda\cosh\lambda = 1$ | 4.7300 | 7.8532 | 10.9956 | 6.36 |
| Free–free | $\cos\lambda\cosh\lambda = 1$ | 4.7300 | 7.8532 | 10.9956 | 6.36 |
| Pinned–free | $\tan\lambda = \tanh\lambda$ | 3.9266 | 7.0686 | 10.2102 | 4.39 |

The frequency equations of free–free and clamped–clamped are the same, and so are those of pinned–free and clamped–pinned, but the mode shapes differ. A free–free beam can also translate and rotate as a rigid body, and a pinned–free beam can swing about its pin. Those motions have zero frequency and are not counted in the table.

Elastic mode $n$ has $n - 1$ nodes between the supports, except where the beam can also move as a rigid body: pinned–free modes have $n$ and free–free modes $n + 1$. The higher modes are not multiples of the first: for pinned–pinned $f_2/f_1 = 4$ exactly, for clamped–clamped about 2.76. As $n$ grows, $\lambda_n$ approaches a simple asymptote, $(n - \tfrac12)\pi$ for a cantilever, $(n + \tfrac12)\pi$ for clamped–clamped and $(n + \tfrac14)\pi$ for clamped–pinned. The gap shrinks like $e^{-\lambda}$ ($e^{-2\lambda}$ for clamped–pinned), and by mode 12 it is below $10^{-12}$.

## How it is computed here {#computing}

<p class="takeaway">One method for every pair of supports. The solution is written in functions that never exceed 1 along the beam, so the same code works for the first mode and the three-hundredth.</p>

The textbook form with $\cosh\beta x$ and $\sinh\beta x$ multiplies numbers near $e^{\lambda}/2$ and then subtracts them; the [[cantilever-natural-frequencies|cantilever page]] shows what that does to the high modes. Here, using [DLMF 4.28.1](dlmf:4.28.1) and [DLMF 4.28.2](dlmf:4.28.2), the four solutions are rewritten with $y = \lambda x/L$ as

$$e^{-y},\quad e^{\,y-\lambda},\quad \cos y,\quad \sin y, \qquad 0 \le y \le \lambda,$$

each between −1 and 1. The large factor $e^{\lambda}$ moves into a coefficient and is never formed.

<details class="maths"><summary>Implementation notes</summary>

- **Boundary matrix.** Each end gives two rows: the basis functions, or their derivatives, at $y = 0$ or $y = \lambda$. Every entry of the 4 × 4 matrix $M(\lambda)$ lies in $[-1, 1]$, tested up to mode 300.
- **Frequency function.** $\det M(\lambda)$, expanded by cofactors. It changes sign at each eigenvalue and stays of order 1, so it is plotted directly in the explorer.
- **Roots.** Scan from $\lambda = 0.5$ in steps of π/40 for sign changes, then polish each with the [[root-finding|Illinois method]] to $10^{-15}$. The scan starts above zero because $\det M \to 0$ as $\lambda \to 0$ for every pair of supports except clamped–free (where it tends to 8), and no elastic eigenvalue lies below 1.8. A dense scan in the tests confirms that each bracket of width π about an asymptote holds exactly one root.
- **Mode shapes.** The coefficients are the null vector of $M$, taken from the cofactors of whichever row gives the largest vector. The shape is normalised so that $\int_0^1\phi^2\,d\xi = 1$.

</details>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Slender beam</b>shear deformation and rotary inertia are ignored, so the length should be many times the depth. For short, deep beams and high modes the frequencies come out too high (Timoshenko theory corrects this)</li>
<li><b>Ideal supports</b>real clamps and bolted joints have some give, which lowers every frequency. Rotational give alone moves a fixed–fixed beam toward the pinned–pinned row; a cantilever with a flexible root drops below the clamped–free row, toward zero, and give in translation can take a beam below the pinned row</li>
<li><b>Uniform section, small deflection</b>EI and ρA are constant, and slopes stay small</li>
<li><b>No axial force</b>tension raises the frequencies; compression lowers them until the beam buckles</li>
</ul>

## Used in {#uses}

<ul class="keyline">
<li><b>[[cantilever-natural-frequencies|Cantilever frequencies]]</b>robot links, probes and sensor arms, with a tip payload</li>
<li><b>[[beam-deflection|Beam deflection]]</b>the static form $EI\,w'''' = q$</li>
<li><b>[[beam-elastic-foundation|Beam on an elastic foundation]]</b>rails and supported shafts</li>
<li><b>[[column-buckling|Column buckling]]</b>the same equation with an axial load</li>
</ul>
