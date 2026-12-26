---
id: kaiser-window-filter
title: FIR low-pass filter with a Kaiser window
short: Kaiser-window FIR filter
glyph: sinc
type: application
status: checked
domains: [control, electrical]
group: Filtering and sampling
summary: "Design a linear-phase digital low-pass filter from four numbers: sample rate, pass-band edge, stop-band edge and attenuation. The window that tapers the taps is I₀ of a square root, and Kaiser's empirical formulas pick its shape and length, usually to within about a decibel."
keywords: [FIR filter, Kaiser window, window method, low-pass filter, digital filter, decimation, anti-aliasing, sample-rate conversion, audio, linear phase, stop-band attenuation, transition band, kaiserord]
facets: { equation: [algebraic], geometry: [lumped] }
relations:
  - { type: uses, target: modified-bessel }
  - { type: uses, target: fourier-series, note: "truncating the ideal filter's Fourier series" }
references:
  - { label: DLMF 10.25.2, url: "https://dlmf.nist.gov/10.25", kind: dlmf }
verification: The window matches I₀(β√(1 − r²))/I₀(β) to 1e-13 and the filter is exactly symmetric; the frequency response is checked against a direct complex sum, and the measured attenuation against a 200 000-point scan to 0.01 dB. How often Kaiser's formulas meet the specification, the 2 dB margin and the worked examples are tested over a 120-design grid in src/numerics/kaiser.test.ts. The β formula is Kaiser's, as in MATLAB's kaiserord and J. O. Smith's notes; the order uses (A − 8), as in Oppenheim and Schafer and Smith, where Kaiser and MATLAB use (A − 7.95), at most one tap different. The measurement routine is checked against a 200 000-point scan on a sample design.
---

::widget{name="kaiser-filter"}

## The window method {#window}

<p class="takeaway">The ideal low-pass filter has an infinitely long impulse response, sin(ω<sub>c</sub>n)/(πn). Cut it to M + 1 taps and taper the ends with a window: the taper trades a wider transition band for a much lower stop band.</p>

Centred on $\alpha = M/2$, the taps are

$$h[n] = \frac{\sin\big(\omega_c(n - \alpha)\big)}{\pi(n - \alpha)}\;w[n], \qquad w[n] = \frac{I_0\!\left(\beta\sqrt{1 - \left(\tfrac{n-\alpha}{\alpha}\right)^2}\right)}{I_0(\beta)}, \qquad 0 \le n \le M,$$

with $\omega_c$ halfway between the pass-band and stop-band edges. $I_0$ is the [[modified-bessel|modified Bessel function]] ([DLMF 10.25.2](dlmf:10.25.2)). $\beta = 0$ gives the plain rectangular cut; larger $\beta$ tapers more strongly. The taps are symmetric, so the filter has linear phase: every frequency is delayed by the same $M/2$ samples.

Without the taper, the truncated series behaves like a [[fourier-series|Fourier series]] at a jump: the Gibbs ripple near the band edge stays at about 9 % however many taps you use. The window is what removes it.

## Kaiser's formulas {#formulas}

<p class="takeaway">Two empirical formulas turn the specification into β and the length. With δ = 10<sup>−A/20</sup>, the window method gives about the same ripple δ in the pass band as in the stop band.</p>

$$\beta = \begin{cases} 0.1102\,(A - 8.7) & A > 50 \\ 0.5842\,(A - 21)^{0.4} + 0.07886\,(A - 21) & 21 \le A \le 50 \\ 0 & A < 21 \end{cases} \qquad M = \frac{A - 8}{2.285\,\Delta\omega}$$

$A$ is the stop-band attenuation in dB, and $\Delta\omega$ is the transition width in radians per sample, $2\pi(f_{stop} - f_{pass})/f_s$. $M$ is rounded up, and the filter has $M + 1$ taps.

## How well they work {#accuracy}

<p class="takeaway">They are fits, not guarantees. In a grid of 120 test designs they fell short of the requested attenuation in 76, by up to 1.5 dB, and designing for 2 dB more met the target in all of them. Outside that grid misses can be larger (3.5 dB for 140 dB with a transition from 200 to 210 Hz at 2 kHz), so the measured attenuation, not the margin, is what tells you the spec is met.</p>

The widget measures every design it makes. Across $A$ from 25 to 120 dB and transition widths from 0.02π to 0.2π, the achieved attenuation ranged from 1.5 dB below to 3.6 dB above the target. The pass-band ripple came out between 0.6 and 1.7 times the stop-band peak. Asking for $A + 2$ dB met $A$ in all 120 designs, with the pass-band ripple within 8 % of δ, for about 6 extra taps. The grid is not exhaustive: with a wide transition and a short filter, for example $A = 51$ dB, a transition of 0.2π and a pass-band edge at 0.4π (31 taps), the formulas give 48.9 dB, 2.1 dB short, and the same design asked for at $A = 49$ dB misses even with the 2 dB margin. Very short filters, under about ten taps, can miss by several decibels.

Two examples:

- **Audio sample-rate conversion**, 96 kHz down to 48 kHz: pass up to 20 kHz, stop from 24 kHz, 100 dB. This needs β = 10.06 and 155 taps, and achieves 100.2 dB.
- **A vibration sensor** sampled at 2 kHz: pass up to 200 Hz, stop from 300 Hz, 60 dB. This needs 74 taps and achieves 59.8 dB, just short, which the margin option fixes.

## Numerical notes {#computing}

<p class="takeaway">Large β is no problem: the window is computed from e<sup>−x</sup>I₀(x), so I₀(β) never has to be formed. The response is measured on a dense grid and each peak refined by golden-section search.</p>

<details class="maths"><summary>Details</summary>

- **Window.** $w[n] = \hat I_0(\beta s)\,e^{\beta(s - 1)}/\hat I_0(\beta)$, with $\hat I_0 = e^{-x}I_0$ and $s = \sqrt{1 - ((n-\alpha)/\alpha)^2}$.
- **Response.** For a symmetric filter $H(e^{i\omega}) = e^{-i\omega\alpha}A(\omega)$ with real $A(\omega) = \sum h[n]\cos\big(\omega(n - \alpha)\big)$.
- **Measurement.** Pass-band ripple is $\max|A - 1|$ on $[0, \omega_p]$, the stop-band peak $\max|A|$ on $[\omega_s, \pi]$. The scan uses at least 16 points per tap, and the largest few samples are refined by golden-section search. This agrees with a 200 000-point scan to 0.01 dB.

</details>

## Assumptions {#limits}

<ul class="keyline">
<li><b>Low-pass, linear phase</b>high-pass and band-pass follow by spectral shifting; minimum-phase designs trade linear phase for less delay</li>
<li><b>Equal ripple in both bands</b>if the pass band can be looser than the stop band, an equiripple (Parks–McClellan) design needs fewer taps</li>
<li><b>Exact arithmetic for the taps</b>fixed-point coefficients add their own noise floor, roughly 6 dB per bit, which can limit the stop band</li>
<li><b>Delay</b>a linear-phase filter delays everything by M/2 samples, which matters inside a control loop</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[spectrum-windows|Windows for spectra]]</b>the same window used to analyse a signal instead of filtering it, beside the Hann, flat-top and others</li>
<li><b>[[spheroidal-wave-functions|Spheroidal wave functions]]</b>the exact answer that Kaiser’s I₀ formula approximates</li>
</ul>
