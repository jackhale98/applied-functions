---
id: parametric-resonance
title: "Parametric resonance: the upside-down pendulum, the pumped swing and the mass filter"
short: Parametric resonance
glyph: parametric
type: application
status: checked
domains: [dynamics, electrical]
group: Single-degree-of-freedom systems
summary: "Shake a system's stiffness instead of pushing it, and it can grow from nothing when the shaking is at twice its natural frequency, or be held where it would normally fall. One equation, Mathieu's, covers a pendulum balanced upside down on a vibrating pivot, a swing pumped by standing and squatting, a container ship rolling in head seas, and the quadrupole mass filter in a mass spectrometer."
keywords: [parametric resonance, parametric excitation, parametric instability, Mathieu equation, stability chart, Kapitza pendulum, inverted pendulum, vibrating pivot, dynamic stabilisation, swing, pumping, twice the natural frequency, parametric roll, ship roll, head seas, container ship, APL China, quadrupole mass filter, mass spectrometer, ion trap, Paul trap, RF, apex, resolution, Floquet]
facets: { equation: [ode2], geometry: [lumped] }
relations:
  - { type: uses, target: mathieu-functions, note: "the stability chart and the Floquet exponent" }
  - { type: analogous-to, target: mass-spring-damper, note: "a forced oscillator responds at the forcing frequency; a parametric one grows when the stiffness is pumped at twice it" }
  - { type: related-identity, target: pendulum-large-amplitude, note: "the same pendulum, with its pivot fixed" }
references:
  - { label: DLMF 28.33.4, url: "https://dlmf.nist.gov/28.33", kind: dlmf }
  - { label: "Butikov, Kapitza's pendulum: a physically transparent simple treatment", url: "https://butikov.itmo.ru/InvPendulumCNS.pdf", kind: other }
  - { label: "Kapitza's stabilisation criterion Ω²f² > 2gl (as quoted in arXiv:1307.6698, §2)", url: "https://arxiv.org/pdf/1307.6698", kind: other }
  - { label: "France et al., An investigation of head-sea parametric rolling and its influence on container lashing systems (Marine Technology 40(1), 2003; presented at SNAME 2001): the C11-class containership casualty of October 1998", url: "https://www.steamshipmutual.com/sites/default/files/ParametricRoll.pdf", kind: other }
  - { label: "Transportation Safety Board of Canada, Parametric rolling (fact sheet): lists the APL China, October 1998, with France et al.", url: "https://bst-tsb.gc.ca/eng/medias-media/fiches-facts/m21p0297/m21p0297-20240731.html", kind: other }
  - { label: "Hogan & Taylor, Performance simulation of a quadrupole mass filter operating in the first and third stability zones, IEEE Trans. Instrum. Meas. 57 (2008): zone 1 apex a ≈ 0.237, q ≈ 0.706", url: "https://www.liverpool.ac.uk/media/livacuk/massspectrometry/pdfs/Performance,simulation,of,a,quadrupole,mass,filter,operating,in,the,first,and,third,stability,zones.pdf", kind: other }
verification: "Checked in src/numerics/mathieu.test.ts: the mapping of each system onto Mathieu's a and q; Kapitza's minimum amplitude (exact from a₀(q), and the √(2gL)/ω estimate) and the slow sway frequency; the pumped pendulum's growth times with and without damping and the threshold amplitude ζL; the apex of the mass filter's first stable region (b₁ = −a₀) and the q = 0.908 corner; the mass-filter example (m/z 99, 100, 101 and RF only, at the page's voltages); the upper amplitude limit of 91 mm; and the 20× excursion at the widget's entry phase (the 20–35× range over entry phases is from the independent review). The damped criterion uses the exact substitution x = e^{−cz/2}u. The drawing and time plot integrate the full non-linear pendulum equation."
---

::widget{name="parametric"}

## Pushing versus pumping {#idea}

<p class="takeaway">A forced oscillator is pushed: it responds most when pushed at its own frequency. A parametric oscillator has its stiffness pumped: it responds most when pumped at twice its frequency, and then it grows from any small disturbance, not just to a fixed amplitude.</p>

A pendulum of length $L$ whose pivot moves up and down as $A\cos\omega t$ feels gravity changed by the pivot's acceleration:

$$\ddot\theta + \frac{g - A\omega^2\cos\omega t}{L}\,\theta = 0 .$$

