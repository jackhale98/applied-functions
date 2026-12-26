---
id: jacobian-elliptic
title: Jacobian elliptic functions sn, cn, dn
short: Jacobian elliptic functions
glyph: jacobi-sn
type: function
status: checked
summary: "sn, cn and dn generalise sine and cosine. At modulus k = 0 they are sin, cos and 1; as k → 1 they flatten into tanh and sech; in between they are periodic with period 4K(k). They give the exact swing of a pendulum and the equal-ripple response of elliptic filters."
keywords: [Jacobian elliptic functions, Jacobi elliptic, sn, cn, dn, amplitude, am, modulus, quarter period, nome, elliptic filter, Cauer filter, pendulum, nonlinear oscillator, Duffing, AGM, arithmetic-geometric mean]
relations:
  - { type: related-identity, target: elliptic-integrals, note: "the inverse of u = F(φ, k): φ = am(u, k), sn u = sin φ" }
  - { type: generalization-of, target: hyperbolic-functions, note: "k = 1 gives tanh and sech" }
references:
  - { label: DLMF 22.16.11, url: "https://dlmf.nist.gov/22.16", kind: dlmf }
  - { label: DLMF 22.20.4, url: "https://dlmf.nist.gov/22.20", kind: dlmf }
  - { label: DLMF 22.8.1, url: "https://dlmf.nist.gov/22.8", kind: dlmf }
  - { label: DLMF 22.19.2, url: "https://dlmf.nist.gov/22.19", kind: dlmf }
verification: "sn, cn and dn checked against 40-digit mpmath at 136 points with 0 ≤ k ≤ 1 and |x| ≤ 100, including the quarter periods x = K exactly: absolute error under 2 × 10⁻¹⁵ + 4 × 10⁻¹⁶|x|, cn relatively accurate to 10⁻¹² next to its zero at K, and dn to 5 × 10⁻¹⁰ relative for k ≥ 0.999. Complex arguments to 10⁻¹³; F(φ, k) to 10⁻¹⁵; the nome and its inverse to 10⁻¹³. Identities, the period 4K, the pendulum against RK4 (10⁻⁷ rad), and the elliptic-filter poles against scipy's independent design (10⁻¹¹) are in src/numerics/jacobi.test.ts."
---

::widget{name="jacobi-explorer"}

## What they are {#definition}

<p class="takeaway">Sine is the inverse of an integral: x = ∫ dθ from 0 to φ is trivial, so sin x = sin φ. Put the elliptic integral there instead and you get sn: x = F(φ, k), sn x = sin φ. The angle φ is the amplitude am(x, k).</p>

:::eq dlmf=22.16.11
\phi = \operatorname{am}(x,k), \quad x = \int_0^{\phi}\frac{d\theta}{\sqrt{1-k^2\sin^2\theta}}, \qquad \operatorname{sn}x = \sin\phi,\ \operatorname{cn}x = \cos\phi,\ \operatorname{dn}x = \sqrt{1-k^2\operatorname{sn}^2x}
:::

The amplitude is defined in [DLMF 22.16.1](dlmf:22.16.1), and its relations to sn and cn are [22.16.12](dlmf:22.16.12) and [22.16.13](dlmf:22.16.13). They satisfy $\mathrm{sn}^2 + \mathrm{cn}^2 = 1$ and $k^2\mathrm{sn}^2 + \mathrm{dn}^2 = 1$ ([DLMF 22.6.1](dlmf:22.6.1)). The quarter period is the [[elliptic-integrals|complete elliptic integral]] $K(k)$: sn and cn repeat every $4K$, dn every $2K$.

- **k = 0:** $K = \pi/2$ and the functions are $\sin$, $\cos$ and 1.
- **k between 0 and 1:** the waves flatten at their crests and steepen in between. At $k = 0.99$, sn looks like a rounded square wave.
- **k → 1:** $K \to \infty$ and sn, cn, dn become $\tanh$, $\mathrm{sech}$, $\mathrm{sech}$ (DLMF Table 22.5.4; Table 22.5.3 gives the k = 0 forms): one slow transition that never repeats.

## Where they appear {#uses-intro}

