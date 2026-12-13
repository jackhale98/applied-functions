---
id: fourier-series
title: Fourier series
type: concept
status: draft
summary: Writing a function on an interval as a sum of sines and cosines. The tool behind modes, spectra and the plane-wall temperature solution.
keywords: [harmonics, cosine series, sine series, spectrum, Gibbs phenomenon, Parseval, periodic signal]
relations:
  - { type: special-case-of, target: eigenfunction-expansion }
  - { type: uses, target: orthogonality }
  - { type: analogous-to, target: bessel-j, note: Fourier–Bessel series replace cosines with J₀ in a cylinder }
references:
  - { label: DLMF 1.8.1, url: "https://dlmf.nist.gov/1.8", kind: dlmf }
  - { label: DLMF 6.16.2, url: "https://dlmf.nist.gov/6.16", kind: dlmf }
verification: The Gibbs overshoot value is checked numerically in src/numerics/series.test.ts. Other statements are cited to DLMF §1.8 but not yet machine-checked.
---

## Intuition {#intuition}

Any reasonable function on an interval can be built from waves: a constant, the slowest cosine and sine that fit, then ones with two, three, four times the frequency. The coefficient of each wave says how much of that frequency the function contains. Smooth functions need few waves; sharp corners and jumps need many.

## Definition {#definition}

On $-\pi \le x \le \pi$,

:::eq dlmf=1.8.1
f(x) = \tfrac12 a_0 + \sum_{n=1}^{\infty}\big(a_n\cos nx + b_n \sin nx\big)
:::

:::eq dlmf=1.8.2
a_n = \frac{1}{\pi}\int_{-\pi}^{\pi} f(x)\cos nx\,dx, \qquad b_n = \frac{1}{\pi}\int_{-\pi}^{\pi} f(x)\sin nx\,dx
:::

The coefficients come out of single integrals because sines and cosines of different frequencies are [[orthogonality|orthogonal]] on the interval.

**Half-range series.** A function on $[0, L]$ can be extended as even (giving a cosine series) or odd (a sine series). Boundary conditions choose the extension: the [[plane-wall-conduction|plane wall]] needs zero slope at the centre and zero value at the surface, which selects the odd harmonics $\cos((2n+1)\pi x/2L)$.

## Convergence {#convergence}

Where $f$ is smooth the series converges to $f$. At a jump it converges to the midpoint, $\tfrac12 f(x^-) + \tfrac12 f(x^+)$ ([DLMF 1.8.11](dlmf:1.8.11)). Convergence near a jump is not uniform, which shows up as the Gibbs phenomenon below.

**Energy.** Parseval's formula ([DLMF 1.8.5](dlmf:1.8.5)) says the mean square of $f$ equals the sum of the squared coefficients. In signal terms, the power of a periodic signal is split exactly among its harmonics.

**Smoothness and decay.** Coefficients of a function with a jump fall off like $1/n$; with a corner but no jump, like $1/n^2$; smoother functions faster still. This is why the plane-wall series converges slowly at $t = 0$ and very fast once heat has smoothed the profile.

## The Gibbs phenomenon {#gibbs}

Partial sums of a square wave overshoot next to each jump. Adding terms narrows the overshoot but does not lower it: its height tends to about 8.9 % of the jump (18 % of the half-jump), as described in [DLMF §6.16](dlmf:6.16.2).

::widget{name="fourier-partial-sums"}

In the plane-wall solution at $t = 0$, the extended initial temperature jumps from $+1$ to $-1$ at the surface. Partial sums therefore peak near $\theta \approx 1.18$ just inside the surface, whatever the number of terms; any $t > 0$ removes the problem.

## Where it is used {#uses}

- Transient conduction in a [[plane-wall-conduction|plane wall]].
- Vibration modes of strings and beams; [[sampling-aliasing|sampled sensor signals]] and spectra.
- Generalisations to other geometries replace the sines and cosines with other orthogonal functions, such as $J_0$ in [[cylinder-conduction|the cylinder]]. These are [[eigenfunction-expansion|eigenfunction expansions]].
