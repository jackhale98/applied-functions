---
id: thermal-radiation-bands
title: "Thermal cameras, pyrometers and lamps: radiation inside a wavelength band"
short: Thermal radiation in a band
glyph: planck
type: application
status: checked
domains: [thermal]
group: Convection and radiation
summary: "An infrared camera sees only a slice of the spectrum. The share of a black body's radiation inside that slice is a combination of polylogarithms. It explains why cameras for people work at 8–14 µm, why a filament lamp turns only 8 % of its radiation into light, and why a pyrometer for steel should use the shortest wavelength it can."
keywords: [black body, blackbody radiation, Planck's law, Wien's displacement law, Stefan–Boltzmann, band emission, blackbody radiation function, fraction of emissive power, infrared camera, thermography, thermal camera, LWIR, MWIR, pyrometer, emissivity error, incandescent lamp efficiency, sunlight spectrum, radiation heat loss]
facets: { equation: [algebraic], geometry: [half-space] }
relations:
  - { type: uses, target: polylogarithm, note: "the fraction below a wavelength is a sum of Li₁ to Li₄; the total uses ζ(4)" }
  - { type: uses, target: lambert-w, note: "Wien's constant: x = 5 + W₀(−5e⁻⁵) = 4.965" }
references:
  - { label: DLMF 25.12.10, url: "https://dlmf.nist.gov/25.12", kind: dlmf }
  - { label: DLMF 4.13.1, url: "https://dlmf.nist.gov/4.13", kind: dlmf }
  - { label: "Lienhard & Lienhard, A Heat Transfer Textbook (free online), radiation chapters", url: "https://ahtt.mit.edu/", kind: other }
verification: "Checked in src/numerics/polylog.test.ts: band fractions for λT from 300 to 200 000 µm·K against 50-digit mpmath, both the share below and the share above; the same fractions against direct integration of Planck's law; σ, Wien's constant and the first and second radiation constants from the exact SI values; the change of signal per kelvin against a finite difference; and every number quoted below."
---

::widget{name="radiation-bands"}

## How much falls in the band {#fraction}

<p class="takeaway">The share of a black body's radiation below a wavelength λ depends only on the product λT. One curve covers a warm hand and the sun.</p>

Planck's law gives the power emitted per unit area and wavelength:

$$M_\lambda = \frac{2\pi hc^2}{\lambda^5\,(e^{x} - 1)}, \qquad x = \frac{hc}{\lambda kT} = \frac{14388\ \mu\mathrm{m\,K}}{\lambda T}.$$

Integrating it over all wavelengths gives $\sigma T^4$. Integrating only up to $\lambda$ gives $F(\lambda T)\,\sigma T^4$, where expanding $1/(e^x - 1)$ as a geometric series and integrating term by term gives

$$F(\lambda T) = \frac{15}{\pi^4}\Big[x^3\operatorname{Li}_1(e^{-x}) + 3x^2\operatorname{Li}_2(e^{-x}) + 6x\operatorname{Li}_3(e^{-x}) + 6\operatorname{Li}_4(e^{-x})\Big]$$

with [[polylogarithm|polylogarithms]] $\operatorname{Li}_s$ ([DLMF 25.12.10](dlmf:25.12.10)). This is the "blackbody radiation function" that heat-transfer books print as a table. The share in a band is the difference of two values. For small $x$ (long wavelengths) both values are close to 1 and subtracting them would lose digits, so the page finds the share *above* each wavelength instead, from a power series.

- **The peak:** $\lambda_{max}T = 2898$ µm·K. The constant comes from $x = 5 + W_0(-5e^{-5}) = 4.965$, a use of the [[lambert-w|Lambert W function]] ([DLMF 4.13.1](dlmf:4.13.1)).
- **One quarter** of the radiation lies below the peak wavelength and three quarters above, at any temperature.

## Examples {#examples}

| Source | Band | Share in the band | In the band, black | Signal change per K |
|---|---|---|---|---|
| Wall or skin, 303 K (30 °C) | 8–14 µm | 37.8 % | 181 W/m² | 1.50 % |
| Same | 3–5 µm | 1.37 % | 6.53 W/m² | 3.56 % |
| Engine part, 673 K (400 °C) | 3–5 µm | 28.5 % | 3310 W/m² | 0.81 % |
| Filament lamp, 2700 K | visible, 0.38–0.78 µm | 8.4 % | 252 kW/m² | 0.31 % |
| Sun, 5772 K | visible | 46.5 % | 29.3 MW/m² | 0.08 % |

- **Cameras for buildings and people use 8–14 µm:** there is 28 times more signal there than at 3–5 µm, and the air is clear. The 3–5 µm band has the larger *relative* change per kelvin, but needs a cooled detector to use so little light.
- **Lamps:** 92 % of a filament's radiation is outside the visible band, nearly all of it infrared.

## Emissivity and the right wavelength {#emissivity}

<p class="takeaway">An instrument that is told the wrong emissivity reads the wrong temperature. The shorter the wavelength, the smaller the mistake.</p>

A surface with emissivity $\varepsilon$ sends the detector $\varepsilon M(T) + (1-\varepsilon)M(T_s)$: its own radiation plus a reflection of the surroundings at $T_s$. The instrument inverts this with the value you set. For steel at 1200 °C with a true emissivity of 0.7 and a setting of 0.9:

- **a 0.9 µm pyrometer** reads 34 K low;
- **an 8–14 µm instrument** reads 207 K low.

At short wavelengths the signal climbs very steeply with temperature, as $e^{-hc/\lambda kT}$, so a signal 22 % too weak is explained by a temperature 2 % lower. In the 8–14 µm band at this temperature the signal grows only as $T^{1.6}$, and the same 22 % becomes 14 % of the absolute temperature. (At still longer wavelengths the signal is simply proportional to $T$.) The limit is having enough light: at 30 °C there is none to speak of at 0.9 µm.

**Shiny metal at room temperature is the worst case.** Bare aluminium at 80 °C with emissivity 0.2, read by a camera set to 0.95 in a 20 °C room, shows 35 °C. The camera is mostly seeing the room's reflection. A patch of matt tape or paint fixes it.

## Assumptions and range {#range}

- **Grey, diffuse, opaque surface:** one emissivity over the whole band and all angles. For metals it falls with wavelength.
- **Flat detector:** equal response across the band and none outside it. Real sensitivities are curves, so use the maker's calibration for accurate work.
- **Clear air:** water vapour and carbon dioxide absorb near 1.4, 1.9, 2.7 and 4.3 µm, from about 5.5 to 7.5 µm, and beyond 14 µm. Instruments work between these bands, and one for 3–5 µm still loses the part near 4.3 µm over a long path.
- **Uniform surroundings.** A furnace wall hotter than the part can make a cold part read hot.

## Related {#related}

<ul class="keyline">
<li><b>[[polylogarithm|Zeta function and polylogarithms]]</b>the functions behind the table</li>
<li><b>[[convective-cooling-biot|Cooling by convection]]</b>the other way a hot surface loses heat; radiation at 30 °C is worth about 6 W/(m²·K)</li>
<li><b>[[laser-flash|Laser flash]]</b>an infrared detector used only for timing, so its calibration does not matter</li>
</ul>
