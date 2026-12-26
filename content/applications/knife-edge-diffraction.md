---
id: knife-edge-diffraction
title: "Knife-edge diffraction: radio links over hills, light at an edge"
short: Knife-edge diffraction
glyph: knife-edge
type: application
status: checked
domains: [waves, electrical]
group: Optics
summary: "Waves bend round an edge, so a ridge, a roof or a razor blade does not cast a sharp shadow. Fresnel's integrals give how much signal a radio link loses when a hill pokes into its path, why links are planned with 60 % of the first Fresnel zone clear, and the bright fringes at the edge of a laser's shadow."
keywords: [knife-edge diffraction, diffraction loss, Fresnel zone, first Fresnel zone, Fresnel clearance, 60 percent clearance, line of sight, radio link, microwave link, path profile, link budget, Earth bulge, k-factor, ITU-R P.526, J(nu), obstruction loss, Wi-Fi, FM radio, shadow edge, straight edge diffraction, laser, fringes, Cornu spiral]
facets: { equation: [algebraic] }
relations:
  - { type: uses, target: fresnel-integrals, note: "the field behind the edge is a tail of the complex Fresnel integral" }
references:
  - { label: DLMF 7.2.6, url: "https://dlmf.nist.gov/7.2", kind: dlmf }
  - { label: DLMF 7.5.5, url: "https://dlmf.nist.gov/7.5", kind: dlmf }
  - { label: "Recommendation ITU-R P.526: Propagation by diffraction (§4.1 single knife-edge; eq. 2 Fresnel ellipsoid)", url: "https://www.itu.int/rec/R-REC-P.526/en", kind: other }
verification: "J(ν) matches 40-digit mpmath to 10⁻¹³ relative from ν = −3 to 1000, and the ITU-R P.526 form written with C and S agrees. Grazing incidence gives exactly 20 log₁₀ 2 = 6.02 dB. ITU-R's fit stays within 0.13 dB of the exact loss for −0.78 < ν < 1000. The brightest edge fringe (1.3704 I₀ at ν = −1.2172, 0.685 mm from the edge at 633 nm and 1 m) is found again by golden-section search. The link numbers quoted below (bulges, heights, F₁, ν, losses, free-space loss) are tested in src/numerics/diffraction.test.ts."
---

::widget{name="knife-edge"}

## Why line of sight is not enough {#problem}

<p class="takeaway">A radio beam is not a ray. Most of the energy that reaches the receiver travels through a cigar-shaped region around the straight line, the first Fresnel zone. If a hill or a roof cuts into that region the signal weakens, even though the antennas can still "see" each other.</p>

The first Fresnel zone at a point $d_1$ from one end and $d_2$ from the other has radius

$$F_1 = \sqrt{\frac{\lambda\, d_1 d_2}{d_1 + d_2}}$$

(ITU-R P.526, eq. 2). At 6 GHz over 30 km its radius is 19 m at 12 km out, and at 100 MHz over 40 km it is 173 m at the midpoint. An obstacle whose top is $h$ above the line of sight (negative if below it) is described by one number, $\nu = h\sqrt{2(d_1+d_2)/(\lambda d_1 d_2)} = \sqrt2\,h/F_1$.

## The loss {#loss}

<p class="takeaway">Treat the obstacle as a sharp edge. The field behind it is the part of the wave that gets past, a tail of the complex Fresnel integral.</p>

$$\frac{E}{E_0} = \frac{1+i}{2}\,\overline{\mathcal F(\nu)}, \qquad \mathcal F(\nu) = \int_\nu^\infty e^{i\pi t^2/2}\,dt \quad (\text{DLMF 7.2.6}), \qquad J(\nu) = -20\log_{10}\left|\frac{E}{E_0}\right|.$$

ITU-R P.526 writes the same loss with the [[fresnel-integrals|Fresnel integrals]] as $J(\nu) = -20\log_{10}\big(\sqrt{(1 - C - S)^2 + (C - S)^2}\,/\,2\big)$.

