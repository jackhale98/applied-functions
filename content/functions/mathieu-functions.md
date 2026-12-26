---
id: mathieu-functions
title: "Mathieu functions, characteristic values and the stability chart"
short: Mathieu functions
glyph: mathieu
type: function
status: checked
summary: "Mathieu's equation is an oscillator whose stiffness is pumped up and down periodically. For each pumping strength q, only some values of a give bounded motion; between them lie the unstable tongues of the stability chart. The edges of the tongues are the characteristic values a_n(q) and b_n(q), and the periodic solutions on those edges are the Mathieu functions ce_n and se_n."
keywords: [Mathieu function, Mathieu equation, ce_n, se_n, characteristic value, characteristic number, eigenvalue, a_n(q), b_n(q), stability chart, Ince-Strutt diagram, tongues, Floquet, Floquet exponent, characteristic exponent, Hill's equation, parametric resonance, periodic coefficients, monodromy]
relations:
  - { type: generalization-of, target: mass-spring-damper, note: "with q = 0, Mathieu's equation is the undamped oscillator w″ + a w = 0" }
  - { type: related-identity, target: fourier-series, note: "ce_n and se_n are Fourier series whose coefficients are an eigenvector" }
references:
  - { label: DLMF 28.2.1, url: "https://dlmf.nist.gov/28.2", kind: dlmf }
  - { label: DLMF 28.2.16, url: "https://dlmf.nist.gov/28.2", kind: dlmf }
  - { label: DLMF 28.2.25, url: "https://dlmf.nist.gov/28.2", kind: dlmf }
  - { label: "DLMF §28.4, Fourier series", url: "https://dlmf.nist.gov/28.4", kind: other }
  - { label: "DLMF §28.17, Stability as x → ±∞ (the stability chart)", url: "https://dlmf.nist.gov/28.17", kind: other }
verification: "Characteristic values a₀…a₈ and b₁…b₈ checked against an independent 30-digit eigensolver (mpmath) at ten values of q from −5 to 100, to 4 × 10⁻¹⁵ of max(1, |value|), and against SciPy at q = 1. Also tested: a_n(0) = b_n(0) = n² (28.2.23–24), the orderings of 28.2.25 for both signs of q, the sign rules 28.2.26–28, ce_n and se_n against mpmath eigenvectors to 2 × 10⁻¹³ (normalisation 28.2.30, sign by continuity from q = 0), ∫ce_n² = π and orthogonality, the residual of the equation, cos πν = w_I(π) against mpmath's ODE solver to 10⁻¹² at ten points with a ≤ 25, |cos πν| = 1 on the characteristic curves, and agreement between the chart and the Floquet test at 400 points (src/numerics/mathieu.test.ts)."
---

::widget{name="mathieu-explorer"}

## The equation {#definition}

<p class="takeaway">A mass on a spring whose stiffness wobbles at a fixed rhythm. The question is not what the solution looks like but whether it stays bounded, and that depends only on two numbers, a and q.</p>

:::eq dlmf=28.2.1
\frac{d^2w}{dz^2} + (a - 2q\cos 2z)\,w = 0
:::

- **What a and q mean:** $a$ is the mean stiffness and $q$ the size of its periodic part, both measured against the pumping rhythm. The coefficient repeats every π.
- **Where it comes from:** a pendulum whose pivot is shaken, a ship whose righting moment changes as waves pass, an ion in an oscillating quadrupole field. See [[parametric-resonance|parametric resonance]].
- **q = 0:** an ordinary oscillator $w'' + aw = 0$, bounded for every $a > 0$.

## Floquet's theorem and the test for stability {#floquet}

<p class="takeaway">Over one period the equation maps the starting state to the end state by a fixed 2 × 2 matrix. If repeated application of that matrix keeps things bounded, the motion is stable. A single number, cos πν, decides it.</p>

Let $w_I$ be the solution that starts at $w = 1, w' = 0$. The characteristic exponent ν satisfies

:::eq dlmf=28.2.16
\cos \pi\nu = w_I(\pi; a, q)
:::

- **Stable:** if $|\cos\pi\nu| < 1$, ν is real and every solution stays bounded, a mix of frequencies ν + 2k.
- **Unstable:** if $|\cos\pi\nu| > 1$, ν is complex and one solution grows like $e^{\mu z}$ with $e^{\mu\pi} = |\cos\pi\nu| + \sqrt{\cos^2\pi\nu - 1}$, the larger eigenvalue of the one-period map. [DLMF §28.17](https://dlmf.nist.gov/28.17) defines stability in these terms.
- **Exactly 1:** the boundary, where one solution is periodic. Those periodic solutions are the Mathieu functions.

## Characteristic values and the chart {#chart}

<p class="takeaway">The boundaries between stable and unstable are the curves a = a<sub>n</sub>(q) and a = b<sub>n</sub>(q). They start at a = n² when q = 0 and open into tongues of instability as q grows.</p>

- **Order for q > 0:** $a_0 < b_1 < a_1 < b_2 < a_2 < \cdots$ ([DLMF 28.2.25](dlmf:28.2.25)).
- **The tongues:** between $b_n$ and $a_n$ the motion is unstable, and so is everything below $a_0$. In between, $a_n < a < b_{n+1}$, it is stable.
- **Width:** the first tongue, starting at a = 1, is about 2q wide. The n-th grows only like $q^n$, so the low tongues dominate.
- **Sign of q:** it does not matter for stability, since shifting z by π/2 flips the sign of cos 2z. The individual curves swap: $a_{2n+1}(-q) = b_{2n+1}(q)$ ([DLMF 28.2.27](dlmf:28.2.27)), while $a_{2n}$ and $b_{2n+2}$ are even in q ([DLMF 28.2.26](dlmf:28.2.26), [28.2.28](dlmf:28.2.28)).
- **At q = 0:** $a_n(0) = b_n(0) = n^2$ ([DLMF 28.2.23](dlmf:28.2.23), [28.2.24](dlmf:28.2.24)).

## The Mathieu functions ceₙ and seₙ {#functions}

On the curve $a = a_n(q)$ there is an even periodic solution $\mathrm{ce}_n(z, q)$; on $a = b_n(q)$ an odd one, $\mathrm{se}_n(z, q)$. At $q = 0$ they are $\cos nz$ and $\sin nz$ (and $1/\sqrt2$ for $\mathrm{ce}_0$). They are normalised so that $\int_0^{2\pi}\mathrm{ce}_n^2\,dz = \pi$ ([DLMF 28.2.30](dlmf:28.2.30)), and their sign is fixed by continuity from q = 0 ([DLMF 28.2.29](dlmf:28.2.29)); for real q that is the same as $\mathrm{ce}_n(0,q) > 0$ and $\mathrm{se}_n'(0,q) > 0$. For large q they crowd into the region round $z = \pi/2$, where $a - 2q\cos 2z$ is largest.

They are the angular solutions for waves in elliptic geometry (an elliptic membrane, an elliptic waveguide). Here they matter as the edges of the stability tongues.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[parametric-resonance|Parametric resonance]]</b>Kapitza's upside-down pendulum, a pumped swing, ships rolling in head seas, and the quadrupole mass filter</li>
</ul>

## Computing them {#computing}

<details class="maths"><summary>Implementation notes</summary>

- **Characteristic values.** Putting $\mathrm{ce}_{2n} = \sum A_{2m}\cos 2mz$ into the equation gives a three-term recurrence: an eigenvalue problem for a symmetric tridiagonal matrix (after scaling $A_0$ by √2). There are four such matrices, one for each of $\mathrm{ce}_{2n}$, $\mathrm{ce}_{2n+1}$, $\mathrm{se}_{2n+1}$, $\mathrm{se}_{2n+2}$ ([DLMF §28.4](https://dlmf.nist.gov/28.4)).
- **Bisection.** Each eigenvalue is found by bisection on a Sturm count, which gives every eigenvalue independently, to full precision. The matrix is truncated at about $n/2 + 20 + 3\sqrt{|q|}$ terms, well past where the coefficients fall below rounding.
- **Functions.** The Fourier coefficients come from inverse iteration at the computed eigenvalue. The sign is chosen so that $\mathrm{ce}_n(0, q) > 0$ and $\mathrm{se}_n'(0, q) > 0$, which agrees with SciPy.
- **The Floquet test.** $\cos\pi\nu = w_I(\pi)$ by fourth-order Runge–Kutta with Richardson extrapolation. Because the coefficient is even, only half a period is needed: $w_I(\pi) = 2w_I(\pi/2)\,w_{II}'(\pi/2) - 1$ ([DLMF 28.2.11](dlmf:28.2.11) with the Wronskian), where $w_{II}$ starts at $w = 0, w' = 1$.

</details>

## Range {#range}

- **Characteristic values:** integer order up to 8 on the chart and in the tests; real q (tested from −5 to 100, checked independently to 1000).
- **Functions:** real z and |q| up to about 300 (tested to 100). Beyond that the sign rule, which reads exponentially small values at z = 0, starts to fail.
- **The Floquet test:** real a and q. It is good to about 10⁻¹² at the test points (a ≤ 25) and about 10⁻¹⁰ at large a or q, so a point within that of a boundary can be misjudged. The number of steps grows with $\sqrt{|a| + 2|q|}$.

## Related {#related}

<ul class="keyline">
<li><b>[[spheroidal-wave-functions|Spheroidal wave functions]]</b>the matching functions for ellipsoids of revolution, computed from the same kind of three-term relation</li>
</ul>
