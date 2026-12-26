---
id: lowpass-filters
title: "Low-pass filter design: Butterworth, Chebyshev and elliptic"
short: Low-pass filters
glyph: lowpass
type: application
status: checked
domains: [control, electrical]
group: Filtering and sampling
summary: "Pass the signal, stop the noise above it. A Butterworth filter is as flat as possible in the passband; a Chebyshev filter accepts a small, even ripple there in exchange for a much steeper cutoff, by building the Chebyshev polynomial Tₙ into its gain; an elliptic (Cauer) filter ripples in both bands and, for a given order, ripple and stopband attenuation, has the narrowest transition of all, using Jacobian elliptic functions. Choose the order from a spec and get the op-amp circuit's part values."
keywords: [low-pass filter, Butterworth filter, Chebyshev filter, elliptic filter, Cauer filter, Zolotarev, notch, transmission zero, anti-aliasing filter, ADC, sampling, Nyquist, filter order, passband ripple, stopband attenuation, roll-off, Bode plot, poles, Sallen-Key, op-amp filter, active filter, step response, overshoot, sensor noise, load cell, audio, digital filter design]
facets: { equation: [algebraic] }
relations:
  - { type: uses, target: chebyshev-polynomials, note: "the Chebyshev filter's gain is 1/√(1 + ε²Tₙ(ω/ω_p)²)" }
  - { type: uses, target: jacobian-elliptic, note: "the elliptic filter's poles and zeros are values of cd = cn/dn" }
references:
  - { label: DLMF 18.5.1, url: "https://dlmf.nist.gov/18.5", kind: dlmf }
  - { label: "Texas Instruments, Active Low-Pass Filter Design (SLOA049B, J. Karki): Butterworth and Chebyshev tables, unity-gain Sallen–Key", url: "https://www.ti.com/lit/an/sloa049b/sloa049b.pdf", kind: other }
  - { label: "S. J. Orfanidis, Lecture Notes on Elliptic Filter Design, Rutgers University (2006)", url: "https://www.ece.rutgers.edu/~orfanidi/ece521/", kind: other }
  - { label: DLMF 22.20.4, url: "https://dlmf.nist.gov/22.20", kind: dlmf }
  - { label: "Texas Instruments, Analog Engineer's Circuit: Single-supply, 2nd-order, Sallen-Key low-pass filter circuit (SBOA226): transfer function and the 10 kΩ, 2.2 nF, 1.1 nF example", url: "https://www.ti.com/lit/an/sboa226/sboa226.pdf", kind: other }
verification: "Pole positions are checked against the textbook stage Q values (exact values: Butterworth 4th order 0.5412 and 1.3066, Chebyshev 1 dB 4th order 0.7845 and 3.559; SLOA049B tabulates 1.3065 and 3.5600). The gain from the poles agrees with the closed form 1/(1 + ε²Tₙ²) to 10⁻¹². The step responses (RK4 on the stage cascade) agree with an independent partial-fraction evaluation (NumPy) to 10⁻⁵ in the overshoot. The Sallen–Key formulas reproduce TI's example (10230.9 Hz, Q 0.7071). The elliptic poles and zeros match scipy.signal.ellipap, an independent implementation, to 10⁻¹¹ for orders 2–6 and 8; the elliptic response is checked to be exactly −A_p at the passband edge, equal-ripple across it, and no higher than −A_s anywhere in the stopband (src/numerics/jacobi.test.ts). The orders, attenuations, overshoots and part values quoted below are tested in src/numerics/chebyshev.test.ts and jacobi.test.ts."
---

::widget{name="lowpass-filter"}

## The job {#problem}

<p class="takeaway">An ADC sampling at 10 kHz cannot tell a 9 kHz signal from a 1 kHz one: anything above half the sample rate folds back into the band below it, and some of it lands on the signal. A low-pass filter in front of it has to pass what you want and crush what would alias.</p>

