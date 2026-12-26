---
id: pulsatile-pipe-flow
title: Oscillating flow in a pipe (Womersley flow)
short: Pulsatile pipe flow
glyph: womersley
type: application
status: checked
domains: [fluids]
group: Pipe flow
summary: When the pressure driving a pipe flow oscillates, the parabolic profile flattens, the flow lags the pressure, and less fluid moves. Hydraulic lines, pumps, ventilators and arteries.
keywords: [Womersley number, pulsatile flow, oscillating flow, blood flow, artery, hydraulic line, pump pulsation, Stokes layer, frequency-dependent friction, unsteady Poiseuille, ventilator]
facets: { equation: [diffusion], geometry: [cylinder] }
relations:
  - { type: uses, target: kelvin-functions }
  - { type: uses, target: bessel-j }
  - { type: analogous-to, target: skin-effect, note: identical equation; see the translation table }
references:
  - { label: "Wikipedia: Womersley flow", url: "https://en.wikipedia.org/wiki/Womersley_flow", kind: wikipedia }
  - { label: DLMF 10.61.1, url: "https://dlmf.nist.gov/10.61", kind: dlmf }
verification: The Kelvin-function profile is checked against an independent finite-difference solution of the momentum equation for α = 0.5 to 25 (src/numerics/womersley.test.ts). The same finite-difference profile is checked against the skin-effect current profile from the electrical module, and the mean flow against 1 − R_dc/Z. The hydraulic impedance (friction and inertia) is checked against direct integration of the profile, and the profile at α = 1000 against its plug-flow limit. The Poiseuille limit, the plug-flow limit with a 90° lag, and no-slip at every instant are tested too.
---

::widget{name="pulsatile-flow"}

## One number decides the shape {#alpha}

<p class="takeaway">The Womersley number α compares the pipe radius with how far viscosity can reach in one cycle. Below about 1 the flow is a parabola that follows the pressure. Well above 1 only a thin layer at the wall feels friction and the core moves as a solid plug, a quarter-cycle behind.</p>

$$\alpha = R\sqrt{\frac{\omega}{\nu}}, \qquad \delta_\nu = \sqrt{\frac{2\nu}{\omega}}$$

## The exact profile {#profile}

<p class="takeaway">For a pressure gradient that varies as cos ωt, the velocity is J₀ of a complex argument, which is exactly what the Kelvin functions ber and bei are. Womersley published this in 1955 for blood flow in arteries.</p>

Here $A\cos\omega t$ is the driving pressure gradient $-\partial p/\partial z$ (positive pushes the fluid along $+z$).

$$u(r,t) = \operatorname{Re}\left\{\frac{A}{i\omega\rho}\left[1 - \frac{\operatorname{ber}(\alpha s) + i\operatorname{bei}(\alpha s)}{\operatorname{ber}\alpha + i\operatorname{bei}\alpha}\right]e^{i\omega t}\right\}, \quad s = \frac{r}{R}$$

<details class="maths"><summary>Where it comes from</summary>

Fully developed laminar flow in a rigid pipe obeys $\partial u/\partial t = A\cos(\omega t)/\rho + \nu(u'' + u'/r)$ with $u(R) = 0$. Writing $u = \operatorname{Re}\{U e^{i\omega t}\}$ and $w = U - A/(i\omega\rho)$ gives $\nabla^2 w = (i\omega/\nu)\,w$. That is Bessel's equation with a complex argument, and $J_0(x e^{3\pi i/4}) = \operatorname{ber}x + i\operatorname{bei}x$ ([DLMF 10.61.1](dlmf:10.61.1)).

</details>

## The same maths as the skin effect {#twin}

<p class="takeaway">Swap kinematic viscosity for 1/(μσ) and the velocity deficit becomes the current density in an AC wire: the Stokes layer is the skin depth and α is the wire's x. The overlay in the figure draws both from separate code.</p>

So everything known about [[skin-effect|skin effect]] carries over: thick-wire formulas give the high-α flow. The friction does not carry over one-to-one, though. With $\zeta = Z/R_{dc}$ of the twin wire at $x = \alpha$, the pipe's impedance relative to Poiseuille's $8\mu/(\pi R^4)$ per unit length is

$$\frac{Z_h}{R_P} = \frac{i\alpha^2}{8}\,\frac{\zeta}{\zeta - 1}.$$

Its real part, the oscillating friction relative to steady friction, is 1.06 at α = 3, 2.18 at α = 10 and 3.93 at α = 20, approaching $\alpha/(4\sqrt2) + 3/8$. The wire's $R_{ac}/R_{dc}$ is 1.32, 3.80 and 7.33 at the same values, so the ratio of the two falls from 0.81 to 0.54, towards one half as α grows. The imaginary part is the fluid's inertia, which dominates at high α.

## Using it {#practice}

<ul class="keyline">
<li><b>Hydraulic lines</b>pump ripple at high α is resisted mainly by inertia, not friction</li>
<li><b>Ventilators and pumps</b>for the same pressure amplitude, the flow amplitude is a fraction of the quasi-steady value that tends to 8/α² for α ≫ 1: 0.55 at α = 3 (8/α² would say 0.89), 0.24 at α = 5, 0.069 at α = 10</li>
<li><b>Arteries</b>large arteries run at high α; capillaries are quasi-steady</li>
<li><b>Not included</b>elastic walls (wave propagation), turbulence, and the developing flow near the entrance</li>
</ul>
