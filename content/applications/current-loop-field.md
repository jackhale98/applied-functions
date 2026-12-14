---
id: current-loop-field
title: Magnetic field of a coil and a Helmholtz pair
short: Coil magnetic field
glyph: loop-field
type: application
status: checked
domains: [electrical]
group: Conductors and magnetic fields
summary: The field everywhere around a circular coil, not just on its axis. Place a Hall sensor, size a calibration coil, or check how uniform a Helmholtz pair really is.
keywords: [Biot–Savart, coil, solenoid, Helmholtz coil, Hall sensor, magnetic field, off-axis field, calibration coil, uniform field, current loop, magnetometer]
facets: { equation: [laplace], geometry: [wire] }
relations:
  - { type: uses, target: elliptic-integrals }
  - { type: uses, target: laplace-equation }
verification: Off-axis field checked against direct Biot–Savart integration around the loop (1e-9 of |B|); on-axis limit, zero divergence, and the Helmholtz centre field (4/5)^{3/2} μ0NI/a with zero second derivative checked in src/numerics/elliptic.test.ts.
---

::widget{name="coil-field"}

## On the axis it is simple; off it, elliptic integrals {#formula}

<p class="takeaway">On the axis the field has a one-line formula. Anywhere else, adding up the contributions around the loop gives complete elliptic integrals: exact, and the AGM evaluates them with a handful of square roots.</p>

$$B_z(0, z) = \frac{\mu_0 N I a^2}{2(a^2 + z^2)^{3/2}}$$

$$B_z = \frac{\mu_0 N I}{2\pi\beta}\Big[K(k) + \frac{a^2 - \rho^2 - z^2}{\alpha^2}E(k)\Big], \quad B_\rho = \frac{\mu_0 N I\,z}{2\pi\rho\beta}\Big[-K(k) + \frac{a^2 + \rho^2 + z^2}{\alpha^2}E(k)\Big]$$

with $\alpha^2 = (a - \rho)^2 + z^2$, $\beta^2 = (a + \rho)^2 + z^2$ and $k^2 = 4a\rho/\beta^2$. See [[elliptic-integrals]].

## The Helmholtz pair {#helmholtz}

<p class="takeaway">Two equal coils one radius apart give a field that is flat at the centre: its first three derivatives vanish, so the deviation grows only as z⁴. At that spacing each coil's field has an inflection point at the midpoint, so the second derivative vanishes, and symmetry removes the odd ones. On the axis the field is 0.011 % low at 0.1a from the centre, 0.18 % at 0.2a and 0.84 % at 0.3a. Change the spacing slider and watch the axis plot go from a hump (coils closer) to a dip (coils farther apart).</p>

$$B_{\text{centre}} = \Big(\frac{4}{5}\Big)^{3/2}\frac{\mu_0 N I}{a}$$

## Using it {#practice}

<ul class="keyline">
<li><b>Hall sensors</b>drag the sensor: B<sub>ρ</sub> grows away from the uniform region, and a tilted single-axis sensor picks part of it up</li>
<li><b>Calibration coils</b>the deviation readout shows how far uniformity holds</li>
<li><b>Thin-coil model</b>real coils have length and depth; stack several loops for a solenoid</li>
<li><b>Not included</b>iron, nearby steel, and eddy currents at high frequency (see [[skin-effect]])</li>
</ul>
