---
id: sun-synchronous-orbit
title: Sun-synchronous orbits and Earth's bulge (J₂)
short: Sun-synchronous orbit
glyph: orbit
type: application
status: checked
domains: [dynamics]
group: Orbits and spaceflight
summary: "Why Earth-observation satellites fly at about 98°, slightly retrograde. Earth's equatorial bulge is the P₂ term of its gravity field; it turns every orbit plane by a few degrees a day, and the right inclination makes it turn once a year, keeping pace with the Sun so every pass crosses at the same local time of day."
keywords: [Sun-synchronous orbit, SSO, nodal precession, J2, oblateness, Earth's bulge, geopotential, zonal harmonics, Legendre polynomial P2, inclination, RAAN drift, local time of ascending node, LTAN, Landsat, Sentinel-2, critical inclination, Molniya, apsidal precession]
facets: { equation: [algebraic], geometry: [sphere] }
relations:
  - { type: uses, target: legendre-polynomials, note: "the bulge is the P₂(sin φ) term of Earth's gravity" }
references:
  - { label: "NASA GSFC Navigation and Mission Design Branch, GDC Orbit Primer (2018): nodal precession and Sun-synchronous orbits", url: "https://science.nasa.gov/wp-content/uploads/2023/05/GDC_OrbitPrimer.pdf", kind: other }
  - { label: "IAG (1999), parameters of common relevance: J₂ = 1082 626.7 × 10⁻⁹ (tide-free)", url: "https://iag.dgfi.tum.de/media/archives/Travaux_99/sc3.htm", kind: other }
  - { label: "Wikipedia: Nodal precession (worked example: 800 km, 56°)", url: "https://en.wikipedia.org/wiki/Nodal_precession", kind: wikipedia }
  - { label: "NASA Science: Landsat 8 quick facts (705 km, 98.2°)", url: "https://science.nasa.gov/mission/landsat-8", kind: other }
  - { label: "ESA Sentinel Online: Sentinel-2 mission orbit (786 km mean altitude, 98.62°, 10:30 descending node)", url: "https://sentinel.esa.int/web/sentinel/missions/sentinel-2/satellite-description/orbit", kind: other }
  - { label: "SatCat: Sentinel-2A (NORAD 40697) current mean elements, 98.56°", url: "https://www.satcat.com/sats/40697", kind: other }
  - { label: DLMF 18.12.11, url: "https://dlmf.nist.gov/18.12", kind: dlmf }
verification: "The secular rates are checked independently by integrating the equations of motion in the J₂ gravity field directly (RK4, 15 orbits) at 705 km and 98.2°, 800 km and 56°, and 420 km and 51.64°: the node drift agrees within 0.5 % (the integration starts from osculating, not mean, elements). The acceleration is checked as minus the gradient of the P₂ potential. The inclinations, rates, limits and periods quoted below are tested in src/numerics/legendre.test.ts."
---

::widget{name="sun-sync"}

## Earth's bulge in Legendre polynomials {#j2}

<p class="takeaway">Earth's equatorial radius is about 21 km larger than its polar radius. In its gravity field that shows up as a P₂ term, and the extra pull of the bulge tries to tilt every orbit towards the equator.</p>

Outside Earth the gravitational potential obeys Laplace's equation, so it expands in [[legendre-polynomials|Legendre polynomials]] of the sine of the latitude $\varphi$:

$$U = -\frac{\mu}{r}\left[1 - J_2\left(\frac{R}{r}\right)^2 P_2(\sin\varphi) - J_3\left(\frac{R}{r}\right)^3 P_3(\sin\varphi) - \dots\right], \qquad P_2(s) = \tfrac12(3s^2 - 1).$$

The terms come straight from the generating function ([DLMF 18.12.11](dlmf:18.12.11)) applied to the mass of the Earth. $\mu = 398\,600.4418$ km³/s², $R = 6378.137$ km, and $J_2 = 1.0826267 \times 10^{-3}$ (IAG). The next coefficient, $J_3 \approx -2.5 \times 10^{-6}$, is several hundred times smaller. As a satellite passes over the bulge, between the equator and high latitudes, the bulge pulls it towards the equatorial plane. Like a torque on a gyroscope, this does not tip the orbit: it makes the orbit plane precess about Earth's axis.

## The drift {#precession}

<p class="takeaway">Averaged over an orbit, the plane turns at a steady rate that depends on the orbit's size and inclination: westward for ordinary prograde orbits, eastward for retrograde ones, and not at all for an exactly polar orbit.</p>

To first order in $J_2$, with $n = \sqrt{\mu/a^3}$ and $p = a(1 - e^2)$, the node and the perigee drift as (NASA GDC Orbit Primer)

$$\frac{d\Omega}{dt} = -\frac32\,n J_2\left(\frac{R}{p}\right)^2\cos i, \qquad \frac{d\omega}{dt} = \frac34\,n J_2\left(\frac{R}{p}\right)^2(5\cos^2 i - 1).$$

- **The ISS** (about 420 km, 51.64°): its plane turns about 4.95° westward a day.
- **800 km at 56°:** −3.68° a day. Wikipedia's worked example gets −3.683°, with slightly different constants.
- **The critical inclination** $5\cos^2 i = 1$, i = 63.43° (or 116.57°), stops the perigee turning. Molniya orbits use it, so that their high apogee stays over the northern hemisphere.

## Sun-synchronous {#sso}

<p class="takeaway">Earth goes round the Sun once a year, so the direction of the Sun turns 0.9856° a day. Make the orbit plane turn at the same rate, eastward, and it keeps the same angle to the Sun all year. That needs cos i < 0: a slightly retrograde orbit.</p>

Setting $d\Omega/dt = 360°$ per tropical year, about 0.9856° a day, gives

$$\cos i = -\frac{2\pi/\text{year}}{\tfrac32\,n J_2 (R/a)^2}.$$

- **At 705 km** this gives $i = 98.21°$; Landsat 8 flies at 705 km and 98.2°, with an orbit of 98.9 minutes.
- **Lower orbits** need less tilt (97.40° at 500 km) and higher ones more (99.48° at 1000 km).
- **Above 5974 km** no inclination works, because $J_2$'s effect has weakened too much even for $i = 180°$.
- **Sentinel-2** is quoted by ESA at a mean altitude of 786 km and 98.62°. A circular orbit at 786 km gives 98.54° here. The satellite's own published mean elements (its two-line element set, December 2026) give 98.56° at 785–787 km, within 0.02° of this model. ESA's nominal figure probably uses a different element definition, such as osculating rather than mean elements.

So the satellite crosses the equator at the same local solar times all year: on every descending (daylight) pass at 10:30 in the morning for Sentinel-2 and 10:12 for Landsat 8 (the widget starts every orbit at 10:30), and twelve hours later on the ascending pass over the night side. Images of one place are therefore always taken at nearly the same time of day, which is what makes time series comparable. The seasons still change the lighting: at 10:30 at latitude 45° N the Sun stands 62° high in June, 41° at the equinoxes and 18° in December. The widget's lower chart shows the local time of the descending node over a year: flat for a Sun-synchronous orbit, drifting by hours for any other.

## Assumptions {#limits}

<ul class="keyline">
<li><b>J₂ only, first order</b>secular rates averaged over an orbit; J₃, J₄ and the short-period wobble are left out. Against a direct integration of the motion the drift agrees within 0.5 %, mostly because that integration starts from instantaneous (osculating) elements rather than mean ones</li>
<li><b>Mean elements</b>the formulas take orbit-averaged a and i; an instantaneous a, from GPS say, can differ by up to about 10 km, worth a few hundredths of a degree in the Sun-synchronous inclination</li>
<li><b>Circular orbits in the widget</b>the formulas include e through p = a(1 − e²), but the widget sets e = 0</li>
<li><b>No other forces</b>drag lowers the orbit and so changes the drift; the Sun and Moon also tilt the plane slowly. Operators trim with small burns to hold the local time</li>
</ul>
