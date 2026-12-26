---
id: membrane-vibration
title: Vibrating circular membrane
short: Drum membrane modes
glyph: membrane
type: application
status: checked
domains: [dynamics]
group: Continuous systems
summary: "A drumhead or a stretched diaphragm. Its modes are J_n(j_{n,m} r/a) cos nφ, its frequencies are set by Bessel zeros, and unlike a string they are not whole-number multiples of the lowest, which is why a plain drum has no clear pitch."
keywords: [drumhead, drum, membrane, diaphragm, Chladni, nodal lines, nodal circles, Bessel zeros, wave equation, inharmonic, timpani, tension]
facets: { equation: [wave], geometry: [disc] }
relations:
  - { type: uses, target: bessel-j }
  - { type: uses, target: separation-of-variables }
references:
  - { label: DLMF 10.2.1, url: "https://dlmf.nist.gov/10.2", kind: dlmf }
  - { label: DLMF 10.21.2, url: "https://dlmf.nist.gov/10.21", kind: dlmf }
verification: The Bessel zeros behind the frequencies are checked against an independent finite-volume eigen-solve of the radial equation (Richardson-extrapolated) to 1e-6, and the zeros of J₀ against mpmath to 1e-13; the mode shapes satisfy ∇²w + j²w = 0, vanish at the rim and have m − 1 nodal circles; the frequency ratios and scaling are tested in src/numerics/membrane.test.ts.
---

::widget{name="membrane-modes"}

## The equation and its modes {#modes}

<p class="takeaway">A membrane is held flat by tension alone. Its small vibrations obey the two-dimensional wave equation, and in a circle the modes are Bessel functions in r times cos nφ around the rim.</p>

With tension $T$ per unit length and mass $\sigma$ per unit area,

$$\frac{\partial^2 w}{\partial t^2} = c^2\nabla^2 w, \qquad c = \sqrt{T/\sigma}.$$

[[separation-of-variables|Separating variables]] in polar coordinates gives Bessel's equation ([DLMF 10.2.1](dlmf:10.2.1)) for the radial part. The rim $r = a$ must stay still, so

$$w_{nm} = J_n\!\left(j_{n,m}\frac{r}{a}\right)\cos n\varphi\,\cos\omega_{nm}t, \qquad f_{nm} = \frac{j_{n,m}}{2\pi a}\sqrt{\frac{T}{\sigma}},$$

where $j_{n,m}$ is the $m$-th zero of $J_n$ ([[bessel-j]]). For $n \ge 1$ each mode has a partner with $\sin n\varphi$ in place of $\cos n\varphi$, the same shape turned through half the angle between neighbouring nodal diameters (45° for n = 2), at the same frequency. Mode $(n, m)$ has $n$ nodal diameters and $m - 1$ nodal circles. The zeros of neighbouring orders interlace ([DLMF 10.21.2](dlmf:10.21.2)), so the modes mix orders as they rise.

## Not a harmonic series {#ratios}

<p class="takeaway">A string's overtones are 2, 3, 4 … times its fundamental, which our ears hear as one pitch. A membrane's are 1.593, 2.136, 2.295, 2.653 … times, so a plain drum sounds as a thud rather than a note.</p>

| Mode (n, m) | (0,1) | (1,1) | (2,1) | (0,2) | (3,1) | (1,2) | (4,1) | (2,2) | (0,3) | (5,1) |
|---|---|---|---|---|---|---|---|---|---|---|
| f ÷ f₀₁ | 1 | 1.593 | 2.136 | 2.295 | 2.653 | 2.917 | 3.155 | 3.500 | 3.598 | 3.647 |

Every frequency scales with $\sqrt{T/\sigma}/a$: doubling the tension raises them all by $\sqrt2$, or 41 %, and a membrane twice the size sounds an octave lower.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Tension only</b>no bending stiffness. A thick or stiff diaphragm behaves as a plate and has different modes (see [[circular-plate-vibration|circular plate vibration]])</li>
<li><b>Uniform tension and density</b>a drumhead tensioned unevenly splits each pair of modes with n ≥ 1 into two close frequencies</li>
<li><b>In a vacuum</b>open air moving with the membrane adds mass and lowers the frequencies, the lowest most. An enclosed air volume behind it (a kettle drum, a sensor or microphone capsule) instead adds stiffness and raises the axisymmetric (n = 0) modes. This model leaves both out</li>
<li><b>Small, undamped vibration</b>large amplitudes stretch the membrane and raise the pitch</li>
</ul>
