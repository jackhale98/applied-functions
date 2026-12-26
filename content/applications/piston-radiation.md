---
id: piston-radiation
title: "Sound from a loudspeaker or sonar: the piston in a baffle"
short: Piston radiation (loudspeakers, sonar)
glyph: piston
type: application
status: checked
domains: [waves, dynamics]
group: Acoustics
summary: "A loudspeaker cone, a sonar transducer and a car's parking sensor are all, to a first approximation, a flat piston in a wall. The air or water pushes back on the piston with a resistance (the sound it radiates) and a reactance (mass it has to carry). The reactance is a Struve function. The same model gives the beam: a woofer is nearly omnidirectional at 100 Hz and beams at 3 kHz."
keywords: [loudspeaker, woofer, tweeter, sonar, ultrasonic transducer, parking sensor, baffled piston, rigid piston, radiation impedance, radiation resistance, radiation reactance, radiation mass, air load, ka, beam width, directivity, directivity index, beam pattern, sound pressure level, SPL, source level, sound power, Rayleigh distance, far field, Struve function, H1]
facets: { equation: [wave], geometry: [disc] }
relations:
  - { type: uses, target: struve-functions, note: "the radiation reactance is 2H₁(2ka)/2ka" }
  - { type: uses, target: bessel-j, note: "the radiation resistance 1 − 2J₁(2ka)/2ka and the beam pattern 2J₁(u)/u" }
references:
  - { label: DLMF 11.2.1, url: "https://dlmf.nist.gov/11.2", kind: dlmf }
  - { label: "Aarts & Janssen, Approximation of the Struve function H₁ occurring in impedance calculations, J. Acoust. Soc. Am. 113, 2635 (2003): the piston impedance (written for e^(−iωt)) and the low- and high-ka limits of X₁", url: "https://nuhagphp.univie.ac.at/janssen/data/p124.pdf", kind: other }
  - { label: "COMSOL Application Gallery, Baffled Piston Radiation: the analytic on-axis pressure, beam pattern and radiated power checked against a full simulation", url: "https://doc.comsol.com/6.4/doc/com.comsol.help.models.aco.baffled_piston_radiation/models.aco.baffled_piston_radiation.pdf", kind: other }
verification: "Checked in src/numerics/struve.test.ts: R₁ and X₁ against 40-digit mpmath for ka from 0.001 to 100; the low- and high-ka limits; the radiation mass 8ρa³/3; the −3 dB and −6 dB points of 2J₁(u)/u against mpmath roots; the radiated power from the impedance equals the far-field intensity integrated over the half-space (to 5 digits, four values of ka); and every number in the examples below."
---

::widget{name="piston"}

## The piston model {#model}

<p class="takeaway">Push a disc back and forth in a wall and the fluid in front pushes back. Part of that force is in phase with the velocity and carries sound away; the rest is in phase with the acceleration, as if the disc carried extra mass. Both depend only on ka, the disc's circumference in wavelengths.</p>

A rigid disc of radius $a$ in an infinite rigid wall moves with velocity $v\cos\omega t$ into a fluid of density $\rho$ and sound speed $c$, with $k = \omega/c$. Rayleigh's solution for the force on the disc divided by its velocity, the mechanical radiation impedance, is

$$Z = \rho c\,\pi a^2\,\big[R_1(2ka) + jX_1(2ka)\big], \qquad R_1(x) = 1 - \frac{2J_1(x)}{x}, \qquad X_1(x) = \frac{2\mathbf{H}_1(x)}{x},$$

with time dependence $e^{j\omega t}$, so a positive reactance is mass-like. (With $e^{-i\omega t}$, as in much of the physics literature, the sign of the $X_1$ term flips.) $J_1$ is the [[bessel-j|Bessel function]] and $\mathbf{H}_1$ the [[struve-functions|Struve function]] ([DLMF 11.2.1](dlmf:11.2.1)).

- **Radiation resistance** $\rho c\pi a^2 R_1$: the radiated sound power is $\tfrac12\rho c\pi a^2 R_1 v^2$.
- **Radiation mass** $\rho c\pi a^2 X_1/\omega$: fluid that moves with the disc without radiating.

## Small and large pistons {#limits}