A specification has four numbers: the passband edge $f_p$ up to which the gain may fall by no more than $r$ dB, and a stopband edge $f_s$ from which it must be at least $A$ dB down. The default example: a 1 kHz signal, sampled at 10 kHz, gets 40 dB of attenuation from 5 kHz (the Nyquist frequency). That keeps the whole band up to Nyquist clean. If only 0–1 kHz matters, the stopband could start at 9 kHz, the lowest frequency that folds onto it, and a lower order would do: 3 instead of 4 for Butterworth, and 2 instead of 3 for elliptic. (Chebyshev still needs 3: order 2 gives 38.3 dB.) The ratio $f_s/f_p$ sets the width of the transition band; the narrower it is, the higher the order and the more op-amp stages are needed.

Butterworth and Chebyshev filters both have the gain

$$|H(j\omega)|^2 = \frac{1}{1 + \varepsilon^2 F_n(\omega/\omega_p)^2}, \qquad \varepsilon^2 = 10^{r/10} - 1,$$

and the choice of the degree-n polynomial $F_n$ is the whole design.

## Butterworth: as flat as possible {#butterworth}

<p class="takeaway">With F = ωⁿ the gain is flat to as many derivatives as possible at zero frequency, and then falls at 20n dB per decade. No ripple, but a slow corner.</p>

$F_n = (\omega/\omega_p)^n$ puts the poles evenly on a circle. The −3 dB point is $\omega_p\,\varepsilon^{-1/n}$, so on this page the Butterworth curve, like the Chebyshev one, loses exactly $r$ dB at $f_p$. Its step response is reasonably tidy: 4.3 % overshoot at order 2, 10.8 % at order 4.

## Chebyshev: spend the ripple {#chebyshev}

<p class="takeaway">With F = Tₙ, the gain ripples between 0 and −r dB across the passband, and outside it Tₙ grows like 2ⁿ⁻¹ωⁿ, 2ⁿ⁻¹ times larger than Butterworth's ωⁿ. Far out both fall at 20n dB per decade, but the Chebyshev filter is 6(n − 1) dB further down, and its advantage near the edge is larger still.</p>

$F_n = T_n(\omega/\omega_p)$, the [[chebyshev-polynomials|Chebyshev polynomial]]. Inside the passband $T_n(\cos\theta) = \cos n\theta$ ([DLMF 18.5.1](dlmf:18.5.1)) keeps $|T_n| \le 1$, so the loss never exceeds $r$ dB. Of all polynomials of degree n bounded by 1 there, $T_n$ grows fastest outside, which is why no all-pole filter of the same order and ripple cuts off more steeply.

- **The gain:** at twice the passband edge, a fourth-order filter with 1 dB ripple gives −33.9 dB as a Chebyshev design against −18.3 dB as a Butterworth design.
- **The order:** for the anti-aliasing spec (1 dB, 40 dB at 5×) a third-order Chebyshev filter gives 47.8 dB at 5 kHz and meets it; a third-order Butterworth gives only 36.1 dB, and Butterworth needs order 4.
- **The poles:** they lie on an ellipse, squeezed towards the imaginary axis, so the stages have higher Q.
- **The step response:** it rings more, with 21.9 % overshoot at order 4 with 1 dB ripple.
- **Even orders:** the DC gain sits at the bottom of the ripple, −r dB. Unity-gain stages give 0 dB at DC instead, so the built circuit ripples between 0 and +r dB.

Where the waveform shape matters (a step from a sensor, a pulse), the ringing can matter more than the steepness. Then Butterworth, or a Bessel filter, is the better choice.

## Elliptic: ripple in both bands {#elliptic}

<p class="takeaway">Chebyshev puts all its zeros at infinite frequency. An elliptic (Cauer) filter brings some of them in: notches just past the stopband edge, each pulling the gain down to zero at one frequency. The stopband then ripples too, and in exchange no filter with the same order, passband ripple and stopband attenuation has a narrower transition band.</p>

The gain is $1/\sqrt{1 + \varepsilon^2 R_n(\omega)^2}$ with $\varepsilon = \sqrt{10^{r/10} - 1}$ and an elliptic rational function $R_n$, which ripples between ±1 in the passband and stays above $1/k_1$ in the stopband, so the attenuation there is at least $10\log_{10}(1 + \varepsilon^2/k_1^2)$ dB. Its poles and zeros are values of the [[jacobian-elliptic|Jacobian elliptic functions]], following Orfanidis's notes.

