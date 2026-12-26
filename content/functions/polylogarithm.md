---
id: polylogarithm
title: Zeta function ζ(s) and polylogarithms Liₛ(z)
short: Zeta and polylogarithms
glyph: zeta
type: function
status: checked
summary: "Sums of inverse powers. ζ(s) = 1 + 1/2ˢ + 1/3ˢ + … gives the π⁴/90 in the Stefan–Boltzmann law. The polylogarithm Liₛ(z) weights the same sum with powers of z. It gives the share of thermal radiation inside a wavelength band, and the number of electrons in a semiconductor."
keywords: [Riemann zeta function, zeta(3), zeta(2), polylogarithm, dilogarithm, Li2, Spence function, Jonquière, Bose–Einstein integral, Fermi–Dirac integral, Dirichlet eta function, sum of inverse powers, Basel problem, Debye function]
relations:
  - { type: related-identity, target: exponential-integral, note: "both arise from integrating a power times a decaying exponential; here the exponential sits under 1/(eˣ − 1)" }
  - { type: related-identity, target: bernoulli-numbers, note: "ζ at even whole numbers is a Bernoulli number times a power of π (DLMF 25.6.2)" }
  - { type: related-identity, target: gamma-function, note: "Γ(s) turns the Bose and Fermi integrals into polylogarithms (DLMF 25.12.11)" }
references:
  - { label: DLMF 25.2.1, url: "https://dlmf.nist.gov/25.2", kind: dlmf }
  - { label: DLMF 25.12.10, url: "https://dlmf.nist.gov/25.12", kind: dlmf }
  - { label: DLMF 25.12.16, url: "https://dlmf.nist.gov/25.12", kind: dlmf }
verification: "ζ(s) against 50-digit mpmath for s from −7.5 to 30: within 10⁻¹⁴ relative. Liₛ(z) at 168 points, s from ½ to 4 and z from −10⁶ to 1: within 2 × 10⁻¹⁴ relative. Fermi–Dirac integrals of order −½ to 2 for x from −5 to 100: within 10⁻¹³. Also tested: closed forms at s = 2, 4, 0 and −1; Li₁ = −ln(1 − z); the doubling formula; and no jump where the method changes (src/numerics/polylog.test.ts)."
---

::widget{name="polylog-explorer"}

## What they are {#definition}

<p class="takeaway">Add up 1/n², or 1/n³, or 1/n to any power: that is ζ. Multiply the terms by zⁿ first and you have a polylogarithm. At z = 1, for s above 1, they are the same thing.</p>

:::eq dlmf=25.2.1
\zeta(s) = \sum_{n=1}^{\infty} \frac{1}{n^s}
:::

:::eq dlmf=25.12.10
\operatorname{Li}_s(z) = \sum_{n=1}^{\infty} \frac{z^n}{n^s}
:::

- **Low orders are ordinary functions:** $\operatorname{Li}_1(z) = -\ln(1 - z)$ and $\operatorname{Li}_0(z) = z/(1 - z)$. To go up one in $s$, divide by $z$ and integrate. $\operatorname{Li}_2$, the *dilogarithm*, is the first new one ([DLMF 25.12.2](dlmf:25.12.2)).
- **Even whole numbers give powers of π:** $\zeta(2) = \pi^2/6$, $\zeta(4) = \pi^4/90$ ([DLMF 25.6.1](dlmf:25.6.1)). In general they are [[bernoulli-numbers|Bernoulli numbers]] times powers of $2\pi$ ([DLMF 25.6.2](dlmf:25.6.2)). No such formula is known for $\zeta(3) = 1.2020569$.
- **Pole at s = 1:** the sum $1 + \tfrac12 + \tfrac13 + \cdots$ grows without limit.
- **Beyond the sum:** for $s < 1$ the series does not converge, but the function carries on. A reflection formula connects $s$ and $1 - s$ ([DLMF 25.4.2](dlmf:25.4.2)), giving $\zeta(0) = -\tfrac12$ and $\zeta(-1) = -\tfrac1{12}$. The figure shows both sides.

## Where physics finds them {#integrals}

<p class="takeaway">Heat, light and electrons are counted with 1/(eˣ − 1) or 1/(eˣ + 1). Expand either as a geometric series, integrate against a power of x, and a zeta function or polylogarithm falls out.</p>

The general formula is

:::eq dlmf=25.12.11
\operatorname{Li}_s(z) = \frac{z}{\Gamma(s)}\int_0^\infty \frac{x^{s-1}}{e^x - z}\,dx
:::

- **All of a black body's radiation (z = 1, s = 4):** $\int_0^\infty x^3/(e^x - 1)\,dx = \Gamma(4)\,\zeta(4) = \pi^4/15$, the number inside the Stefan–Boltzmann constant.
- **Part of it, up to a wavelength:** stop the integral early and four polylogarithms appear. See [[thermal-radiation-bands|thermal radiation in a band]].
- **Electrons in a semiconductor (z negative):** the number of electrons in the conduction band is proportional to the Fermi–Dirac integral

:::eq dlmf=25.12.16
F_s(x) = -\operatorname{Li}_{s+1}(-e^x)
:::

with $s = \tfrac12$ and $x$ the height of the Fermi level above the band edge in units of $kT$. (The second half of 25.12.16 is the Bose–Einstein integral $G_s$.) For $x$ below about −3 it is just $e^x$, the Boltzmann approximation used in the [[diode-resistor|diode equation]]. At $x = 0$ it is 0.765 rather than 1, so a heavily doped layer holds fewer electrons than the simple formula says. Far above, it grows as $\tfrac{4}{3\sqrt\pi}x^{3/2}$, as in a metal.

## Computing them {#computing}

<p class="takeaway">The defining sum is useless near z = 1: ζ(2) summed directly needs ten million terms for seven digits. Every practical method avoids it there.</p>

<details class="maths"><summary>Implementation notes</summary>

- **ζ(s):** ten terms of the sum, then the Euler–Maclaurin correction for the rest ([DLMF 25.2.9](dlmf:25.2.9)), which is where the [[bernoulli-numbers|Bernoulli numbers]] come in. For negative $s$, the reflection formula.
- **Liₛ(z), |z| ≤ ½:** the defining sum, at most about 50 terms.
- **½ < z ≤ 1:** a series in powers of $\ln z$ with $\zeta(s - n)$ as coefficients ([DLMF 25.12.12](dlmf:25.12.12)). For whole $s$ one term is replaced by its limit, which contains $\ln(-\ln z)$.
- **−5 < z < −½:** the matching series in powers of $\ln(-z)$, with the alternating sums $\eta(s-n)$ as coefficients.
- **Larger negative z:** for whole $s$, an inversion formula like [DLMF 25.12.4](dlmf:25.12.4) maps $z$ to $1/z$. For half-odd $s$, the Fermi–Dirac integral is computed directly with the [[trapezoid-rule|trapezoid rule]] after substituting $t = y^2$, which converges exponentially.

</details>

## Assumptions and range {#range}

- **Real arguments, z ≤ 1.** Above 1 the polylogarithm is complex.
- **Order s a multiple of ½ from ½ to 8** in the figure: whole orders for photons, half-odd orders for electrons.
- **Notation:** semiconductor books define $F_j$ with or without the factor $1/\Gamma(j+1)$. With it, as in the DLMF and here, $F_j(x) \to e^x$ for negative $x$. Without it, $F_{1/2}$ is smaller by $\Gamma(\tfrac32) = 0.8862$.
