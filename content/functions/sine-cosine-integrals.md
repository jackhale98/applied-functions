---
id: sine-cosine-integrals
title: Sine and cosine integrals Si(x), Ci(x)
short: Si and Ci
glyph: sici
type: function
status: checked
summary: "Running totals of sin t / t and cos t / t. Si climbs to π/2 with a decaying ripple. That ripple is the overshoot of a sharp-edged filter, and the pair together give the resistance and reactance of a wire antenna."
keywords: [sine integral, cosine integral, Si(x), Ci(x), Cin, sinc integral, Dirichlet integral, Gibbs phenomenon, overshoot, auxiliary functions f and g, sinint, cosint, exponential integral imaginary argument]
relations:
  - { type: related-identity, target: exponential-integral, note: "E₁ of an imaginary argument: Ci(x) = −½[E₁(ix) + E₁(−ix)] (DLMF 6.5.6)" }
  - { type: related-identity, target: fourier-series, note: "the 9 % Gibbs overshoot is Si(π)/π − ½" }
  - { type: analogous-to, target: fresnel-integrals, note: "the same idea with cos t² and sin t²" }
references:
  - { label: DLMF 6.2.9, url: "https://dlmf.nist.gov/6.2", kind: dlmf }
  - { label: DLMF 6.12.3, url: "https://dlmf.nist.gov/6.12", kind: dlmf }
  - { label: DLMF 6.17, url: "https://dlmf.nist.gov/6.17", kind: dlmf }
verification: "Checked against 50-digit mpmath for x from 10⁻⁸ to beyond 10³: Si within 10⁻¹⁴ relative, Ci within 2 × 10⁻¹⁴ of its own amplitude 1/x. Also tested: the series and the auxiliary functions meet at x = 4 to 10⁻¹¹; Si against direct integration of sin t / t; and f″ + f = 1/x (src/numerics/sici.test.ts)."
---

::widget{name="sici-explorer"}

## Definitions {#definition}

<p class="takeaway">Si adds up sin t / t from 0. Ci adds up cos t / t from infinity inwards, because at 0 that integral would be infinite.</p>

:::eq dlmf=6.2.9
\operatorname{Si}(z) = \int_0^z \frac{\sin t}{t}\,dt
:::

:::eq dlmf=6.2.11
\operatorname{Ci}(z) = -\int_z^\infty \frac{\cos t}{t}\,dt
:::

- **Far out:** $\operatorname{Si}(x) \to \tfrac12\pi$ and $\operatorname{Ci}(x) \to 0$ ([DLMF 6.2.14](dlmf:6.2.14)). The remaining ripple has amplitude $1/x$.
- **Near zero:** $\operatorname{Si}(x) \approx x$, while $\operatorname{Ci}(x) \approx \gamma + \ln x$ falls to minus infinity ($\gamma = 0.5772$).
- **Peak:** Si is largest at $x = \pi$, where it is 1.8519, or 18 % above its final value.
- **Cin** is the cosine integral with the logarithm taken out:

:::eq dlmf=6.2.12
\operatorname{Cin}(z) = \int_0^z \frac{1-\cos t}{t}\,dt
:::

It is smooth at 0 and is often what a radiation formula contains. The two are related by $\operatorname{Ci}(x) = \gamma + \ln x - \operatorname{Cin}(x)$ ([DLMF 6.2.13](dlmf:6.2.13)).

## Two places you have met them {#uses}

<p class="takeaway">Whenever something is cut off sharply in frequency or in length, a sine integral appears.</p>

<ul class="keyline">
<li><b>[[dipole-antenna|The wire antenna]]</b>radiation resistance and reactance of a dipole of any length. The famous 73 Ω is 30 Ω × Cin(2π), and the 42.5 Ω of reactance is 30 Ω × Si(2π)</li>
<li><b>[[fourier-series|The Gibbs overshoot]]</b>cut the Fourier series of a step off after many terms, and it becomes ½ + Si(x)/π. The peak at x = π overshoots the step by 8.95 % of its height, however many terms you keep</li>
</ul>

The same overshoot is the step response of an ideal low-pass filter, a filter that passes everything below its cut-off and nothing above. That is one reason why real [[lowpass-filters|low-pass filters]] have gentle edges, and why [[kaiser-window-filter|windowed filter designs]] taper theirs.

## Computing them {#computing}

<p class="takeaway">For small x, a power series. For large x, separate the smooth part from the oscillation: two slowly varying functions f and g carry everything.</p>

Beyond the first few oscillations it pays to write ([DLMF 6.2.19](dlmf:6.2.19), [6.2.20](dlmf:6.2.20))

$$\operatorname{Si}(x) = \tfrac12\pi - f(x)\cos x - g(x)\sin x, \qquad \operatorname{Ci}(x) = f(x)\sin x - g(x)\cos x,$$

where $f$ and $g$ are positive and fall smoothly, as $1/x$ and $1/x^2$ ([DLMF 6.12.3](dlmf:6.12.3), [6.12.4](dlmf:6.12.4)).

<details class="maths"><summary>Implementation notes</summary>

- **x ≤ 4:** the power series of Si and Cin, at most about 20 terms.
- **x > 4:** $g + if$ is $e^{-ix}E_1(-ix)$ ([DLMF 6.5.7](dlmf:6.5.7)), found from the same continued fraction as the [[exponential-integral|exponential integral]] with an imaginary argument.

</details>

## Assumptions and range {#range}

- **Real x.** Ci is shown for $x > 0$. Si is odd.
- **Notation:** lower-case si(x) is $\operatorname{Si}(x) - \tfrac12\pi$. Older books write Ci for what is here Cin, or define Ci with the opposite sign, so test with one value: $\operatorname{Ci}(1) = 0.3374$, $\operatorname{Cin}(1) = 0.2398$.
- **sinc:** signal-processing libraries use $\sin(\pi t)/(\pi t)$, whose running integral is $\operatorname{Si}(\pi x)/\pi$.
