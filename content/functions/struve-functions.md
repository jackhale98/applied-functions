---
id: struve-functions
title: Struve functions H_ν(x) and L_ν(x)
short: Struve functions
glyph: struve
type: function
status: checked
summary: "The particular solution of Bessel's equation driven by a power of x. H₁ is the reactive half of a loudspeaker's or sonar transducer's radiation impedance. Its power series cancels catastrophically past x ≈ 10, so large arguments go through H = Y + K, with K a smooth, positive integral."
keywords: [Struve function, modified Struve function, H_nu, L_nu, StruveH, StruveL, inhomogeneous Bessel equation, Struve's equation, K_nu, M_nu, radiation impedance, piston, loudspeaker, acoustic reactance, Bessel Y, cancellation]
relations:
  - { type: related-identity, target: bessel-y, note: "H_ν = Y_ν + K_ν (DLMF 11.2.5); for large x, H_ν − Y_ν is a slowly varying power of x" }
  - { type: related-identity, target: bessel-j, note: "H_ν solves Bessel's equation with a power-of-x forcing; J_ν and Y_ν are the homogeneous solutions" }
  - { type: related-identity, target: modified-bessel, note: "L_ν is to H_ν what I_ν is to J_ν (DLMF 11.2.2)" }
references:
  - { label: DLMF 11.2.1, url: "https://dlmf.nist.gov/11.2", kind: dlmf }
  - { label: DLMF 11.4.23, url: "https://dlmf.nist.gov/11.4", kind: dlmf }
  - { label: DLMF 11.5.2, url: "https://dlmf.nist.gov/11.5", kind: dlmf }
  - { label: DLMF 11.6.1, url: "https://dlmf.nist.gov/11.6", kind: dlmf }
  - { label: "DLMF §11.13, Methods of computation (11.5.2–11.5.5 for real arguments)", url: "https://dlmf.nist.gov/11.13", kind: other }
  - { label: "Aarts & Janssen, Approximation of the Struve function H₁ occurring in impedance calculations, J. Acoust. Soc. Am. 113, 2635 (2003)", url: "https://nuhagphp.univie.ac.at/janssen/data/p124.pdf", kind: other }
verification: "H_ν checked against 40-digit mpmath at 180 points (ν from 0 to 10, x from 0.001 to 500): within 10⁻¹³ of max(|H_ν|, |Y_ν|) up to x = 100 and 5 × 10⁻¹³ beyond, where the error is that of Y_ν itself. An independent dense check (7000 random points and fine scans) found up to 9 × 10⁻¹³ between the test points near zeros of Y_ν, so the stated accuracy is 10⁻¹²; relative error under 5 × 10⁻¹³ for every ν ≥ 1. L_ν within 10⁻¹⁴ relative at 99 points up to x = 600. Also tested: the closed forms for ν = ½ (DLMF 11.4.5, 11.4.7), the recurrence 11.4.23, H₀′ = 2/π − H₁ (11.4.32), the parity rule for integer order, agreement of the two methods where both apply, the large-x limit of K₁, and the cancellation figures quoted below (src/numerics/struve.test.ts)."
---

::widget{name="struve-explorer"}

## What they are {#definition}

<p class="takeaway">Bessel's equation with zero on the right has the solutions J and Y. Put a power of x on the right and you need one particular solution as well: that is H<sub>ν</sub>. For large x and ν up to about 1 it looks like Y<sub>ν</sub> plus a slowly varying offset; at higher order the offset, which grows like x<sup>ν−1</sup>, dominates.</p>

Struve's equation is Bessel's equation with a forcing term ([DLMF 11.2.7](dlmf:11.2.7)):

$$\frac{d^2w}{dx^2} + \frac1x\frac{dw}{dx} + \Big(1 - \frac{\nu^2}{x^2}\Big)w = \frac{(x/2)^{\nu-1}}{\sqrt\pi\,\Gamma(\nu+\tfrac12)}.$$

Its particular solution that behaves like $x^{\nu+1}$ at the origin, with no $J_\nu$ or $Y_\nu$ mixed in, is the Struve function, defined by an everywhere-convergent power series:

:::eq dlmf=11.2.1
\mathbf{H}_\nu(x) = \left(\tfrac12 x\right)^{\nu+1}\sum_{k=0}^{\infty}\frac{(-1)^k\left(\tfrac12 x\right)^{2k}}{\Gamma\!\left(k+\tfrac32\right)\Gamma\!\left(k+\nu+\tfrac32\right)}
:::

The modified Struve function $\mathbf{L}_\nu$ is the same series with every sign positive ([DLMF 11.2.2](dlmf:11.2.2)). It grows like $e^x/\sqrt{2\pi x}$, much as $I_\nu$ does.

- **Half-integer order is elementary:** $\mathbf{H}_{1/2}(x) = \sqrt{2/(\pi x)}\,(1-\cos x)$ ([DLMF 11.4.5](dlmf:11.4.5)) and $\mathbf{L}_{1/2}(x) = \sqrt{2/(\pi x)}\,(\cosh x - 1)$ ([DLMF 11.4.7](dlmf:11.4.7)).
- **Sign:** $\mathbf{H}_\nu(x) \ge 0$ for $x > 0$ when $\nu \ge \tfrac12$ ([DLMF 11.4.13](dlmf:11.4.13)). Below that it can change sign: $\mathbf{H}_0(30) = -0.0961$.
- **Recurrence and derivative:** $\mathbf{H}_{\nu-1} + \mathbf{H}_{\nu+1} = (2\nu/x)\mathbf{H}_\nu + (x/2)^\nu/(\sqrt\pi\,\Gamma(\nu+\tfrac32))$ ([DLMF 11.4.23](dlmf:11.4.23)), and $\mathbf{H}_0' = 2/\pi - \mathbf{H}_1$ ([DLMF 11.4.32](dlmf:11.4.32)).
- **Integer order and negative x:** $\mathbf{H}_n(-x) = (-1)^{n+1}\mathbf{H}_n(x)$, from [DLMF 11.4.16](dlmf:11.4.16).

## H = Y + K {#large-x}

<p class="takeaway">For large x, H<sub>ν</sub> is the Bessel function Y<sub>ν</sub> riding on a smooth, positive offset K<sub>ν</sub>. For H₁ that offset tends to 2/π, so H₁ settles to 2/π with a decaying ripple.</p>

Define $\mathbf{K}_\nu = \mathbf{H}_\nu - Y_\nu$ ([DLMF 11.2.5](dlmf:11.2.5)). For $x > 0$ it is a Laplace integral with nothing oscillating in it:

:::eq dlmf=11.5.2
\mathbf{K}_\nu(x) = \frac{2\left(\tfrac12 x\right)^{\nu}}{\sqrt\pi\,\Gamma\!\left(\nu+\tfrac12\right)}\int_0^\infty e^{-xt}\left(1+t^2\right)^{\nu-\frac12}\,dt
:::

Its large-x expansion ([DLMF 11.6.1](dlmf:11.6.1)) starts with $(x/2)^{\nu-1}/(\sqrt\pi\,\Gamma(\nu+\tfrac12))$.

- **ν = 0:** $\mathbf{K}_0 \approx 2/(\pi x)$, so $\mathbf{H}_0 \approx Y_0 + 2/(\pi x)$. At $x = 30$ this gives −0.0961, right to three digits.
- **ν = 1:** $\mathbf{K}_1 \to 2/\pi$, which is why the piston's reactance falls as $2/(\pi ka)$ at high frequency.

## Where they are used {#uses}

<ul class="keyline">
<li><b>[[piston-radiation|Loudspeakers, sonar and ultrasonic sensors]]</b>the air (or water) load on a vibrating piston: its reactance is 2H₁(2ka)/2ka</li>
<li><b>Bessel problems with a power-law forcing</b>any cylindrical problem governed by Struve's equation above, where J and Y alone cannot match the right-hand side</li>
</ul>

## Computing them without the cancellation {#computing}

<p class="takeaway">The power series converges for every x, but for H<sub>ν</sub> its terms grow to about eˣ before cancelling. At x = 30 the largest term of H<sub>0</sub> is 1.2 × 10¹² times the answer (1.5 × 10¹¹ for H<sub>1</sub>), and the sum in double precision keeps only about four digits.</p>

<details class="maths"><summary>Implementation notes</summary>

- **Small x: the series.** It is summed as long as its largest term stays under 30 times the sum, losing at most a couple of digits. $\mathbf{L}_\nu$ has no cancellation, so its series is used everywhere it does not overflow (up to x ≈ 700).
- **Larger x: Y + K.** $Y_\nu$ comes from the [[bessel-y|Bessel Y]] code. $\mathbf{K}_\nu$ comes from 11.5.2 by double-exponential (exp-sinh) quadrature, one of the integral representations that [DLMF §11.13](https://dlmf.nist.gov/11.13) lists as the most convenient for real arguments. The integrand is smooth and positive, so nothing cancels inside it.
- **Choosing between them.** At high order and moderate x, $Y_\nu$ and $\mathbf{K}_\nu$ are both much larger than $\mathbf{H}_\nu$ and cancel instead. In between, the code estimates the digits each route would lose and takes the better one. The widget's readout says which was used.
- **Accuracy.** About $10^{-12}$ of $\max(|\mathbf{H}_\nu|, |Y_\nu|)$ for $x \le 500$; the worst cases sit near zeros of $Y_\nu$, and the error is that of $Y_\nu$ itself. For $\nu \ge 1$, where $\mathbf{K}_\nu$ dominates, the relative error stays near $10^{-14}$. For engineering work, Aarts and Janssen give a closed-form fit to $\mathbf{H}_1$ good to about 0.005 absolute.

</details>

## Assumptions and range {#range}

- **Real order 0 ≤ ν ≤ 10 and real |x| ≤ 10⁵:** negative x only for integer order. Checked to x = 500; beyond that, for ν < 1, the error grows with Y<sub>ν</sub>'s (to about 10⁻¹⁰ at x = 3 × 10⁴).
- **L<sub>ν</sub> up to x ≈ 700:** beyond that it overflows a double, like $e^x$.
- **No M<sub>ν</sub>:** $\mathbf{M}_\nu = \mathbf{L}_\nu - I_\nu$ ([DLMF 11.2.6](dlmf:11.2.6)) would need its own integral representation to avoid cancelling two huge numbers, and is not implemented.