<p class="takeaway">Small ka: almost all of the load is mass, the radiated power grows as frequency squared, and the sound goes everywhere. Large ka: the load is ρc per unit area, like a plane wave, and the sound goes forward in a beam.</p>

**ka ≪ 1 (a woofer at low frequency).**

- **Resistance:** $R_1 \approx (ka)^2/2$, so a disc moving at a given velocity radiates less and less as the frequency falls.
- **Mass:** $X_1 \approx 8ka/3\pi$, an added mass of $8\rho a^3/3$ on the radiating side.
- **Why a woofer is flat:** the on-axis pressure in the far field is $p = \rho c k a^2 v/2r = \rho a^2(\omega v)/2r$, proportional to the cone's *acceleration*. Above its resonance a speaker cone is mass-controlled, so a constant force gives a constant acceleration, and the response is flat.

**ka ≫ 1 (a sonar or ultrasonic transducer).**

- **Resistance:** $R_1 \to 1$, the impedance of a plane wave.
- **Reactance:** $X_1 \approx 2/(\pi ka)$ and fading, because $\mathbf{H}_1(x) \to 2/\pi$.
- **Beam:** the far-field pressure falls off the axis as $2J_1(u)/u$ with $u = ka\sin\theta$. It is down 6 dB at $u = 2.215$ and 3 dB at $u = 1.616$, so the −6 dB half-angle is $\arcsin(2.215/ka)$. Below ka = 2.215 there is no −6 dB point at all.

The reactance peaks at $X_1 = 0.693$ near $ka = 1.32$, between the two regimes.

## Examples {#examples}

| | a | f | ka | −6 dB beam | Level on axis at 1 m |
|---|---|---|---|---|---|
| 6.5-inch woofer, ±1 mm | 65 mm | 100 Hz | 0.119 | fills the half-space | 91.0 dB re 20 µPa |
| Same woofer | 65 mm | 3 kHz | 3.57 | ±38.4° | (directivity index 11.1 dB) |
| 25 mm dome tweeter | 12.5 mm | 10 kHz | 2.29 | ±75.5° | |
| Parking sensor (air) | 7 mm | 40 kHz | 5.13 | ±25.6° | |
| Sonar transducer (water), ±0.1 µm | 50 mm | 50 kHz | 10.6 | ±12.1° | 198.8 dB re 1 µPa |

- **The woofer at 100 Hz:** $R_1$ is only 0.0071, so the air load is almost all mass: 0.88 g on the front, about the $8\rho a^3/3$ of the low-frequency limit. It radiates 7.6 mW. The same cone at 3 kHz concentrates its sound forward. This is why a two-way speaker crosses over to a small tweeter at a few kHz.
- **The sonar:** at ka = 10.6 its directivity index is 20.6 dB. A displacement of only 0.1 µm radiates 5.6 W into fresh water, helped by water's $\rho c$, about 3600 times that of air (seawater, ρ = 1025 kg/m³ and c = 1500 m/s, gives 199.0 dB and 5.9 W). Underwater levels are quoted against 1 µPa, not 20 µPa: the same pressure reads 26 dB higher.

## Assumptions {#assumptions}

- **Rigid, flat piston:** real cones and domes are curved, and above a few kHz a cone stops moving as one piece (break-up). A dome is not flat.
- **Infinite baffle:** a speaker in a box smaller than the wavelength radiates into the whole space, not half of it. This gives up to 6 dB less on axis at low frequency (the baffle step).
- **Far field:** the pressure formulas hold beyond about the larger of $\pi a^2/\lambda$ (the Rayleigh distance) and three radii; at small ka the second is the larger. Closer in, the pressure on axis has nulls and peaks, and the levels quoted are far-field values referred back to 1 m.
- **Linear acoustics, one piston:** no coupling to neighbouring pistons in an array, and no non-linear effects at very high levels.

## Related {#related}

<ul class="keyline">
<li><b>[[struve-functions|Struve functions]]</b>the reactance, and how to compute H₁ without cancellation</li>
<li><b>[[bessel-j|Bessel functions J]]</b>the resistance and the beam pattern</li>
<li><b>[[knife-edge-diffraction|Knife-edge diffraction]]</b>the same wave physics at an edge instead of an aperture</li>
<li><b>[[dipole-antenna|Dipole antenna]]</b>the radio counterpart: a feed impedance with a resistance that radiates and a reactance that does not</li>
</ul>