With $z = \omega t/2$ this is [[mathieu-functions|Mathieu's equation]] $w'' + (a - 2q\cos 2z)w = 0$, with

$$a = \pm\frac{4g}{L\omega^2}, \qquad q = \frac{2A}{L},$$

plus for hanging, minus for upside down. (Upside down, q also changes sign; that never changes stability, because shifting z by π/2 flips the sign of cos 2z.) DLMF writes the same reduction for a pendulum whose length varies periodically ([DLMF 28.33.4](dlmf:28.33.4)). Whether the motion stays small depends only on where $(q, a)$ falls on the stability chart.

## Pumping a swing {#swing}

<p class="takeaway">Pump at twice the natural frequency and a hanging pendulum swings itself up, but only if the pumping beats the damping. At exact tuning, growth needs a pivot amplitude above about ζL.</p>

At $\omega = 2\omega_0$, $a = 1$: the tip of the first instability tongue. There the undamped growth exponent is about $q/2$ per unit z. With damping ratio ζ the equation gains a term $c\,w'$, with $c = 4\zeta\omega_0/\omega$. The substitution $w = e^{-cz/2}u$ shows that motion grows only if the exponent beats $c/2$: here $q > 2\zeta$, that is $A > \zeta L$.

**Example:** a 0.25 m pendulum ($f_0$ = 0.997 Hz), pivot ±10 mm at 1.99 Hz.

- **No damping:** a small swing grows ten-fold every 9.2 s.
- **ζ = 0.01** (threshold 2.5 mm): ten-fold every 12.3 s.
- **ζ = 0.05** (threshold 12.5 mm): it dies away.
- **Pumped at its own frequency instead:** a = 4, inside the second tongue, whose width grows only like q². Undamped it does grow, but about 130 times more slowly (×10 in about 40 minutes), and damping above about ζ = 0.00015, or a mistuning of 0.04 %, stops it.

A child on a swing pumps twice per cycle by standing up at the bottom and squatting at the ends, which changes the effective length at twice the swing frequency.

## Ships: parametric roll {#ships}

<p class="takeaway">A ship's righting moment changes as a wave crest passes along the hull. Meeting waves at twice the roll frequency pumps the roll, as the swing is pumped.</p>

In October 1998 the post-Panamax container ship *APL China* rolled 35–40° each way in head seas. About a third of its nearly 1300 deck containers went overboard and another third were damaged. Its natural roll period was about 25.7 s. The investigation (France et al.) found the parametric conditions:

- **Tuning:** the wave encounter period was close to half the natural roll period at speeds of 5 to 10 knots.
- **Low damping:** at the low speed the ship had slowed to, its roll damping was small.
- **Large stability changes:** the wavelength was of the order of the ship's length, and the hull form (wide, flat stern and pronounced bow flare) made the righting moment change strongly as each wave passed.

The cures follow from the chart:

- **Detune:** change speed or heading to move the encounter period.
- **Add damping:** anti-roll tanks or fins.

DLMF lists ships rolling among waves among the classical applications of Mathieu's equation (§28.33).

## Holding a pendulum upside down {#kapitza}

<p class="takeaway">Shake the pivot hard and fast enough, and the upside-down position becomes stable. Kapitza's condition is that the pivot's velocity amplitude Aω exceeds √(2gL).</p>

Upside down, $a$ is negative. With no shaking every $a < 0$ is unstable, but the stable region above $a_0(q) \approx -q^2/2$ dips below zero. The pendulum stays up when $a > a_0(q)$, which for small $q$ gives Kapitza's condition $A^2\omega^2 > 2gL$.

**Example:** a 0.2 m pendulum with its pivot shaken at 50 Hz.

- **Least amplitude:** the exact limit from $a_0(q)$ is 6.31 mm; Kapitza's estimate gives 6.30 mm.
- **At ±10 mm:** it stays up and sways slowly about the vertical at 1.37 Hz. Kapitza's averaged estimate $\sqrt{A^2\omega^2/2L^2 - g/L}$ gives 1.37 Hz too.
- **At ±5 mm:** it falls.
- **Too much shaking:** past the next boundary, where $b_1(q) = a$, the upright position is lost again: here above ±91 mm. The range of amplitudes that work is finite, about 6.3–91 mm.

## The quadrupole mass filter {#mass-filter}

<p class="takeaway">Four rods carry a DC voltage U and an RF voltage V. An ion's motion in x and in y each obey Mathieu's equation, with opposite signs. Only ions whose (q, a) falls inside both stable regions get through, and since q and a scale as 1/mass, the voltages pick the mass.</p>

With rods at ±(U − V cos Ωt) and field radius $r_0$, an ion of mass m and charge e has

$$a = \frac{8eU}{m r_0^2\Omega^2}, \qquad q = \frac{4eV}{m r_0^2\Omega^2},$$

with $(a, q)$ for x and $(-a, -q)$ for y. The region where both are stable is a small triangle with its apex at $q = 0.706$, $a = 0.237$. All masses lie on one operating line $a/q = 2U/V$, so setting the line just under the apex passes a narrow band of masses.

**Example:** $r_0$ = 4 mm, RF at 1 MHz, U = 19.25 V and V = 115.3 V.

- **m/z 100:** sits at q = 0.704, a = 0.235, inside the triangle, and passes.
- **m/z 99:** its x motion is unstable, and it hits the rods carrying +U.
- **m/z 101:** its y motion is unstable.
- **Stable is not the same as safe:** next to the apex, m/z 100's bounded orbit swings out to 20–35 times its entry offset, depending on the RF phase at entry (x reaches 20× at the phase the widget uses; y up to 34× at others). Entering 80 µm off axis it can reach 0.7 r₀; entering 0.4 mm off axis it hits the rods. Ions must enter close to the axis, and the closer the operating line runs to the apex (the higher the resolution), the smaller that entrance gets.
- **RF only (U = 0):** the line runs along the q axis, and every ion with q < 0.908 passes: here m/z 78 and up (the cut-off is 77.6). This is the "RF-only" mode used for ion guides.

## Assumptions {#assumptions}

- **Linear stability:** the chart and the verdicts use the linearised equation. A real pendulum's large swings are limited by its non-linearity, which the drawing and time plot include.
- **Point mass on a massless rod:** for a rod or a physical pendulum, use the equivalent length $I/(m\,d)$.
- **Purely vertical, sinusoidal pivot motion:** a horizontal component, or harmonics, change the chart.
- **Ideal quadrupole:** a hyperbolic field. Round rods, fringe fields at the ends and the finite time an ion spends in the filter all blur the edges, so a real filter's resolution is set partly by how many RF cycles each ion sees.
