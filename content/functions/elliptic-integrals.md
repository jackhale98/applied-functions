---
id: elliptic-integrals
title: Complete elliptic integrals K and E
short: Elliptic integrals
glyph: ellip-ke
type: function
status: checked
summary: Integrals that appear whenever something follows a circle or an ellipse exactly rather than approximately. Fields of coils, swings of a pendulum, contact under bearings.
keywords: [elliptic integral, K(k), E(k), modulus, parameter m, arithmetic-geometric mean, AGM, Legendre form, ellipse perimeter]
relations: []
references:
  - { label: DLMF 19.2.8, url: "https://dlmf.nist.gov/19.2", kind: dlmf }
  - { label: DLMF 19.8.5, url: "https://dlmf.nist.gov/19.8", kind: dlmf }
  - { label: DLMF 19.8.6, url: "https://dlmf.nist.gov/19.8", kind: dlmf }
verification: K and E checked against mpmath (40 digits) to 1e-14 relative at sample points from 0 to 1 − 1e-12, and against direct quadrature of the defining integrals; quadratic convergence of the AGM checked (src/numerics/elliptic.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="elliptic-explorer"}

## What they are {#definition}

<p class="takeaway">Integrate 1/√(1 − k² sin²θ) or √(1 − k² sin²θ) over a quarter turn. At k = 0 both are π/2; as k → 1, K grows without bound (logarithmically) while E falls to 1.</p>

:::eq dlmf=19.2.8
K(k) = \int_0^{\pi/2}\frac{d\theta}{\sqrt{1 - k^2\sin^2\theta}}, \qquad E(k) = \int_0^{\pi/2}\sqrt{1 - k^2\sin^2\theta}\,d\theta
:::

Some software uses the parameter $m = k^2$ instead of the modulus $k$; mixing the two is a classic source of errors. This library uses $k$, as DLMF does.

## The fastest way to compute them {#agm}

<p class="takeaway">Take the arithmetic and geometric means of 1 and √(1 − k²) again and again. The two converge to the same number, the number of agreeing digits roughly doubles at every step, and K is π divided by twice that limit. The table above shows it happening.</p>

:::eq dlmf=19.8.5
K(k) = \frac{\pi}{2\,M(1, k')}, \qquad k' = \sqrt{1 - k^2}
:::

:::eq dlmf=19.8.6
E(k) = K(k)\Big(a_0^2 - \sum_{n=0}^{\infty} 2^{n-1} c_n^2\Big)
:::

Here $a_0 = 1$, $c_0 = k$, and $c_n = (a_{n-1} - g_{n-1})/2$ is half the gap between the two means at the step before.

<details class="maths"><summary>Implementation notes</summary>

The means follow [DLMF 19.8.1](dlmf:19.8.1): $a_{n+1} = (a_n + g_n)/2$, $g_{n+1} = \sqrt{a_n g_n}$. The correction $c_n$ is updated as $(a_{n-1} - g_{n-1})/2$ rather than $\sqrt{a_n^2 - g_n^2}$, which would lose digits to cancellation. Near $k = 1$ the complementary modulus is formed as $\sqrt{(1-k)(1+k)}$ for the same reason. Five or six steps reach full double precision for $k \le 0.99$.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[current-loop-field|Coil fields]]</b>off-axis field of a loop and a Helmholtz pair</li>
<li><b>[[pendulum-large-amplitude|Large swings]]</b>exact pendulum period</li>
<li><b>[[hertz-contact|Hertzian contact]]</b>elliptical contact patches in bearings</li>
<li><b>Geometry</b>the perimeter of an ellipse is 4aE(e)</li>
<li><b>[[jacobian-elliptic|Jacobian elliptic functions]]</b>the inverse of F(φ, k): sn, cn, dn, with K as the quarter period</li>
</ul>
