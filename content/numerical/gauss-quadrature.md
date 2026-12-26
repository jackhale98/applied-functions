---
id: gauss-quadrature
title: Gauss–Legendre quadrature
short: Gaussian quadrature
type: numerical
glyph: quadrature
status: checked
summary: "Numerical integration with the sample points placed at the zeros of a Legendre polynomial. n points integrate any polynomial of degree 2n − 1 exactly, twice what equally spaced points manage, and smooth integrands converge geometrically. Raced here against the trapezium and Simpson rules."
keywords: [Gaussian quadrature, Gauss–Legendre, numerical integration, quadrature nodes, weights, trapezium rule, trapezoidal rule, Simpson's rule, Runge, convergence rate, finite element integration, Bernstein ellipse]
relations:
  - { type: uses, target: legendre-polynomials, note: "nodes are the zeros of Pₙ, weights 2/((1 − x²)Pₙ′²)" }
  - { type: solves, target: clothoid-paths, note: "segments where the Fresnel form would cancel" }
references:
  - { label: DLMF 3.5.19, url: "https://dlmf.nist.gov/3.5", kind: dlmf }
  - { label: DLMF 3.5.21, url: "https://dlmf.nist.gov/3.5", kind: dlmf }
verification: "Nodes and weights agree with 50-digit roots of Pₙ (n = 2, 3, 5, 10, 20, 64) and with DLMF Table 3.5.1. The tests check: weights summing to 2 up to n = 1000; exactness to degree 2n − 1 and an error of exactly γₙ for x^{2n}; the error term 3.5.19 bracketing the error for eˣ; the race numbers and convergence rates quoted below; and node interlacing at n = 1000 (src/numerics/legendre.test.ts)."
---

::widget{name="gauss-race"}

## The idea {#idea}

<p class="takeaway">An n-point rule has 2n numbers to choose: n positions and n weights. Choosing all of them, rather than fixing the positions in advance, lets the rule integrate every polynomial up to degree 2n − 1 exactly.</p>

Any quadrature rule replaces the integral by a weighted sum of samples ([DLMF 3.5.15](dlmf:3.5.15)):

$$\int_{-1}^{1} f(x)\,dx \approx \sum_{k=1}^{n} w_k f(x_k).$$

Equally spaced points fix the $x_k$ in advance and leave only the weights to choose, so $n$ points can be exact at best for degree $n - 1$ (Simpson's rule happens to gain one more by symmetry). Gauss took the $x_k$ to be the zeros of the Legendre polynomial $P_n$, with weights $w_k = 2/((1 - x_k^2)P_n'(x_k)^2)$. The rule is then exact for every polynomial of degree up to $2n - 1$ ([DLMF 3.5.20_1](dlmf:3.5.20_1)), and its error is ([DLMF 3.5.19](dlmf:3.5.19), [3.5.21](dlmf:3.5.21))

$$E_n = \gamma_n\frac{f^{(2n)}(\xi)}{(2n)!}, \qquad \gamma_n = \frac{2^{2n+1}(n!)^4}{(2n + 1)((2n)!)^2},$$

for some $\xi$ in $(-1, 1)$. On another interval $[a, b]$ the nodes are stretched to $\tfrac{a+b}{2} + \tfrac{b-a}{2}x_k$ and the weights scaled by $\tfrac{b-a}{2}$.

The nodes bunch towards the ends of the interval, and the weights there are small. With $n = 5$ the nodes are $0$, $\pm0.5385$ and $\pm0.9062$, with weights $0.5689$, $0.4786$ and $0.2369$ (DLMF Table 3.5.1).

## The race {#race}

<p class="takeaway">How fast the error falls depends on how smooth the integrand is, not on the rule alone. For an analytic integrand that does not vanish at the ends, Gauss wins by many orders of magnitude once there are enough points to resolve it. The exception is an integrand that dies out before both ends, like the narrow peak exp(−100x²), or one integrated over whole periods: there the plain trapezium rule converges just as spectacularly, and beats Gauss from 5 points up. Across a kink or an infinite slope every rule is slow, unless the kink falls on the edge between two panels.</p>

- **Smooth** ($e^x\cos 4x$), 11 function evaluations: Gauss is within $2 \times 10^{-14}$ (relative), Simpson's rule about $6 \times 10^{-4}$ out and the trapezium rule about $4 \times 10^{-2}$. Gauss's error falls faster than any power of $n$.
- **Runge's function** $1/(1 + 25x^2)$ is smooth on the real line but has poles at $\pm i/5$. Gauss still converges geometrically, but more slowly, about as $\rho^{-2n}$ with $\rho = \tfrac15 + \sqrt{1 + \tfrac1{25}} = 1.22$: a relative error of $4.4 \times 10^{-9}$ at $n = 50$.
- **A kink** ($|x|$): Gauss's advantage is gone. Its error falls only as about $n^{-2}$ ($7.5 \times 10^{-3}$ at $n = 10$, $5 \times 10^{-4}$ at $n = 40$), and a node on the kink, with odd $n$, does not help. The trapezium rule with an odd number of points has a grid point exactly on the kink, so it integrates the two straight pieces exactly. That luck is the real lesson: split the interval at a kink and every rule becomes accurate again.
- **Infinite slope at the ends** ($\sqrt{1 - x^2}$): every rule converges only algebraically, Gauss as $n^{-3}$.

In practice this is why finite-element codes integrate their element matrices with a few Gauss points (the integrands are polynomials), and why an integrand with a kink should be split at the kink before any rule is applied. This library splits its Legendre-series integrals at jumps for the same reason.

## Computing the nodes {#nodes}

<p class="takeaway">Start from an asymptotic guess for each zero of Pₙ and polish it with Newton's method; P and P′ come from the three-term recurrence.</p>

Tricomi's estimate $x_k \approx (1 - \tfrac{1}{8n^2} + \tfrac{1}{8n^3})\cos\frac{\pi(4k - 1)}{4n + 2}$ is close enough that Newton's method typically needs three or four steps for each node, and the work is $O(n^2)$ in all. Near the ends of the interval a weight depends on $1 - x_k^2$, which carries the rounding of its node. The weights there are good to about $10^{-15}/(1 - x_k^2)$ relative, which hardly matters, because those weights are small. For thousands of nodes there are alternatives: the Golub–Welsch eigenvalue method (also $O(n^2)$, and robust), or $O(n)$ asymptotic expansions of the nodes and weights (Hale–Townsend, Bogaert). Up to a few hundred points, the recurrence is simple and accurate.

<ul class="keyline">
<li><b>When it shines</b>smooth integrands on a finite interval; polynomial integrands, where it is exact</li>
<li><b>When to split first</b>kinks, jumps or steep layers inside the interval: put a breakpoint there</li>
<li><b>Periodic integrands</b>over a whole period the plain [[trapezoid-rule|trapezoid rule]] does as well with evenly spaced samples</li>
<li><b>Other weights</b>for endpoint singularities or infinite ranges, Gauss rules for other weight functions (Jacobi, Laguerre, Hermite; DLMF §3.5(v)) build the singular factor into the rule</li>
</ul>
