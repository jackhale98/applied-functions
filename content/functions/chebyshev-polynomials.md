---
id: chebyshev-polynomials
title: Chebyshev polynomials Tₙ and Uₙ
short: Chebyshev polynomials
glyph: chebyshev
type: function
status: checked
summary: "Tₙ(cos θ) = cos nθ: polynomials that ripple evenly between −1 and 1 on [−1, 1] and shoot up steeply outside it. The ripple makes them the best way to spread an approximation error; the steep rise makes Chebyshev filters cut off sharply."
keywords: [Chebyshev polynomials, Tn, Un, cos n theta, equal ripple, equioscillation, minimax, Chebyshev nodes, Chebyshev points, Runge phenomenon, polynomial interpolation, Clenshaw, Chebyshev filter, function approximation]
relations:
  - { type: related-identity, target: fourier-series, note: "Tₙ(cos θ) = cos nθ: a Chebyshev series in x is a Fourier cosine series in θ" }
  - { type: related-identity, target: legendre-polynomials, note: "both orthogonal on [−1, 1]; Chebyshev with the weight (1 − x²)^{−1/2}" }
references:
  - { label: DLMF 18.5.1, url: "https://dlmf.nist.gov/18.5", kind: dlmf }
  - { label: DLMF 18.9.1, url: "https://dlmf.nist.gov/18.9", kind: dlmf }
  - { label: DLMF 3.11.15, url: "https://dlmf.nist.gov/3.11", kind: dlmf }
verification: "Tₙ and Uₙ agree with 50-digit closed forms within 4n² × 1.1 × 10⁻¹⁶ (absolute; Uₙ relative to its size n + 1) on [−1, 1] for n up to 1000, and Tₙ within 4n × 10⁻¹⁵ relative outside it. Also tested: Tₙ(cos θ) = cos nθ, the zeros and extrema, the minimax property, Clenshaw's sum against the direct sum, exact reproduction of polynomials by interpolation, and the Runge comparison quoted below (src/numerics/chebyshev.test.ts)."
---

::widget{name="chebyshev-explorer"}

## What they are {#definition}

<p class="takeaway">Put x = cos θ. Then Tₙ(x) is just cos nθ, written as a polynomial in x: T₂ = 2x² − 1, T₃ = 4x³ − 3x. Across [−1, 1] it touches ±1 exactly n + 1 times, alternating in sign.</p>

:::eq dlmf=18.5.1
T_n(x) = \cos n\theta, \qquad x = \cos\theta
:::

The second kind is $U_n(\cos\theta) = \sin((n+1)\theta)/\sin\theta$ ([DLMF 18.5.2](dlmf:18.5.2)). Both follow the recurrence $p_{n+1} = 2x\,p_n - p_{n-1}$ ([DLMF 18.9.1](dlmf:18.9.1), Table 18.9.1), from $T_0 = 1$, $T_1 = x$ and $U_0 = 1$, $U_1 = 2x$. The zeros of $T_n$ are $\cos\frac{(2k-1)\pi}{2n}$, and its extrema, where it reaches ±1, are at $\cos\frac{k\pi}{n}$. Both sets crowd towards the ends of the interval.

Outside $[-1, 1]$ the cosine becomes a hyperbolic cosine, $T_n(x) = \cosh(n\,\mathrm{arccosh}\,x)$ for $x > 1$, and grows like $(2x)^n/2$. $T_5(1.5) = 61.5$, and $T_5(3) = 3363$.

## Two properties that matter {#properties}

<p class="takeaway">Of all polynomials of degree n with leading coefficient 1, Tₙ/2ⁿ⁻¹ stays closest to zero on [−1, 1]: its biggest swing is 2¹⁻ⁿ. And of all polynomials of degree n bounded by 1 on [−1, 1], Tₙ grows fastest outside it.</p>

- **Minimax:** $2^{1-n}T_n$ is the monic polynomial with the smallest maximum on $[-1, 1]$, namely $2^{1-n}$. Its equal ripple, reaching the maximum $n + 1$ times with alternating sign, is what marks a best approximation ([DLMF §3.11(i)](dlmf:3.11)). This is why library routines approximate functions with polynomials designed in a Chebyshev basis.
- **Interpolation without the Runge disaster:** interpolate through $n + 1$ points crowded like the Chebyshev points and the error goes to zero for any smooth function. Equally spaced points can diverge instead. For Runge's $1/(1 + 25x^2)$, 21 equally spaced points give a worst error of about 60, while 21 Chebyshev points give 0.018 and 81 give about $1 \times 10^{-7}$ (widget, lower plot). The Chebyshev error shrinks like $\rho^{-n}$ with $\rho = 0.2 + \sqrt{1.04} \approx 1.22$, set by how close the function's poles at $\pm i/5$ come to the interval.
- **Fast and stable to sum:** a Chebyshev series $\sum' c_j T_j$ is summed by Clenshaw's backward recurrence ([DLMF 3.11.15](dlmf:3.11.15)), without forming any $T_j$.

## Where they come from {#uses-intro}

<ul class="keyline">
<li><b>[[lowpass-filters|Low-pass filters]]</b>the Chebyshev filter puts ε²Tₙ(ω)² in its denominator: equal ripple in the passband, then a much steeper cutoff than Butterworth for the same order</li>
<li><b>Function approximation</b>coefficients from the discrete orthogonality at cos(kπ/n) (DLMF 3.11.9), truncated where they become negligible; the basis of many embedded maths libraries and of spectral methods</li>
</ul>

## How it is computed here {#computing}

<p class="takeaway">The three-term recurrence on [−1, 1]; the closed form cosh(n arccosh |x|) outside, where it cannot cancel.</p>

<details class="maths"><summary>Implementation notes</summary>

- **$|x| \le 1$:** the recurrence 18.9.1. Errors grow at most like $n^2$ units of rounding, the worst case near $x = \pm1$.
- **$|x| > 1$:** $\mathrm{sign}(x)^n\cosh(n\,\mathrm{arccosh}|x|)$, whose relative error stays under $4n \times 10^{-15}$ until the value overflows (beyond about $10^{308}$).
- **Interpolation:** the values at the $n + 1$ points $\cos(k\pi/n)$ give the coefficients through the discrete orthogonality of [DLMF 3.11.9](dlmf:3.11.9) (first and last terms halved). The series is then summed by Clenshaw's algorithm. The equally spaced comparison uses the barycentric formula, so its blow-up is the method's, not rounding.

</details>

| Range | Method | Error vs 50-digit closed form |
|---|---|---|
| $\lvert x\rvert \le 1$, $n \le 1000$ | recurrence 18.9.1 | absolute, under $4n^2 \times 1.1 \times 10^{-16}$ |
| $\lvert x\rvert > 1$ | $\cosh(n\,\mathrm{arccosh}\lvert x\rvert)$ | relative, under $4n \times 10^{-15}$ |

Source: `src/numerics/chebyshev.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[legendre-polynomials|Legendre polynomials]]</b>the other classical family on [−1, 1], with weight 1 and behind Gauss quadrature</li>
<li><b>[[fourier-series|Fourier series]]</b>a Chebyshev series is a cosine series in θ = arccos x</li>
</ul>