- **Grazing ($\nu = 0$):** half the field gets through, a 6.02 dB loss.
- **Deep shadow:** the loss grows by about 6 dB for each doubling of $\nu$.
- **Lit side ($\nu < 0$):** the edge makes a ripple and the signal can be slightly *stronger* than with no obstacle at all, up to 1.37 dB at $\nu = -1.22$.
- **ITU's quick fit:** $J \approx 6.9 + 20\log_{10}\big(\sqrt{(\nu - 0.1)^2 + 1} + \nu - 0.1\big)$, valid for $\nu > -0.78$. It stays within 0.13 dB of the exact curve for all $\nu > -0.78$ (chart, dashed).
- **No cancellation for large ν:** for $\nu > 0$ the code uses the auxiliary functions, $|\mathcal F(\nu)| = \sqrt{f(\nu)^2 + g(\nu)^2}$ ([DLMF 7.5.5](dlmf:7.5.5)), so no subtraction from ½ is needed.

The planning rule follows from the curve. With 60 % of $F_1$ clear ($\nu = -0.85$) the edge costs nothing, and in fact gives a 0.37 dB gain. The ITU recommendation uses this 0.6 $F_1$ clearance as the edge of the diffraction zone.

## The examples {#examples}

- **6 GHz microwave link:** 30 km between 40 m towers, a 30 m ridge 12 km from one end.
  - **The ridge:** with standard refraction (effective Earth radius $\tfrac43 a$), the Earth's bulge of $d_1d_2/(2ka)$ = 12.7 m lifts it 2.7 m above the line of sight, so $\nu$ = 0.20.
  - **The loss:** 7.8 dB on top of the 137.6 dB free-space loss, a sizeable bite out of the link's fade margin.
  - **The fix:** 60 m towers leave 91 % of $F_1$ clear.
- **FM radio at 100 MHz:** a 150 m mast, a car 40 km away and a 150 m hill halfway.
  - The bulge (23.5 m) puts the hilltop 98 m above the line of sight.
  - That is only $\nu$ = 0.80 at this long wavelength, so the loss is a moderate 12.5 dB. Broadcast signals reach behind hills that cost a microwave link far more: the same geometry at 6 GHz gives ν = 6.2 and 28.8 dB.
- **2.4 GHz Wi-Fi over a roof edge:** the edge is 8 m above a 200 m link at 150 m from the access point.
  - $F_1$ is only 2.2 m, so $\nu$ = 5.2 and the roof costs 27.3 dB.
  - That is about what separates good coverage from none.

## The same integral in a laser's shadow {#optics}

::widget{name="edge-fringes"}

<p class="takeaway">Shine a laser past a razor blade onto a screen. The shadow's edge is not sharp. Light leaks a little way into the shadow, and on the lit side there are bright and dark fringes, the brightest 37 % above the open-beam intensity.</p>

For a plane wave and a screen at distance $z$, a point $x$ from the geometric shadow line has $\nu = -x\sqrt{2/(\lambda z)}$, and the intensity is $|E/E_0|^2$ from the same formula.

- **The geometric shadow line:** a quarter of the open-beam intensity.
- **The brightest fringe:** $1.217\sqrt{\lambda z/2}$ into the light, at 1.370 times the open-beam intensity. For red He–Ne light (633 nm) on a screen 1 m away that is 0.68 mm from the edge.
- **Further out:** the fringes crowd together and fade towards the open-beam intensity.
- **The Cornu spiral:** the field amplitude is the distance from the point (C(ν), S(ν)) on the spiral to its end at ½ + ½i, divided by √2, and the intensity is its square. Before computers, reading distances off the spiral was the quick way to work out such patterns by hand: Alfred Cornu introduced it in 1874, more than fifty years after Fresnel had calculated the pattern itself.

## Assumptions {#assumptions}

- **One sharp edge:** real hills are rounded and add a few dB more (ITU-R P.526 has a correction for that). Two or more obstacles need a multi-edge method.
- **Scalar, Fresnel–Kirchhoff diffraction:** valid when the edge is many wavelengths from both ends and the angles are small, which holds for these examples.
- **No ground reflection:** a reflected path can add to or cancel the direct one.
- **Standard refraction (k = 4/3):** on some days the atmosphere bends the beam less (k < 1) and the bulge grows. Microwave links are usually checked at a lower k as well.

## Related {#related}

<ul class="keyline">
<li><b>[[fresnel-integrals|Fresnel integrals]]</b>C, S and the auxiliary functions f, g</li>
<li><b>[[clothoid-paths|Clothoid paths]]</b>the same integrals drawing road and robot curves</li>
<li><b>[[laser-beam|Laser beams]]</b>diffraction of a beam with a smooth edge, which keeps its shape</li>
</ul>
