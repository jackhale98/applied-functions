---
id: hertz-contact
title: "Hertz contact stress: bearings, wheels on rails, gear teeth"
short: Hertz contact
glyph: contact
type: application
status: checked
domains: [structures, dynamics]
group: Stress concentration and contact
summary: "A ball on a raceway or a wheel on a rail touches over an area the size of a fingernail or smaller, at pressures of gigapascals. Hertz's theory gives the contact ellipse, the pressure, and the largest shear stress, which lies below the surface. The ellipse's shape comes from the complete elliptic integrals K and E."
keywords: [Hertz contact, Hertzian contact stress, contact pressure, contact ellipse, ball bearing, raceway, rolling element, deep groove ball bearing, "6205", static load rating, ISO 76, Stribeck, wheel rail contact, contact patch, gear contact stress, pitting, line contact, cylinder contact, subsurface shear, rolling contact fatigue, spalling, von Mises, Boussinesq, elliptic integrals]
facets: { equation: [algebraic], geometry: [sphere, cylinder] }
relations:
  - { type: uses, target: elliptic-integrals, note: "the shape and size of the contact ellipse come from K(e) and E(e)" }
  - { type: uses, target: gauss-quadrature, note: "stresses below an elliptical contact by Gauss–Legendre quadrature of Boussinesq's solution" }
references:
  - { label: "K. L. Johnson, Contact Mechanics, Cambridge University Press (1985), chapters 3–4", url: "https://doi.org/10.1017/CBO9781139171731", kind: other }
  - { label: DLMF 19.2.8, url: "https://dlmf.nist.gov/19.2", kind: dlmf }
  - { label: DLMF 19.5.1, url: "https://dlmf.nist.gov/19.5", kind: dlmf }
  - { label: DLMF 19.8.5, url: "https://dlmf.nist.gov/19.8", kind: dlmf }
  - { label: "ISO 76: Rolling bearings — static load ratings (4200 MPa for ball bearings other than self-aligning; sample pages)", url: "https://cdn.standards.iteh.ai/samples/3721/56e21b588dbe4648ae5634124b15464f/ISO-76-1987.pdf", kind: other }
  - { label: "Oswald, Zaretsky & Poplawski, Effect of internal clearance on load distribution and life of radially loaded ball and roller bearings, NASA/TM-2012-217115 (Stribeck's 4.37 and 5)", url: "https://ntrs.nasa.gov/citations/20120008398", kind: other }
  - { label: "TU Delft OpenCourseWare, Railway engineering 1.5.1: the contact patch", url: "https://ocw.tudelft.nl/?p=26108", kind: other }
  - { label: "NSK product data, 6205 deep groove ball bearing: 9 balls of 7.938 mm, C0r = 7850 N", url: "https://www.oss.nsk.com/6205c2-apn.html", kind: other }
verification: "The shape integrals K, (K − E)/e² and the curvature ratio match 30-digit mpmath for b/a from 0.999 to 0.001, and solving for b/a recovers it to 10⁻¹². A sphere on a flat reduces exactly to the closed forms. The stresses below the centre match the closed form for a circle to 10⁻¹², a 30-digit mpmath quadrature for b/a = 0.3 to 10⁻¹⁰, and the line-contact closed form as b/a → 0. The textbook maxima (0.310 p₀ at 0.481a; 0.300 p₀ at 0.786b) and every number quoted below are tested in src/numerics/hertz.test.ts."
---

::widget{name="hertz-contact"}

## Small areas, huge pressures {#problem}

<p class="takeaway">Two curved steel bodies first touch at a point or along a line. Under load they flatten into a tiny patch, and because the patch is tiny the pressure is enormous: several gigapascals inside a ball bearing.</p>

Hertz (1882) solved this for elastic, frictionless bodies whose contact is small compared with their radii. Near the first point of contact the gap between the surfaces is $h = Ax^2 + By^2$, where $A$ and $B$ are half the sums of the curvatures in the two principal directions. Concave surfaces, like a bearing groove, count negative. The contact is then an ellipse with semi-axes $a \ge b$, and the pressure is half an ellipsoid:

$$p = p_0\sqrt{1 - \frac{x^2}{a^2} - \frac{y^2}{b^2}}, \qquad P = \tfrac23\pi a b\, p_0.$$

The materials enter through one contact modulus, $1/E^* = (1-\nu_1^2)/E_1 + (1-\nu_2^2)/E_2$.

## The shape of the ellipse {#ellipse}

<p class="takeaway">How elongated the contact is depends only on the ratio of the curvatures, B/A. It comes from the complete elliptic integrals of the ellipse's own eccentricity.</p>

With $e^2 = 1 - b^2/a^2$ and the [[elliptic-integrals|complete elliptic integrals]] $K(e)$ and $E(e)$ ([DLMF 19.2.8](dlmf:19.2.8)), the elastic displacements of the half-ellipsoidal pressure (Johnson, ch. 3) give

$$\frac{B}{A} = \frac{E/(1-e^2) - K}{K - E}, \qquad a^3 = \frac{3P}{2\pi E^* A}\cdot\frac{K - E}{e^2}, \qquad \delta = \frac{p_0\, b\, K}{E^*}.$$