- **Selectivity:** set $k = f_p/f_s$. The quarter periods $K$ and $K'$ of $k$ fix how much stopband attenuation order $n$ can buy, through the degree equation $nK'/K = K_1'/K_1$, where $K_1$ and $K_1'$ are the quarter periods of $k_1$.
- **Zeros:** at $\pm j/(k\,\mathrm{cd}(u_iK, k))$, with $u_i = (2i-1)/n$.
- **Poles:** at $j\,\mathrm{cd}((u_i - jv_0)K, k)$, with a complex argument. Here $v_0 = F(\arctan(1/\varepsilon), k_1')/(nK_1)$, with $F$ the incomplete elliptic integral of the first kind and $k_1' = \sqrt{1 - k_1^2}$.

What it buys, for the same specs as above:

- **Audio (0.1 dB to 20 kHz, 60 dB by 40 kHz):** order 6 elliptic against order 8 Chebyshev and 13 Butterworth, and the elliptic design actually reaches 76.4 dB from 40 kHz on. Its three stages pair $Q$ with a notch frequency as (0.61, 145 kHz), (1.46, 54.6 kHz) and (5.46, 41.2 kHz).
- **Anti-aliasing at order 3:** 59.9 dB at 5 kHz, against 47.8 dB for Chebyshev.

The price is in the circuit. Each stage needs a zero pair on the $j\omega$ axis, so it must be a notch-capable biquad (twin-T, state-variable or Bainter-type), not a plain Sallen–Key low-pass, and some of those take two to four op-amps per stage. The notch frequencies must also be accurate: if a notch drifts, the stopband floor near it rises. The step response is about as lively as Chebyshev's at the order needed: 19.3 % overshoot for the order-6 audio design, against 19.8 % for the order-8 Chebyshev one.

## From poles to parts {#circuit}

<p class="takeaway">Factor the response into second-order sections, one op-amp each, plus a buffered RC for odd order. Each section is set by its natural frequency f₀ and its quality factor Q.</p>

Each pole pair $p, \bar p$ makes a stage $\omega_0^2/(s^2 + (\omega_0/Q)s + \omega_0^2)$ with $\omega_0 = |p|$ and $Q = |p|/(2|\mathrm{Re}\,p|)$. The unity-gain Sallen–Key circuit with two equal resistors $R$ has

$$\omega_0 = \frac{1}{R\sqrt{C_f C_g}}, \qquad Q = \frac12\sqrt{\frac{C_f}{C_g}} \quad\Rightarrow\quad C_f = \frac{2Q}{\omega_0 R}, \quad C_g = \frac{1}{2Q\,\omega_0 R},$$

following TI's design notes. Their worked example uses 10 kΩ, 10 kΩ, 2.2 nF and 1.1 nF for a nominal 10 kHz Butterworth stage; the formulas give 10.23 kHz and Q = 0.707. For the anti-aliasing filter (Chebyshev, third order, 1 dB) with R = 10 kΩ, the pair has $f_0 = 997$ Hz and $Q = 2.02$. That needs $C_f = 64.4$ nF and $C_g = 3.96$ nF, and the real pole is an RC at 494 Hz with 32.2 nF. The capacitor ratio $C_f/C_g = 4Q^2$ is what limits Q in practice. High-Q stages also need tight capacitor tolerances and an op-amp with gain-bandwidth well above $f_0 Q$.

## Assumptions {#assumptions}

- **Ideal parts:** ideal op-amps and exact component values.
- **Stage order:** every stage drives the next from an op-amp output (the first-order RC through a follower), so the stages do not load each other and their order does not change the response. It does change the internal signal swing; the usual practice is to put the low-Q stages first.
- **Gain only:** the specification is on gain only. Phase and group delay are not shown.

## Related {#related}

<ul class="keyline">
<li><b>[[chebyshev-polynomials|Chebyshev polynomials]]</b>the equal-ripple polynomial behind the steeper cutoff</li>
</ul>
