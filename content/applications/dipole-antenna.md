---
id: dipole-antenna
title: "Dipole antenna: why 73 ohms, and how long to cut it"
short: Dipole antenna
glyph: dipole
type: application
status: checked
domains: [electrical, waves]
group: Antennas
summary: "The textbook answer for a thin wire half a wavelength long, fed in the middle, is 73 ohms in series with 42 ohms of inductive reactance. Cut it 3 to 5 % short and the reactance disappears. Resistance, reactance and gain for any length come from the sine and cosine integrals."
keywords: [dipole antenna, half-wave dipole, 73 ohms, radiation resistance, input impedance, feedpoint impedance, antenna length, resonant length, velocity factor, SWR, standing wave ratio, mismatch loss, antenna gain, dBi, 2.15 dBi, induced EMF method, short dipole, ham radio, 2 metre band, FM antenna]
facets: { equation: [wave], geometry: [wire] }
relations:
  - { type: uses, target: sine-cosine-integrals, note: "R = (η/4π) Cin(2π) and X = (η/4π) Si(2π) for a half wave" }
  - { type: analogous-to, target: piston-radiation, note: "a source comparable with the wavelength, in sound" }
  - { type: analogous-to, target: current-loop-field, note: "the field of a loop of wire at low frequency" }
references:
  - { label: DLMF 6.2.12, url: "https://dlmf.nist.gov/6.2", kind: dlmf }
  - { label: DLMF 6.17, url: "https://dlmf.nist.gov/6.17", kind: dlmf }
  - { label: "Wikipedia: Dipole antenna (73.1 Ω and the gain 4/Cin(2π) by the induced-EMF method)", url: "https://en.wikipedia.org/wiki/Dipole_antenna", kind: other }
verification: "Checked in src/numerics/sici.test.ts: resistance and directivity to 10⁻¹² against direct integration of the radiated power over all directions; resistance and reactance against a field integral along the wire with the exact distance (thin wire, 0.01 Ω at half a wave); the short-dipole limits; the resonant lengths; and every number quoted below. The column \"true current\" was computed outside this site with NEC-2, and agrees with a separate solution of Hallén's equation within 3 Ω for the half-wave rods."
---

::widget{name="dipole"}

## The model {#model}

<p class="takeaway">Assume that the current along the wire is a standing wave: zero at the ends, and a sine curve from each end to the middle. Everything else follows by integration.</p>

A straight wire of total length $\ell$ is fed at its centre. The current is taken as $I(z) = I_m\sin k(\tfrac12\ell - |z|)$ with $k = 2\pi/\lambda$. Two questions then have exact answers.

- **How much power leaves?** Adding up the radiation in all directions gives the *radiation resistance*. For half a wavelength it is

$$R = \frac{\eta_0}{4\pi}\operatorname{Cin}(2\pi) = 29.98\ \Omega \times 2.4377 = 73.1\ \Omega,$$

with the [[sine-cosine-integrals|cosine integral]] Cin ([DLMF 6.2.12](dlmf:6.2.12)) and $\eta_0 = 376.7$ Ω, the impedance of free space.

- **How much energy sloshes back and forth?** Multiplying the wire's own electric field by the current along it (the "induced EMF method") gives the *reactance*, $X = \frac{\eta_0}{4\pi}\operatorname{Si}(2\pi) = 42.5\ \Omega$ for the half wave. For other lengths there are extra terms that depend on the wire radius.

## Cutting it to length {#length}

<p class="takeaway">A transmitter wants to see a plain resistance. Shorten the half-wave wire a little and the reactance falls to zero. The thicker the wire, the more you cut.</p>

| Antenna | This model | True current |
|---|---|---|
| 145 MHz, exactly half a wave: 1.034 m, 3 mm rod, 50 Ω cable | 73.1 + j42.7 Ω<br>ratio 2.19 | 84 + j48 Ω<br>ratio 2.4 |
| Same, cut to 0.98 m | 62.7 − j9.7 Ω<br>ratio 1.33 | 71 − j4 Ω<br>ratio 1.4 |
| Same, cut to resonance | 64.5 Ω at 0.990 m<br>ratio 1.29 | 72 Ω at 0.984 m<br>ratio 1.4 |
| 98 MHz radio, 1.45 m of 10 mm tube, 75 Ω cable | 62.7 − j1.7 Ω<br>ratio 1.20 | 74 + j6 Ω<br>ratio 1.1 |
| 14.2 MHz, 2 m of 3 mm wire (0.095 λ), 50 Ω cable | 1.8 − j2150 Ω<br>ratio over 50 000 | 1.7 − j2150 Ω<br>ratio over 50 000 |

"Ratio" is the standing-wave ratio on the cable.

- **"True current"** is a full numerical solution (the public program NEC-2), which finds the current instead of assuming it. The assumed sine gives the resonant length within 1 % but a resistance that is 10 to 15 % too low near half a wave. Use this page to see how things depend on length, and a program like that one for the last ten ohms.
- **What a mismatch costs:** a ratio of 2.2 loses 0.65 dB, a ratio of 1.4 only 0.1 dB, and the short wire 41 dB.
- **The usual rule** of length in metres = 143/frequency in MHz is 0.477 λ, the resonance of a fairly thick wire. Thin wires at low frequency resonate nearer 0.486 λ.
- **Short antennas are hard to feed, not deaf.** The 2 m wire at 14.2 MHz has nearly the same directional gain as a half wave (1.8 against 2.15 dBi). But its 1.8 Ω is buried under 2150 Ω of capacitance. Without a matching coil almost nothing gets in, and with one, the coil's own resistance wastes a good part of the power.

## Gain and pattern {#gain}

<p class="takeaway">A half-wave dipole sends 1.64 times the average power in its best direction, broadside to the wire, and none off its ends.</p>

- **Gain:** $D = 4/\operatorname{Cin}(2\pi) = 1.641$, or 2.15 dBi. Antenna data in "dBd" are relative to this, so 0 dBd = 2.15 dBi.
- **Longer is sharper**, up to 1¼ wavelengths, where the broadside gain reaches 5.2 dBi. Beyond that the main beam splits and the side lobes take over.
- **A quarter-wave whip on a large metal plate** is half of a dipole and its mirror image: half the impedance, 36.5 + j21 Ω, and 3 dB more gain.

## Assumptions and range {#range}

- **Thin wire:** radius well below a thousandth of a wavelength. The page says so when a tube is thicker.
- **Assumed current:** near half a wavelength the true resistance is 11 to 18 % higher, and at 0.6 λ 26 % higher. Beyond that the figures are rough. Near a full wavelength the assumed current is zero at the feed point, so the formula gives an infinite resistance. Real full-wave dipoles show several hundred ohms to a few thousand, depending on thickness.
- **Free space.** Ground, masts and a hand nearby change the impedance by tens of ohms. Half a wavelength of clearance is a good start.
- **No losses.** Copper resistance matters only for short antennas.
- **Balanced feed:** coax connected directly makes the outside of the cable part of the antenna. A balun stops that.

## Related {#related}

<ul class="keyline">
<li><b>[[sine-cosine-integrals|Sine and cosine integrals]]</b>the functions behind 73 and 42.5</li>
<li><b>[[skin-effect|Skin effect]]</b>why only the surface of the wire carries the current, and what resistance that gives</li>
<li><b>[[piston-radiation|Loudspeaker cone]]</b>the same questions in sound: how much is radiated, and in which direction</li>
</ul>