The first equation is solved for $e$, the second gives the size, and $\delta$ is how far the two bodies approach. For a sphere on a flat or on another sphere ($A = B$) the ellipse is a circle and these reduce to $a = (3PR/4E^*)^{1/3}$ and $p_0 = 3P/(2\pi a^2)$, where $1/R = 1/R_1 + 1/R_2$.

## What the widget shows {#examples}

- **A 10 mm steel ball pressed on a flat plate with 1 kN:**
  - The contact is a circle 0.640 mm across.
  - The peak pressure is 4.66 GPa.
  - The ball and plate approach by 20.5 µm.
- **A 6205 deep-groove ball bearing, ball on the inner race:**
  - **Geometry:** 7.94 mm balls in a groove of radius 0.52 × the ball diameter (an assumed, typical conformity). The pitch diameter is taken as the mean of bore and outside diameter, 38.5 mm. The race is convex in the rolling direction and concave across it, so the contact is a long, thin ellipse.
  - **Load:** 5 kN radial on the bearing puts about 2.8 kN on the most heavily loaded of its 9 balls, by Stribeck's rule $Q_{\max} \approx 5F_r/Z$ (Oswald et al.): 2.78 kN, rounded to 2.8 kN for the example.
  - **Contact:** an ellipse 3.71 mm × 0.396 mm at $p_0$ = 3.64 GPa.
- **ISO 76 check on the bearing:** the static load rating of a ball bearing (other than a self-aligning one, for which the figure is 4600 MPa) corresponds to 4200 MPa at the centre of the most heavily loaded contact. NSK's catalogue gives the 6205 a static rating of 7.85 kN, with 9 balls of 7.938 mm. By the same rule the most loaded ball then carries 4.36 kN. That gives 4218 MPa here, so the geometry assumed above reproduces the standard's figure to within 0.5 %.
- **The same bearing with a silicon nitride ball:** the stiffer ball gives a smaller ellipse and 4.08 GPa at the same load.
- **A 920 mm wheel on a rail head crowned to 300 mm, 110 kN** (the wheel tread taken as a cylinder, flat across the rail):
  - The contact is 14.8 mm × 11.2 mm, an area of 130 mm².
  - The peak pressure is 1.27 GPa.
  - That carries 11 tonnes on a patch smaller than a coin; TU Delft's railway course compares it to the diameter of a penny.
- **Spur gears at the pitch point, a line contact:** module 3, 20 and 40 teeth, 20° pressure angle, 100 N·m on the pinion.
  - **Geometry:** the tooth flanks there are cylinders of radius $r\sin 20°$ = 10.26 mm and 20.52 mm.
  - **Load:** 3547 N normal over a 30 mm face, or 118 N/mm.
  - **Contact:** a band 0.190 mm wide at $p_0$ = 793 MPa, with $b = \sqrt{4wR/\pi E^*}$ and $p_0 = \sqrt{wE^*/\pi R}$.

## The worst stress is below the surface {#subsurface}

<p class="takeaway">The surface is squeezed from all sides, so its shear stress is modest. The largest shear stress lies a little below the surface: about 0.31 p₀ at depth 0.48a under a circle, and 0.30 p₀ at 0.79b under a line contact (for ν = 0.3). This is where rolling-contact fatigue cracks start.</p>

Directly below the centre the three normal stresses are principal stresses. They are found by adding up Boussinesq's solution for a point load over the pressure distribution. Hertz's pressure makes this exact in closed form for a circle and for a line contact. For the general ellipse the widget does the integral numerically, using Gauss–Legendre quadrature over the ellipse (see [[gauss-quadrature|Gauss quadrature]]). The coordinates are chosen so the square-root edge of the pressure becomes smooth.

- **Inner race of the 6205:** the largest shear stress is 1146 MPa, 0.152 mm below the surface.
- **Rail:** 404 MPa at 3.06 mm depth.

These depths are why bearing steels are through-hardened or case-hardened deeper than the shear peak. They are also why fatigue damage in rolling contacts shows up as flakes (spalls) lifting from below rather than as surface wear.

## Assumptions {#assumptions}

- **Hertz's assumptions:** linear elastic, homogeneous bodies; smooth surfaces; no friction; the contact small compared with the radii and with the bodies themselves.
- **Rolling, not sliding:** with traction the peak stress rises towards the surface, and in sliding contacts it can move up to the surface.
- **Static:** stresses are for a static load. Rolling at speed adds an oil film in lubricated contacts (elastohydrodynamics) that changes the pressure near the edges but not much at the centre.
- **Principal planes aligned:** the principal directions of the two bodies are assumed aligned (true for all the examples). The library also handles an angle between them.
- **Gear example:** one tooth pair carries the full load at the pitch point. Load sharing between pairs, dynamic factors and tip relief, which standard gear ratings include, are ignored.
- **Plasticity:** beyond yield, which starts below the surface near the shear peak, the elastic results stop applying.

## Related {#related}

<ul class="keyline">
<li><b>[[elliptic-integrals|Elliptic integrals]]</b>K and E, by the arithmetic–geometric mean</li>
<li><b>[[gauss-quadrature|Gauss quadrature]]</b>the integration rule used for the stresses below an elliptical contact</li>
</ul>
