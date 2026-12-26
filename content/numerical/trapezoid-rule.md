---
id: trapezoid-rule
title: "Trapezoid rule: when it is poor, when it is perfect, and how to fix it"
short: Trapezoid rule
type: numerical
glyph: trapezoid
status: checked
summary: "Join the samples with straight lines and add up the areas. Normally the error falls only with the square of the step. But over a whole period of a repeating signal the rule is exact to rounding from surprisingly few samples. The Euler–Maclaurin formula explains both."
keywords: [trapezoidal rule, trapezium rule, numerical integration, Euler–Maclaurin formula, end correction, Romberg integration, Richardson extrapolation, RMS measurement, true RMS, synchronous sampling, whole number of cycles, integer periods, spectral accuracy, averaging a periodic signal]
relations:
  - { type: uses, target: bernoulli-numbers, note: "the error is Σ B₂ₛ/(2s)! times end slopes and powers of the step (DLMF 2.10.1)" }
  - { type: analogous-to, target: gauss-quadrature, note: "Gauss's rule is the choice when you can pick the sample points and the ends do not match" }
  - { type: numerical-approximation-of, target: fourier-series, note: "the mean of a sampled period is exact for every harmonic below the sample count" }
references:
  - { label: DLMF 2.10.1, url: "https://dlmf.nist.gov/2.10", kind: dlmf }
  - { label: DLMF 3.5.2, url: "https://dlmf.nist.gov/3.5", kind: dlmf }
  - { label: "Trefethen & Weideman, The exponentially convergent trapezoidal rule, SIAM Review 56, 385 (2014)", url: "https://people.maths.ox.ac.uk/trefethen/sirev56-3_385.pdf", kind: other }
verification: "Checked in src/numerics/bernoulli.test.ts: each end correction of ∫₀¹eˣ removes the digits it should; Romberg's table reaches 10⁻¹³ with 32 steps; 16 points give the mean of e^(cos θ) to rounding (it is I₀(1)); the RMS of the harmonic current from 15 samples per period; and every number quoted below."
---

::widget{name="trapezoid"}

## The rule and its error {#error}

<p class="takeaway">Halve the step and the error falls to a quarter. The first part of that error depends only on the slopes at the two ends, not on what happens in between.</p>

With $N$ steps of width $h$, the rule adds all the samples, with half weight for the first and the last ([DLMF 3.5.2](dlmf:3.5.2)). The Euler–Maclaurin formula ([DLMF 2.10.1](dlmf:2.10.1), here for steps of size $h$) says exactly how it differs from the integral:

$$T_h - \int_a^b f\,dx = \frac{h^2}{12}\big[f'(b) - f'(a)\big] - \frac{h^4}{720}\big[f'''(b) - f'''(a)\big] + \cdots$$

The 1/12 and −1/720 are [[bernoulli-numbers|Bernoulli numbers]] divided by factorials, $B_2/2!$ and $B_4/4!$. Three things follow.

## If you know the end slopes, subtract the error {#correction}

<p class="takeaway">One line of extra code can be worth hundreds of samples.</p>

For $\int_0^1 e^x dx$ with 8 steps the relative error is $1.3\times10^{-3}$. Subtracting the first term leaves $3\times10^{-7}$, the second $1\times10^{-10}$, and the third $5\times10^{-14}$.

If you do not know the slopes, let the rule find them. Halving the step divides the $h^2$ part by 4, so $(4T_{h/2} - T_h)/3$ is free of it. That is Simpson's rule. Repeating the idea on the next terms is **Romberg's method**. It gets to a relative error of $2\times10^{-10}$ with the same 8 steps, and needs nothing but samples.

## Whole periods: nothing to correct {#periods}

<p class="takeaway">Over exactly one period the slopes at both ends are the same, and so are all higher derivatives. Every correction is zero. The plain rule is then as good as any method there is.</p>

This is what a power meter relies on. Take a current with harmonics 3, 5 and 7, drawn in tall pulses by a rectifier with a smoothing capacitor. Its RMS value is 0.8544 of the fundamental's peak value. The error of the measured value depends on where in the wave the window happens to start:

| Steps | Window | Error of the RMS value |
|---|---|---|
| 16 | exactly 1 period | none (rounding) |
| 15 | exactly 1 period | none (rounding) |
| 8 | exactly 1 period | −21 % to +18 % |
| 16 | 1.1 periods | −5 % to +11 % |
| 256 | 1.1 periods | −5 % to +13 % |

- **How many samples?** The square of the current contains harmonics up to twice the 7th. More than 14 samples per period are always enough. With fewer, a harmonic can fall on top of the average ([[sampling-aliasing|aliasing]]). It does with 8, 10, 12 and 14 samples. With 9, 11 and 13 it does not, because this square has only even harmonics.
- **Over one period the first and last samples are the same reading**, so 16 steps need only 16 samples, all with equal weight.
- **More samples do not help a window of the wrong length.** The integral over 1.1 periods is found more and more accurately, but it is the wrong integral. Lock the sampling to the signal, or average over many periods, or use a [[spectrum-windows|window]].

The same applies to a bell curve integrated far enough on both sides: everything is zero at the ends. For $\int e^{-x^2}dx$ from −5 to 5, 12 steps give a relative error of $1\times10^{-6}$ and 16 steps $2\times10^{-11}$.

## When the corrections fail {#fails}

<p class="takeaway">The formula needs a slope at each end. Where the curve starts vertically or has a corner, there is none.</p>

- **√x from 0:** the slope at 0 is infinite. The error falls as $h^{1.5}$ instead of $h^2$, and Romberg's method gains little. Substitute $x = u^2$, which makes the integrand smooth.
- **A corner or jump inside the range:** split the integral there.
- **Too many corrections:** for $e^x$ the series converges, but for many functions it does not, because the high derivatives grow faster than the powers of $h$ shrink. Stop when the terms stop falling.
- **Noisy samples:** noise averages down with the number of samples. High-order corrections built from differences amplify it.

## Which rule to use {#choice}

- **Samples you are given, evenly spaced:** the trapezoid rule, or Simpson or Romberg if the data are smooth.
- **A periodic function, or one that dies away at both ends:** the trapezoid rule, always.
- **A smooth function you can evaluate anywhere:** [[gauss-quadrature|Gauss's rule]]. It chooses its points and needs far fewer.

## Related {#related}

<ul class="keyline">
<li><b>[[bernoulli-numbers|Bernoulli numbers]]</b>where 1/12 and 1/720 come from</li>
<li><b>[[gauss-quadrature|Gauss–Legendre quadrature]]</b>compares the trapezium, Simpson and Gauss rules on the same integrals</li>
<li><b>[[modified-bessel|Modified Bessel functions]]</b>I₀(x) is an average over a period, so for moderate x sixteen samples compute it</li>
</ul>
