---
id: ship-wake
title: "Ship wakes: the 19.47° wedge, wavelength and hull speed"
short: Ship wakes
glyph: wake
type: application
status: checked
domains: [waves, fluids]
group: Water waves
summary: "In deep water a duck and a tanker make a wake with the same opening angle, 19.47° on each side. The waves following directly behind move at the speed of the boat, so their length gives its speed. Fast boats look narrower, because their highest waves lie well inside the wedge."
keywords: [Kelvin wake, ship wake angle, 19.47 degrees, arcsin 1/3, hull speed, Froude number, wave-making resistance, transverse waves, diverging waves, deep water waves, dispersion, boat speed from wake, planing, displacement hull, Mach angle, wake wash]
facets: { equation: [wave] }
relations:
  - { type: uses, target: pearcey-integral, note: "the edge of the wedge is where two saddle points merge (DLMF 36.13)" }
  - { type: uses, target: airy-functions, note: "the wave height across the edge is an Airy function" }
  - { type: analogous-to, target: rainbow, note: "also a bright edge at a fixed angle, for the same reason" }
references:
  - { label: DLMF 36.13, url: "https://dlmf.nist.gov/36.13", kind: dlmf }
  - { label: "Rabaud & Moisy, Ship wakes: Kelvin or Mach angle?, Phys. Rev. Lett. 110, 214503 (2013)", url: "https://arxiv.org/abs/1304.2653", kind: other }
  - { label: "Darmon, Benzaquen & Raphaël, Kelvin wake pattern at large Froude numbers, J. Fluid Mech. 738, R3 (2014)", url: "https://arxiv.org/abs/1309.6751", kind: other }
verification: "Checked in src/numerics/pearcey.test.ts: wave heights behind a moving pressure patch to 10⁻¹¹ against 50-digit integrals; the uniform Airy approximation of DLMF 36.13.8 against the exact point-source integral, with an error that falls with distance; the angle arcsin ⅓; and every number quoted below. The two papers cited find the same law at high speed, an angle proportional to 1/V."
---

::widget{name="ship-wake"}

## Why the angle is always the same {#angle}

<p class="takeaway">Long water waves travel faster than short ones, and the energy of any of them travels at half the speed of its crests. Those two facts alone fix the angle.</p>

A wave that stays in step with a boat of speed $V$ while travelling at an angle $\theta$ to its track must move at $V\cos\theta$. In deep water the wavelength follows from the speed, so there is exactly one wavelength for each direction. But the wave's energy moves at only half the crest speed. Take the waves sent out a time $t$ ago, when the boat was a distance $Vt$ further back. If the energy moved at full speed they would now lie on a circle with that distance as its diameter. At half speed the circle is half as big: its radius is $\tfrac14Vt$ and its centre is $\tfrac34Vt$ behind the boat. All such circles, large and small, fit in a wedge with

$$\sin\varphi_c = \frac{1/4}{3/4} = \frac13, \qquad \varphi_c = 19.47^\circ.$$

Neither the speed nor the size of the boat appears.

- **Inside the wedge** every point receives two sets of waves: *transverse* waves, whose crests run across the track, and *diverging* waves, which spread to the sides.
- **At the edge** the two merge into one with $\theta = 35.3°$, so the crests there make an angle of 54.7° with the track. That is why the edge looks like a row of short, feathered crests.

## The exact pattern {#integral}

For a point moving over the water the surface height is

:::eq dlmf=36.13.1
z(\phi,\rho) = \int_{-\pi/2}^{\pi/2}\cos\Big(\rho\,\frac{\cos(\theta+\phi)}{\cos^2\theta}\Big)d\theta
:::

with $\rho = gr/V^2$, the distance in units of $V^2/g$ ([DLMF 36.13.2](dlmf:36.13.2)). It has two stationary points inside the wedge and none outside. Where they merge the height follows an [[airy-functions|Airy function]] ([DLMF 36.13.8](dlmf:36.13.8)), the simplest of the [[pearcey-integral|coalescing-saddle integrals]]. Along the edge the waves fall off as $r^{-1/3}$, more slowly than the $r^{-1/2}$ inside, so far behind the ship the edge stands out more and more.

## Speed from a photograph {#speed}

<p class="takeaway">Measure the distance between the crests directly behind the boat. The speed follows, with no other information.</p>

$$\lambda = \frac{2\pi V^2}{g}, \qquad V\ [\text{knots}] = 2.43\sqrt{\lambda\ [\text{m}]}.$$

| Boat | Length | Speed | Froude number | Following waves | Hull speed |
|---|---|---|---|---|---|
| Duck | 0.35 m | 1.4 kn | 0.39 | 0.33 m | 1.4 kn |
| Sailing yacht | 10 m | 7 kn | 0.36 | 8.3 m | 7.7 kn |
| Container ship | 300 m | 22 kn | 0.21 | 82 m | 42 kn |
| Fast ferry | 40 m | 35 kn | 0.91 | 208 m | 15.4 kn |
| Speedboat | 6 m | 30 kn | 2.0 | 153 m | 5.9 kn |

**Hull speed** is where the following wave becomes as long as the boat, $V = \sqrt{gL/2\pi}$, at a Froude number $V/\sqrt{gL} = 0.40$. Beyond it the boat sits in the trough of its own wave with its bow uphill, and resistance climbs steeply. Heavy boats rarely exceed it. Light ones climb over the wave and plane.

## Why fast boats have narrow wakes {#fast}

<p class="takeaway">A hull is best at making waves about as long as itself. At high speed the waves that belong at 19.47° are far longer than that, so the highest waves are shorter ones, which lie closer to the track.</p>

Pictures from the air show wakes much narrower than 19.47° behind fast boats. The waves at the wedge's edge are still there but are faint. In this page's model, a smooth pressure patch about as long as the hull, the highest waves ten wavelengths behind the boat are at these angles, to about half a degree:

| Froude number | 1 | 1.5 | 2 | 3 |
|---|---|---|---|---|
| Highest waves at | 17.5° | 9.5° | 7° | 4.5° |

The first is still the edge of the wedge: at that distance the crest of its Airy function lies about 2° inside 19.47°. From a Froude number of about 1.5 the angle falls roughly in proportion to $1/V$, as behind a supersonic aircraft. The measured wakes in the first paper cited start to narrow earlier, near 0.5. The exact values depend on the shape of the hull and on the distance.

## Assumptions and range {#range}

- **Deep water:** deeper than about half the wavelength of the following waves. In shallow water the wedge opens, up to a full right angle at $V = \sqrt{g\times\text{depth}}$.
- **Small waves**, no breaking, no wind.
- **Straight course at steady speed.** The picture starts at the middle of the hull, but close to it the shape of the boat matters and there is a local hollow that is not drawn. Trust the pattern from a boat length or two behind the stern.
- **The hull is a smooth patch of pressure**, with no separate bow and stern waves. The interference between those two is what makes resistance rise and fall with speed for real ships.
- **The white turbulent streak** directly behind a ship is stirred-up water and foam. It is not part of this pattern.

## Related {#related}

<ul class="keyline">
<li><b>[[pearcey-integral|Integrals with coalescing saddles]]</b>the family that describes such edges</li>
<li><b>[[rainbow|The rainbow]]</b>the same mathematics in light</li>
<li><b>[[airy-functions|Airy functions]]</b>the height of the waves across the edge</li>
</ul>
