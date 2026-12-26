---
id: legendre-polynomials
title: Legendre polynomials Pₙ
short: Legendre polynomials
glyph: legendre
type: function
status: checked
summary: "The polynomials that are orthogonal on [−1, 1]. In x = cos θ they describe anything with axial symmetry on a sphere: Earth's gravity field and why satellite orbits drift, the potential of a charge off-centre, and, through their zeros, the nodes of Gauss–Legendre quadrature."
keywords: [Legendre polynomials, Pn, zonal harmonics, spherical harmonics, multipole expansion, generating function, Rodrigues formula, Gauss–Legendre nodes, orthogonal polynomials, J2, geopotential, Laplace equation in spherical coordinates]
relations:
  - { type: related-identity, target: gauss-quadrature, note: "the zeros of Pₙ are the n-point Gauss–Legendre nodes" }
  - { type: related-identity, target: spherical-bessel, note: "the plane-wave expansion e^{iz cos α} = Σ(2n+1)iⁿ jₙ(z) Pₙ(cos α) (DLMF 10.60.7)" }
  - { type: related-identity, target: fourier-series, note: "a Legendre series is to [−1, 1] what a Fourier series is to a period" }
references:
  - { label: DLMF 18.9.1, url: "https://dlmf.nist.gov/18.9", kind: dlmf }
  - { label: DLMF 18.12.11, url: "https://dlmf.nist.gov/18.12", kind: dlmf }
  - { label: DLMF 14.30.1, url: "https://dlmf.nist.gov/14.30", kind: dlmf }
verification: "Pₙ agrees with 50-digit mpmath to an absolute error below 20n × 1.1 × 10⁻¹⁶ for n up to 1000 at points across [−1, 1], ±1 included; Pₙ′ within 2 × 10⁻¹⁵ n of its scale n(n+1)/2, with exact end values. Also tested: P₂ and P₃ in closed form, the generating function 18.12.11, orthogonality with 2/(2n+1), the Gauss nodes and weights (see Gaussian quadrature), and the odd-only Legendre series of a step (src/numerics/legendre.test.ts)."
---

::widget{name="legendre-explorer"}

## What they are {#definition}

<p class="takeaway">Pₙ is a polynomial of degree n with Pₙ(1) = 1, chosen so that any two different ones integrate to zero against each other on [−1, 1]. They start 1, x, (3x² − 1)/2, (5x³ − 3x)/2.</p>

Each $P_n$ has $n$ real zeros, all inside $(-1, 1)$, and stays between −1 and 1 there. They follow from a three-term recurrence ([DLMF 18.9.1](dlmf:18.9.1), with the coefficients of Table 18.9.1):

$$(n + 1)P_{n+1}(x) = (2n + 1)\,x\,P_n(x) - n\,P_{n-1}(x), \qquad P_0 = 1,\ P_1 = x,$$

or from Rodrigues' formula $P_n = \frac{1}{2^n n!}\frac{d^n}{dx^n}(x^2 - 1)^n$ ([DLMF 18.5.5](dlmf:18.5.5)). They are orthogonal with weight 1 ([DLMF §18.3](dlmf:18.3), Table 18.3.1):

$$\int_{-1}^{1} P_m(x)\,P_n(x)\,dx = \frac{2}{2n + 1}\,\delta_{mn},$$

and they solve Legendre's equation $(1 - x^2)y'' - 2xy' + n(n+1)y = 0$ ([DLMF §18.8](dlmf:18.8), Table 18.8.1).

## Where they come from {#uses-intro}

<p class="takeaway">Write Laplace's equation in spherical coordinates for anything symmetric about an axis and the angular part is Pₙ(cos θ). The distance between two points expands in them too, which is why gravity and electrostatics are full of them.</p>

The key identity is the generating function ([DLMF 18.12.11](dlmf:18.12.11)):

:::eq dlmf=18.12.11
\frac{1}{\sqrt{1 - 2xz + z^2}} = \sum_{n=0}^{\infty} P_n(x)\,z^n, \qquad |z| < 1
:::

With $x = \cos\gamma$ and $z = r'/r$, the left side is $r/|\mathbf r - \mathbf r'|$. So the potential of any mass or charge distribution, seen from outside it, is a sum of $P_n(\cos\gamma)\,(r'/r)^n$ terms: the multipole expansion. For a body symmetric about an axis only the $P_n(\cos\theta)$ of the polar angle survive. These are the zonal harmonics, which the widget paints on a sphere. Without that symmetry they generalise to the spherical harmonics $Y_{l,m} \propto e^{im\phi}P_l^m(\cos\theta)$ ([DLMF 14.30.1](dlmf:14.30.1)), and $\rho^l Y_{l,m}$ solves Laplace's equation ([DLMF §14.30](dlmf:14.30)).

<ul class="keyline">
<li><b>[[sun-synchronous-orbit|Satellite orbits]]</b>Earth's bulge is the P₂ term of its gravity field; it turns orbit planes by a few degrees a day, and choosing the inclination makes the turn match the Sun</li>
<li><b>[[gauss-quadrature|Gaussian quadrature]]</b>the n zeros of Pₙ are where an n-point rule must sample to integrate every polynomial of degree 2n − 1 exactly</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The three-term recurrence, upwards from P₀ and P₁, carrying the derivative along with it. On [−1, 1] it is stable: the absolute error grows no faster than about n rounding errors.</p>

<details class="maths"><summary>Implementation notes</summary>

- **$P_n$:** the recurrence 18.9.1, n steps. On $[-1, 1]$ every $|P_k| \le 1$, so rounding errors do not grow faster than linearly with $n$.
- **$P_n'$:** carried along with $P'_{k+1} = P'_{k-1} + (2k + 1)P_k$. This has no division, so it stays accurate right up to $x = \pm1$. The textbook form $(1 - x^2)P_n' = n(P_{n-1} - xP_n)$ ([DLMF 14.10.5](dlmf:14.10.5) with $\mu = 0$) divides two small numbers there.
- **Zeros:** Tricomi's estimate $x_k \approx (1 - \tfrac{1}{8n^2} + \tfrac{1}{8n^3})\cos\frac{\pi(4k - 1)}{4n + 2}$, then Newton's method; at most four steps were needed in the tests.
- **Legendre series:** the coefficients $c_n = \frac{2n + 1}{2}\int_{-1}^1 f P_n\,dx$ come from orthogonality, computed by Gauss–Legendre quadrature split at any jumps in $f$.

</details>

| Range | Method | Error vs mpmath |
|---|---|---|
| $-1 \le x \le 1$, $n \le 1000$ | recurrence 18.9.1 | absolute, under $20n \times 1.1 \times 10^{-16}$ |
| $P_n'$ | recurrence for $P'$ | under $2 \times 10^{-15}\,n$ of $n(n+1)/2$ |

Implemented for real $-1 \le x \le 1$ and integer $n \ge 0$. Source: `src/numerics/legendre.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[gauss-quadrature|Gaussian quadrature]]</b>the zeros and their weights, and why they beat equally spaced points</li>
<li><b>[[spherical-bessel|Spherical Bessel jₙ]]</b>the radial partner of Pₙ(cos θ) for waves in and around a sphere</li>
<li><b>[[fourier-series|Fourier series]]</b>the same idea of orthogonal expansion, with sines and cosines on a period</li>
<li><b>[[spheroidal-wave-functions|Spheroidal wave functions]]</b>what Pₙ turns into when the sphere is stretched, and the best windows for a spectrum</li>
</ul>
