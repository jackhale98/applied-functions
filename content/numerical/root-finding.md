---
id: root-finding
title: Root finding
type: numerical
glyph: root
status: checked
summary: "Bisection, Newton, secant and safeguarded hybrids, raced on real engineering equations. Why this library brackets every root, and why the form of the equation matters as much as the method."
keywords: [root finding, bisection, Newton's method, Newton–Raphson, secant method, regula falsi, Illinois method, Brent, bracketing, transcendental equation, convergence order, eigenvalues, zeros]
relations:
  - { type: solves, target: convective-cooling-biot, note: decay-rate equations }
  - { type: solves, target: cantilever-natural-frequencies, note: frequency equation }
verification: Every method is run on the cantilever frequency equation and checked against a 60-digit reference; exact step counts, convergence orders, the wrong-root and no-bracket cases, and the raw-versus-scaled comparison are tested in src/numerics/roots.test.ts and beam.test.ts.
---

::widget{name="root-race"}

## Five ways to solve f(x) = 0 {#methods}

<p class="takeaway">Bisection is slow and certain. Newton is fast and reckless. The methods used throughout this library combine the two: keep a bracket that is known to hold the root, and take fast steps only while they stay inside it.</p>

<ul class="keyline">
<li><b>Bisection</b>halve a bracket [a, b] where f changes sign: one binary digit per step: from a bracket of width π, 48 halvings leave an interval of 10⁻¹⁴ and about 52 reach full double precision</li>
<li><b>Newton</b>x − f/f′: the number of correct digits roughly doubles each step near a simple root, but from a poor start it can land anywhere</li>
<li><b>Secant</b>Newton with f′ replaced by the slope through the last two points: order about 1.6, no derivative needed</li>
<li><b>Illinois</b>regula falsi that halves the stale end's value, so it never stalls; stays in the bracket</li>
<li><b>Safeguarded Newton</b>Newton steps, with a bisection whenever a step would leave the bracket</li>
</ul>

The two fast updates are

$$x_{k+1} = x_k - \frac{f(x_k)}{f'(x_k)} \quad\text{(Newton)}, \qquad x_{k+1} = x_k - f(x_k)\,\frac{x_k - x_{k-1}}{f(x_k) - f(x_{k-1})} \quad\text{(secant)}.$$

Near a simple root the error $e_k$ shrinks like $e_{k+1} \propto e_k^{\,p}$, with $p = 2$ for Newton, $p = (1 + \sqrt5)/2 \approx 1.618$ for the secant method and $p = 1$, a halving per step, for bisection.

On the cantilever equation from a bracket [0, π], stopping once a step is below 10⁻¹⁴, bisection takes 48 halvings, Illinois 8 points, and the secant method 8 points and Newton 6, counting their starting points. Started at 1, Newton never leaves the bracket, so safeguarded Newton takes exactly the same steps; it shows 5 because it stops on the size of its predicted step without evaluating f once more.

## Fast is not the same as right {#wrong-root}

<p class="takeaway">Take sech λ + cos λ = 0. Started at 0.2 instead of 1, Newton converges perfectly, to the cantilever's second mode (4.694) instead of the first. Started at 3 it finds −1.875, a root with no physical meaning. A bracket rules both out.</p>

The unscaled form 1 + cos λ cosh λ = 0 has the same roots, but Newton then wanders elsewhere: from 0.2 to 375.4, from 1 to 51.8, and from 3 to the right answer, 1.875.

The eigenvalues on this site are found inside brackets known to contain exactly one root: the zeros of [[spherical-bessel|jₙ]], the decay rates on [[convective-cooling-biot]] and the frequencies on [[cantilever-natural-frequencies]] and the [[beam-equation]]. The zeros of [[bessel-j|J₀]] are the exception: Newton's method starts from McMahon's asymptotic formula, which is already within 0.1 % of the right zero, and every zero used is checked against mpmath in the tests. In the race above, a bracket with no sign change is reported rather than guessed at.

## The form of the equation matters {#scaling}

<p class="takeaway">1 + cos λ cosh λ = 0 and sech λ + cos λ = 0 have the same roots. But by the 14th root cosh λ ≈ 10¹⁸, and the first form's values there are rounding noise in the thousands. You cannot judge convergence by how small f is, and past λ ≈ 710 cosh overflows and the first form fails completely.</p>

Dividing through by cosh λ keeps the function of order one, so its size near a root means something. The same idea appears on [[convective-cooling-biot]]: λ tan λ = Bi is solved as λ sin λ − Bi cos λ = 0, which has no poles.

## Choosing a method {#choosing}

<ul class="keyline">
<li><b>One root, known bracket</b>Illinois or safeguarded Newton: fast and cannot escape</li>
<li><b>Many roots</b>find a bracket for each first (sign changes, interlacing, known asymptotes), then solve inside each</li>
<li><b>No derivative</b>secant or Illinois</li>
<li><b>Hard guarantee needed</b>bisection, at roughly three steps per decimal digit</li>
</ul>
