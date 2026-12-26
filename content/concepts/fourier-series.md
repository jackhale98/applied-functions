---
id: fourier-series
title: Fourier series
glyph: square
type: concept
status: checked
summary: Writing a function on an interval as a sum of sines and cosines. The tool behind modes, spectra and the plane-wall temperature solution.
keywords: [harmonics, cosine series, sine series, spectrum, Gibbs phenomenon, Parseval, periodic signal]
relations:
  - { type: special-case-of, target: eigenfunction-expansion }
  - { type: uses, target: orthogonality }
  - { type: analogous-to, target: bessel-j, note: Fourier–Bessel series replace cosines with J₀ in a cylinder }
references:
  - { label: DLMF 1.8.1, url: "https://dlmf.nist.gov/1.8", kind: dlmf }
  - { label: DLMF 6.16.2, url: "https://dlmf.nist.gov/6.16", kind: dlmf }
verification: "Checked in src/numerics/series.test.ts: the Gibbs constant (2/π)Si(π) = 1.17898 by quadrature, and square-wave partial sums approaching it next to the jump; convergence to the midpoint at the jump; the coefficients of f = x computed by quadrature of DLMF 1.8.2; Parseval's identity for f = x; the 1/n decay with a jump and 1/n² with a corner; and the plane-wall cosine series overshooting to the same 1.18 at t = 0."
---
::widget{name="fourier-partial-sums"}

## Building a function from waves {#definition}

<p class="takeaway">Any reasonable function on an interval is a sum of sines and cosines. Smooth functions need few; jumps need many and still overshoot.</p>

:::eq dlmf=1.8.1
f(x) = \tfrac12 a_0 + \sum_{n=1}^{\infty}\big(a_n\cos nx + b_n \sin nx\big)
:::

:::eq dlmf=1.8.2
a_n = \frac{1}{\pi}\int_{-\pi}^{\pi} f(x)\cos nx\,dx, \qquad b_n = \frac{1}{\pi}\int_{-\pi}^{\pi} f(x)\sin nx\,dx
:::

## Convergence and the Gibbs overshoot {#gibbs}

<p class="takeaway">At a jump the series lands on the midpoint (<a href="dlmf:1.8.11">DLMF 1.8.11</a>). Next to it, partial sums overshoot by about 9 % of the jump, and more terms only make the overshoot narrower (<a href="https://dlmf.nist.gov/6.16" data-dlmf="6.16.2">DLMF §6.16</a>).</p>

The shape of that overshoot is a [[sine-cosine-integrals|sine integral]]. The same ripple in a spectrum is why an FFT needs a [[spectrum-windows|window]].

<details class="maths"><summary>More: half-range series, energy, decay of coefficients</summary>

- **Half-range series.** On $[0, L]$, boundary conditions choose cosines or sines. The [[plane-wall-conduction|plane wall]], insulated at the centre and held at the surface, needs $\cos\big((2n-1)\pi x/2L\big)$: quarter-wave cosines, the odd harmonics of a period-$4L$ extension.
- **Energy** (Parseval, [DLMF 1.8.5](dlmf:1.8.5)): $\frac{1}{\pi}\int_{-\pi}^{\pi} f^2\,dx = \tfrac12 a_0^2 + \sum_{n\ge1}(a_n^2 + b_n^2)$, so the mean square of $f$ is $\tfrac14 a_0^2 + \tfrac12\sum(a_n^2 + b_n^2)$: each harmonic carries half its squared amplitude.
- **Decay.** Coefficients fall like $1/n$ with a jump and $1/n^2$ with a corner. That is why the wall series is slow at $t = 0$ and fast once heat has smoothed the profile.

</details>

## Where it is used {#uses}

<ul class="keyline">
<li><b>[[plane-wall-conduction|Plane-wall cooling]]</b>cosine series in space</li>
<li><b>[[sampling-aliasing|Sampled signals]]</b>spectra and aliasing</li>
<li><b>[[cylinder-conduction|Cylinders]]</b>J₀ in place of cosines: a Fourier–Bessel series</li>
<li><b>[[eigenfunction-expansion|Eigenfunction expansions]]</b>the general idea</li>
</ul>