<ul class="keyline">
<li><b>[[pendulum-large-amplitude|Large-swing pendulum]]</b>the exact motion: sin(θ/2) = sin(θ₀/2) sn(ω₀t + K) (DLMF 22.19.2)</li>
<li><b>[[lowpass-filters|Elliptic (Cauer) filters]]</b>the poles and the stopband notches sit at values of cd = cn/dn</li>
<li><b>Nonlinear oscillators</b>springs that stiffen or soften (Duffing's equation without damping) swing as sn or cn of time</li>
</ul>

## How they are computed here {#computing}

<p class="takeaway">The arithmetic–geometric mean: a handful of averaging steps from (1, k′), then a short recursion back down for the angle. Each step roughly doubles the number of correct digits.</p>

<details class="maths"><summary>Implementation notes</summary>

- **Argument reduction:** $x$ is reduced modulo $4K$ and folded into $[0, K]$ by the symmetries $\mathrm{sn}(2K - x) = \mathrm{sn}\,x$, $\mathrm{cn}(2K - x) = -\mathrm{cn}\,x$.
- **On $[0, K/2]$:** the AGM is run from $a_0 = 1$, $b_0 = k'$, $c_0 = k$ ([DLMF 22.20.1](dlmf:22.20.1)). Then $\phi_N = 2^N a_N x$ ([22.20.3](dlmf:22.20.3)) and $\phi_{n-1} = \tfrac12\big(\phi_n + \arcsin(\tfrac{c_n}{a_n}\sin\phi_n)\big)$ ([22.20.4](dlmf:22.20.4)), and $\mathrm{sn} = \sin\phi_0$, $\mathrm{cn} = \cos\phi_0$ ([22.20.5](dlmf:22.20.5)).
- **dn:** computed as $\sqrt{k'^2 + k^2\mathrm{cn}^2}$, which avoids subtracting from 1. DLMF notes that the dn of 22.20.5 is unstable near $x = K$.
- **On $(K/2, K]$:** the quarter-period shift $\mathrm{sn}\,x = \mathrm{cd}\,y$, $\mathrm{cn}\,x = k'\mathrm{sd}\,y$, $\mathrm{dn}\,x = k'\mathrm{nd}\,y$ with $y = K - x$ (DLMF Table 22.4.3). This keeps cn's relative accuracy as it goes to zero at $K$.
- **Complex arguments** (needed for the filter poles): the addition theorems [22.8.1](dlmf:22.8.1)–[22.8.3](dlmf:22.8.3) with Jacobi's imaginary transformation $\mathrm{sn}(iy, k) = i\,\mathrm{sc}(y, k')$ (DLMF Table 22.6.1).
- **Supporting pieces:**
  - $F(\phi, k) = \sin\phi\,R_F(\cos^2\phi,\ k'^2 + k^2\cos^2\phi,\ 1)$, which is [DLMF 19.25.5](dlmf:19.25.5) rescaled by the homogeneity of $R_F$, with Carlson's duplication algorithm ([19.36.1](dlmf:19.36.1)).
  - $K$ and $K'$ from two AGMs, one started from $k'$ and one from $k$ ([DLMF 22.20.6](dlmf:22.20.6)).
  - The nome $q = e^{-\pi K'/K}$ ([22.2.1](dlmf:22.2.1)) and its inverse $k = \theta_2^2/\theta_3^2$ ([22.2.2](dlmf:22.2.2)), with the theta functions summed from their Fourier series (DLMF §20.2).

</details>

| Quantity | Method | Error vs 40-digit mpmath |
|---|---|---|
| sn, cn, dn, real $x$ | AGM, quarter-period shift | absolute, under $2\times10^{-15} + 4\times10^{-16}\lvert x\rvert$ |
| sn, cn, dn, complex | addition theorems | under $10^{-13}$ |
| $F(\phi, k)$ | Carlson $R_F$ | relative, under $10^{-15}$ |

Source: `src/numerics/jacobi.ts`.

## Related {#related-functions}

<ul class="keyline">
<li><b>[[elliptic-integrals|Elliptic integrals]]</b>K is the quarter period; F is the inverse of am</li>
<li><b>[[theta-functions|Theta functions]]</b>sn, cn and dn are ratios of them</li>
<li><b>[[hyperbolic-functions|Hyperbolic functions]]</b>the k → 1 limit</li>
</ul>
