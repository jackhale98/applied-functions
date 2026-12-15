---
id: fresnel-integrals
title: Fresnel integrals and the clothoid
short: Fresnel integrals
glyph: cornu
type: function
status: checked
summary: "C(x) and S(x): the coordinates of the Cornu spiral, a curve whose curvature grows in proportion to its length. Transition curves for robots, roads and railways; diffraction at an edge."
keywords: [Fresnel integrals, C(x), S(x), Cornu spiral, clothoid, Euler spiral, auxiliary functions, diffraction, transition curve, error function of complex argument]
relations:
  - { type: related-identity, target: error-function, note: "C + iS is erf along the diagonal of the complex plane" }
  - { type: uses, target: asymptotic-expansions, note: large-x evaluation }
references:
  - { label: DLMF 7.2.7, url: "https://dlmf.nist.gov/7.2", kind: dlmf }
  - { label: DLMF 7.5.8, url: "https://dlmf.nist.gov/7.5", kind: dlmf }
  - { label: DLMF 7.9.2, url: "https://dlmf.nist.gov/7.9", kind: dlmf }
  - { label: DLMF 7.12.2, url: "https://dlmf.nist.gov/7.12", kind: dlmf }
verification: C and S checked against mpmath (40 digits) to 1e-15 relative for 0 ≤ x ≤ 10⁶, f and g to 2e-14; against direct quadrature of the definitions; derivatives, odd symmetry and limits; neighbouring methods agree where they meet; the asymptotic error is below the first neglected term with its sign; unit speed and curvature πx of the spiral (src/numerics/fresnel.test.ts). DLMF equation numbers confirmed against dlmf.nist.gov.
---

::widget{name="fresnel-explorer"}

## What they are {#definition}

<p class="takeaway">Integrate the cosine and sine of a phase that grows with the square of the distance. Plotted against each other, C and S trace a spiral that winds ever tighter into the point (½, ½).</p>

:::eq dlmf=7.2.7
C(x) = \int_0^x \cos\!\Big(\frac{\pi t^2}{2}\Big)\,dt
:::

:::eq dlmf=7.2.8
S(x) = \int_0^x \sin\!\Big(\frac{\pi t^2}{2}\Big)\,dt
:::

Both are odd and tend to ½ as $x \to \infty$ ([DLMF 7.2.9](dlmf:7.2.9)). Some books put $t^2$ in place of $\pi t^2/2$; check the normalisation before mixing formulas or software. This library, DLMF, mpmath and SciPy use $\pi t^2/2$.

## Why the spiral is the clothoid {#clothoid}

<p class="takeaway">The derivative of C + iS has modulus 1, so x is the distance along the spiral. The heading there is πx²/2 and the curvature is πx: curvature grows in proportion to distance travelled. That is exactly what a transition curve needs.</p>

$$\frac{d}{dx}\big(C(x) + iS(x)\big) = e^{i\pi x^2/2}, \qquad \kappa(x) = \pi x$$

Scaled by a length $A$, the spiral has curvature $s/A^2$ at distance $s$: $x + iy = A\sqrt{\pi}\,\big[C(u) + iS(u)\big]$ with $u = s/(A\sqrt{\pi})$. See [[clothoid-paths]].

## Closing in on ½ + ½i {#auxiliary}

<p class="takeaway">For large x the point circles (½, ½) at a distance of about 1/(πx), the radius of curvature. The auxiliary functions f and g describe that approach, and they have simple asymptotic series.</p>

:::eq dlmf=7.5.3
C(x) = \tfrac12 + f(x)\sin\!\Big(\frac{\pi x^2}{2}\Big) - g(x)\cos\!\Big(\frac{\pi x^2}{2}\Big)
:::

:::eq dlmf=7.12.2
f(x) \sim \frac{1}{\pi x}\sum_{m=0}^{\infty}(-1)^m\frac{(\tfrac12)_{2m}}{(\pi x^2/2)^{2m}}
:::

The companion formulas for $S$ and $g$ are [DLMF 7.5.4](dlmf:7.5.4) and [DLMF 7.12.3](dlmf:7.12.3). The distance from $(C, S)$ to $(\tfrac12, \tfrac12)$ is exactly $\sqrt{f^2 + g^2}$. For real $x$ the error of a truncated series is smaller than the first term left out and has the same sign; the tests check this.

## How they are computed here {#computing}

<p class="takeaway">Three methods, each used where it is accurate: the power series up to x = 1.5, a continued fraction for the error function of a complex argument up to x = 5, then the asymptotic series. The readout names the one in use.</p>

:::eq dlmf=7.5.8
C(x) + iS(x) = \tfrac12(1 + i)\,\operatorname{erf}\zeta, \qquad \zeta = \tfrac12\sqrt{\pi}\,(1 - i)\,x
:::

<details class="maths"><summary>Implementation notes</summary>

- **Power series** [DLMF 7.6.4](dlmf:7.6.4) and [DLMF 7.6.6](dlmf:7.6.6), all terms from one recurrence in $(\pi x^2/2)^k/k!$. The terms alternate and grow before they shrink, so digits cancel as $x$ grows: at $x = 4$ the largest term is about $10^9$ times the result, and about 8 digits are lost.
- **Continued fraction** [DLMF 7.9.2](dlmf:7.9.2) for $\sqrt{\pi}\,e^{\zeta^2}\operatorname{erfc}\zeta$ (valid for $\operatorname{Re}\zeta > 0$, which holds here), evaluated by the modified Lentz method. It gives $g + if$ directly by [DLMF 7.5.10](dlmf:7.5.10), with $\zeta$ from [DLMF 7.5.7](dlmf:7.5.7). Fewer than 70 terms at $x = 1.5$, fewer still as $x$ grows. Series and fraction agree best, below $10^{-15}$, for $1.5 \le x \le 1.7$, which is why the switch is at 1.5.
- **Asymptotic series** [DLMF 7.12.4](dlmf:7.12.4) and [DLMF 7.12.5](dlmf:7.12.5) from $x = 5$, summed until the terms stop decreasing. Here $g$ is much smaller than $f$; from the fraction it comes out as a difference of nearly equal numbers and loses about $\log_{10}(\pi x^2)$ digits, while the series computes it directly.
- **Phase.** $\sin(\pi x^2/2)$ needs $x^2$ modulo 4. The square is split exactly into two parts before reducing, so $C$ and $S$ stay accurate to $10^{-15}$ up to $x = 10^6$. Rounding $x^2$ first would already cost about four digits at $x \approx 10^5$.

</details>

## Used in {#uses}

<ul class="keyline">
<li><b>[[clothoid-paths|Clothoid paths]]</b>robot and vehicle transitions with continuous curvature</li>
<li><b>Roads and railways</b>transition curves between straights and bends</li>
<li><b>[[knife-edge-diffraction|Knife-edge diffraction]]</b>radio links over hills and roofs, and the fringes at the edge of a laser's shadow</li>
<li><b>[[error-function|Error function]]</b>the same function, taken along a diagonal of the complex plane</li>
</ul>
