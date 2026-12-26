---
id: laser-beam
title: "Laser beams: spot size, divergence, focus and safety"
short: Laser beams
glyph: laser-beam
type: application
status: checked
domains: [waves]
group: Optics
summary: "A laser beam is never parallel. A pointer that leaves at 1 mm across is 8 cm across after 100 m. The width along the beam is a simple square root. The pattern across it is a Hermite polynomial times a Gaussian, and the two together give intensity, focus size and what passes a hole."
keywords: [Gaussian beam, laser beam divergence, beam waist, spot size, Rayleigh length, Rayleigh range, depth of focus, M squared, M², beam quality, TEM00, TEM10, Hermite–Gauss mode, 1/e² radius, focus spot diameter, laser cutting, lidar, optical link, collimated beam, aperture clipping]
facets: { equation: [wave] }
relations:
  - { type: uses, target: hermite-polynomials, note: "TEMₘₙ is a Hermite function across times another up" }
  - { type: analogous-to, target: knife-edge-diffraction, note: "the other limit of diffraction, a sharp edge instead of a smooth beam" }
  - { type: analogous-to, target: heat-equation, note: "the beam obeys a diffusion equation with an imaginary diffusivity" }
references:
  - { label: DLMF 18.3, url: "https://dlmf.nist.gov/18.3", kind: dlmf }
  - { label: "Wikipedia: Gaussian beam (width, Rayleigh length, M²)", url: "https://en.wikipedia.org/wiki/Gaussian_beam", kind: other }
verification: "Checked in src/numerics/hermite.test.ts: each mode carries unit power and has second-moment radius w√(2m + 1); peak intensity 2P/(πw²); 86.5 % through a hole of radius w; higher modes through a round hole against a closed form; the lens formula; and every number quoted below."
---

::widget{name="laser-beam"}

## Width along the beam {#width}

<p class="takeaway">A beam is narrowest at its waist. It stays about that wide for one Rayleigh length and then spreads as a cone. A thin beam spreads fast, a wide one slowly.</p>

With waist radius $w_0$ (where the intensity is $1/e^2$ = 13.5 % of the centre) and wavelength $\lambda$,

$$w(z) = w_0\sqrt{1 + (z/z_R)^2}, \qquad z_R = \frac{\pi w_0^2}{\lambda}, \qquad \text{far-field half-angle } \frac{\lambda}{\pi w_0}.$$

- **At the Rayleigh length** $z_R$ the area has doubled.
- **The waist cannot be both small and long.** Half the width means twice the angle, and a quarter of the Rayleigh length.

| Beam | Rayleigh length | Where | Diameter there |
|---|---|---|---|
| Helium–neon, 632.8 nm, 0.8 mm waist diameter | 0.79 m | 10 m | 10.1 mm |
| Red pointer, 650 nm, 1 mm | 1.21 m | 100 m | 83 mm |
| Fibre laser, 1070 nm, 10 mm, 2 kW | 73 m | 0.5 m | 10.0 mm |
| Optical link, 1550 nm, 100 mm | 5.1 km | 4000 km | 79 m |

## Focusing it {#focus}

<p class="takeaway">To get a small spot, fill the lens. The spot diameter is about 1.27 λ times the focal length over the beam diameter.</p>

A lens turns the beam's angle into a spot of radius $\lambda f/(\pi w)$ when the lens is much shorter in focal length than the beam's Rayleigh length. The 2 kW fibre laser with a 10 mm beam and a 150 mm lens makes a spot 20 µm across with 1.2 GW/cm² at its centre, if the beam is perfect ($M^2 = 1$, see below). A cutting laser with $M^2 = 10$ makes a spot ten times as wide with a hundredth of the intensity. The price of a small spot is depth: it is sharp for only ±0.31 mm, so the height of the cutting head matters.

If the lens is smaller than the beam, its edge sets the spot instead: about 1.6 λ times the focal length over the lens diameter, and the light that misses the lens is lost. The page works this out when it happens.

## Patterns across the beam {#modes}

<p class="takeaway">The simplest beam is a bell curve. A laser can also run in patterns of several spots. Each is a Hermite polynomial times that bell curve, and it keeps its pattern at every distance.</p>

The brightness of mode TEMₘₙ is $\psi_m^2(\sqrt2x/w)\,\psi_n^2(\sqrt2y/w)$, with the [[hermite-polynomials|Hermite functions]] ψ. It has $m$ dark lines one way and $n$ the other.

- **Why the pattern lasts:** travelling a long way takes a Fourier transform of the light, and a Hermite function is its own Fourier transform.
- **Beam quality:** a mode of order $m$ is wider than the fundamental by $\sqrt{2m+1}$ at the waist and spreads faster by the same factor. The product is $M^2 = 2m+1$ times worse than a perfect beam. Data sheets quote this number for any beam. $M^2 = 1$ is the limit.

## Intensity and safety {#safety}

<p class="takeaway">The centre of a clean beam is twice as bright as power divided by the area π w².</p>

- **Peak:** $I_0 = 2P/(\pi w^2)$. A 5 mW HeNe laser has 0.0125 W/cm² at 10 m.
- **Through a hole of radius $a$:** the fraction $1 - e^{-2a^2/w^2}$ passes. A hole as wide as the beam ($a = w$) stops 13.5 %. Use $a = 1.5w$ to lose only 1.1 %.
- **Eye safety:** from 400 to 1400 nm, light that the eye focuses, compare the power through a 7 mm hole (a wide pupil) with the limit for your wavelength and exposure time in the standard, IEC 60825-1. Outside that range the standard uses smaller holes. This page does not classify lasers.

## Assumptions and range {#range}

- **Small angles** (paraxial): half-angles up to about 20°. A tighter focus is somewhat larger than given here.
- **A single clean mode.** Most real beams are mixtures. Multiply the angle, and the size of a focused spot, by the data sheet's $M^2$.
- **Thin, perfect lenses.**
- **Still, clear air.** Over kilometres near the ground, turbulence spreads a beam wider than a few centimetres more than diffraction does.
- **Laser diodes** are elliptical: they spread faster along one axis than the other. Use the page once for each.

## Related {#related}

<ul class="keyline">
<li><b>[[hermite-polynomials|Hermite polynomials]]</b>why the pattern keeps its shape</li>
<li><b>[[knife-edge-diffraction|Diffraction at an edge]]</b>what happens if a sharp edge cuts into the beam</li>
<li><b>[[piston-radiation|Loudspeaker directivity]]</b>beam width against size and wavelength, for sound</li>
</ul>
