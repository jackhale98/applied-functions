---
id: cantilever-natural-frequencies
title: Natural frequencies of a cantilever beam
short: Cantilever frequencies
glyph: beam-mode
type: application
status: checked
domains: [dynamics]
group: Continuous systems
summary: "A beam clamped at one end: robot links, probes, sensor arms. Its bending modes satisfy cos βL cosh βL = −1, and a payload at the tip lowers them. With the numerical traps of the high modes handled."
keywords: [modal analysis, robot arm vibration, beam modes, resonance, natural frequency, tip mass, payload, Euler–Bernoulli, Rayleigh method, mode shape, structural dynamics]
facets: { equation: [beam], geometry: [beam] }
relations:
  - { type: uses, target: beam-equation }
  - { type: uses, target: hyperbolic-functions }
  - { type: uses, target: root-finding }
verification: Roots checked against 60-digit bisection of the raw equation (mpmath) to 1e-14, with and without a tip mass, and against an independent finite-element model (40 Hermite elements) to 1e-6. Mode shapes satisfy the boundary conditions, the beam equation and orthogonality (with the tip-mass term). Rayleigh's estimate, the payload effect and the worked tube example are tested in src/numerics/beam.test.ts.
---

::widget{name="cantilever"}

## The frequency equation {#equation}

<p class="takeaway">Clamped at one end and free at the other, a beam can vibrate only at frequencies whose eigenvalues λ = βL solve cos λ cosh λ = −1. The first three are 1.8751, 4.6941 and 7.8548, so the second mode is 6.27 times the first and the third 17.55 times.</p>

$$\omega_n = \lambda_n^2\sqrt{\frac{EI}{\rho A L^4}}, \qquad 1 + \cos\lambda\cosh\lambda = 0$$

in rad/s; the frequency in hertz is $f_n = \omega_n/2\pi$.

From the third mode on, $\lambda_n$ is within $10^{-3}$ of $(2n - 1)\pi/2$. The roots are found by [[root-finding]] in the form $\operatorname{sech}\lambda + \cos\lambda = 0$, one per bracket $((n-1)\pi, n\pi)$. The raw form's values near a high root are rounding noise, and it overflows past $\lambda \approx 710$.

<details class="maths"><summary>Show where it comes from</summary>

The [[beam-equation|Euler–Bernoulli beam equation]] $EI\,w'''' + \rho A\,\ddot w = 0$ with $w = \phi(x)\cos\omega t$ gives $\phi'''' = \beta^4\phi$, $\beta^4 = \rho A\omega^2/EI$. Its solutions are $\cos$, $\sin$, $\cosh$ and $\sinh$ of $\beta x$ ([[hyperbolic-functions]]). Zero deflection and slope at the clamp, and zero moment and shear at the free end, leave a nonzero solution only when $1 + \cos\lambda\cosh\lambda = 0$.

The mode shape is $\phi = \cosh y - \cos y - \sigma(\sinh y - \sin y)$, $y = \lambda x/L$, $\sigma = (\cosh\lambda + \cos\lambda)/(\sinh\lambda + \sin\lambda)$. For high modes, $\cosh y - \sigma\sinh y$ is the small difference of two huge numbers: from the 13th mode on this formula gives exactly 0 at the tip instead of ±2, and by modes 5 and 6 only about 10 of its 16 digits are still correct. The widget evaluates it as $\tfrac12[(1-\sigma)e^y + (1+\sigma)e^{-y}]$ with $1 - \sigma$ formed exactly from $e^{-\lambda}$-scaled pieces, which is accurate for any mode.

</details>

## A payload at the tip {#payload}

<p class="takeaway">A point mass M at the tip lowers every frequency. A payload equal to the beam's own mass lowers the first by 56 %. Rayleigh's one-line estimate, with 33/140 of the beam's mass added to the payload, is high by at most 1.5 % and better the heavier the payload.</p>

$$\frac{1}{\cosh\lambda} + \cos\lambda + \mu\lambda\,(\cos\lambda\tanh\lambda - \sin\lambda) = 0, \quad \mu = \frac{M}{\rho A L}; \qquad f_1 \approx \frac{1}{2\pi}\sqrt{\frac{3EI/L^3}{M + \tfrac{33}{140}\rho A L}}$$

A 1 m aluminium tube, 40 mm across with a 2 mm wall, weighs 0.64 kg and has its first mode at 38.1 Hz. With a 1 kg payload at the tip it drops to 14.0 Hz, and Rayleigh's estimate is within 0.03 %.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Slender beam</b>Euler–Bernoulli: shear deformation and rotary inertia ignored, so the length should be many times the depth; accuracy falls for high modes</li>
<li><b>Rigid clamp</b>a real joint or gearbox is compliant and lowers every frequency, often the most uncertain number in a robot arm</li>
<li><b>Point payload</b>its size and rotary inertia are ignored</li>
<li><b>No damping</b>with damping ratio ζ a mode rings at ω√(1 − ζ²): about 0.5 % lower at ζ = 0.1, less for lighter damping</li>
</ul>
