---
id: quantum-linear-well
title: Quantum states in a linear potential (neutrons on a mirror, electrons in a MOSFET)
short: Linear quantum well
glyph: airy-well
type: application
status: checked
domains: [waves, electrical]
group: Quantum confinement
summary: "A particle held against a hard floor by a steady force: a neutron above a mirror in Earth's gravity, or an electron pulled against a transistor's gate oxide. Its allowed energies are the zeros of the Airy function, E_k = |a_k|(ħ²F²/2m)^{1/3}, and its wavefunctions are shifted copies of Ai."
keywords: [triangular quantum well, linear potential, quantum bouncer, gravitational quantum states, ultracold neutrons, Nesvizhevsky, MOSFET inversion layer, subbands, two-dimensional electron gas, Airy zeros, Schrödinger equation, quantum confinement, effective mass, silicon]
facets: { equation: [ode2], geometry: [half-space] }
relations:
  - { type: uses, target: airy-functions, note: "ψ_k(z) ∝ Ai(z/l + a_k), E_k = −a_k E₀" }
  - { type: uses, target: finite-differences, note: "the levels are checked against a finite-difference eigenvalue solve" }
references:
  - { label: "V. V. Nesvizhevsky et al. (2002), Quantum states of neutrons in the Earth's gravitational field, Nature 415, 297–299", url: "https://doi.org/10.1038/415297a", kind: other }
  - { label: "V. V. Nesvizhevsky et al. (2005), Study of the neutron quantum states in the gravity field (z₁ = 13.7 µm, z₂ = 24.0 µm expected)", url: "https://arxiv.org/abs/hep-ph/0502081", kind: other }
  - { label: "Physics Today (2002): ultracold neutrons exhibit quantum states in the Earth's gravitational field (the 1.4 peV ground state)", url: "https://physicstoday.aip.org/news/ultracold-neutrons-exhibit-quantum-states-in-the-earths-gravitational-field", kind: other }
  - { label: "Silicon masses m_l = 0.916 m₀, m_t = 0.190 m₀ and the (100) valley ladders (arXiv:0811.1937)", url: "https://arxiv.org/abs/0811.1937", kind: other }
  - { label: "TU Wien (Gehring): eigenvalues of a triangular energy well in a MOSFET inversion layer", url: "https://iue.tuwien.ac.at/phd/gehring/node54.html", kind: other }
  - { label: DLMF 9.9, url: "https://dlmf.nist.gov/9.9", kind: dlmf }
verification: "The neutron's length scale 5.8686 µm, ground energy 1.4067 peV and heights 13.72, 23.99 and 32.40 µm, and the silicon levels at 0.1 and 1 MV/cm, agree with 40-digit mpmath (CODATA constants). The levels are checked independently by a finite-difference eigenvalue solve (6000 points) to 2 × 10⁻⁵. The wavefunctions are checked to be normalised and to have mean height (2/3)z_k by quadrature (src/numerics/airyApps.test.ts)."
---

::widget{name="quantum-well"}

## The problem {#schrodinger}

<p class="takeaway">A steady force F pushes a particle down onto an impenetrable floor. Classically it can bounce to any height. Quantum mechanically only certain energies are allowed, and they are fixed by the zeros of Ai.</p>

With the floor at $z = 0$ and potential energy $Fz$ above it, Schrödinger's equation is

$$-\frac{\hbar^2}{2m}\psi'' + Fz\,\psi = E\psi, \qquad \psi(0) = 0, \quad \psi \to 0 \text{ as } z \to \infty.$$

In units of the length and energy that $\hbar$, $m$ and $F$ define,

$$l = \left(\frac{\hbar^2}{2mF}\right)^{1/3}, \qquad E_0 = Fl = \left(\frac{\hbar^2F^2}{2m}\right)^{1/3},$$

this is Airy's equation in the variable $z/l - E/E_0$. Only $\mathrm{Ai}$ decays upwards, and $\psi(0) = 0$ puts one of its zeros $a_k$ ([DLMF §9.9](dlmf:9.9)) at the floor:

$$E_k = -a_k E_0 = 2.338\,E_0,\ 4.088\,E_0,\ 5.521\,E_0,\ \dots, \qquad \psi_k(z) = \frac{\mathrm{Ai}(z/l + a_k)}{\sqrt l\,|\mathrm{Ai}'(a_k)|}.$$

The normalisation follows from $\int_{a_k}^\infty \mathrm{Ai}^2 = \mathrm{Ai}'(a_k)^2$ ([DLMF 9.11.5](dlmf:9.11.5)). A classical particle with energy $E_k$ rises to $z_k = -a_k l$. The quantum particle spends most of its time below that, with mean height $\tfrac23 z_k$, and its wavefunction leaks a little above it.

## Neutrons bouncing on a mirror {#neutrons}

<p class="takeaway">For a neutron in Earth's gravity the length scale is 5.87 µm and the energy scale 0.60 peV. The lowest state reaches 13.7 µm, with an energy of 1.4 peV.</p>

With $F = mg$, $l = 5.869$ µm and $E_0 = 0.602$ peV, so $E_1 = 1.407$ peV and the classical heights of the first three states are 13.7, 24.0 and 32.4 µm. Nesvizhevsky and colleagues demonstrated the lowest of them at the Institut Laue-Langevin in 2002, with hints of the next few. They sent ultracold neutrons, moving at about 5–10 m/s, along a horizontal mirror beneath an absorber, and counted how many got through as they lowered the absorber. Below about the height of the lowest state, no neutrons passed. Their later analysis measured $z_1 = 12.2 \pm 1.8_\text{syst} \pm 0.7_\text{stat}$ µm and $z_2 = 21.6 \pm 2.2_\text{syst} \pm 0.7_\text{stat}$ µm, against the 13.7 and 24.0 µm expected. The widget counts the states whose classical height is below the absorber. This is only a rough guide to which pass: real transmission rises gradually as the absorber clips each wavefunction's tail.

## Electrons in a transistor channel {#mosfet}

<p class="takeaway">The gate of an n-channel MOSFET pulls electrons against the silicon–oxide interface. Near the surface the field is nearly uniform, so the electrons sit in a triangular well a nanometre or two deep, with quantised levels tens to hundreds of meV apart.</p>

Here $F = e\mathcal{E}$, with $\mathcal{E}$ the field at the interface, and $m$ is silicon's effective mass across the interface. On a (100) wafer, two of silicon's six conduction-band valleys have the heavy longitudinal mass $0.916\,m_0$ across the surface, and four have the light transverse mass $0.190\,m_0$. The heavier mass gives the lower ladder of levels:

- **At 1 MV/cm** (strong inversion): the lowest level is 175 meV above the band edge, with mean depth 1.16 nm. The lowest four-fold level is 295 meV.
- **At 0.1 MV/cm**: 37.6 meV and 63.5 meV, with mean depths of 2.5 nm and 4.2 nm.

At 1 MV/cm the gaps between levels (120–130 meV) are several times the thermal energy at room temperature, $kT = 25.9$ meV. Almost all the electrons then sit in the lowest subband, and the channel behaves as a two-dimensional electron gas. At 0.1 MV/cm the gaps are only about $kT$, so several subbands are occupied at room temperature. The charge also sits about a nanometre back from the interface. Seen from the gate, that adds roughly $\langle z\rangle\,\varepsilon_\text{ox}/\varepsilon_\text{Si} \approx 1.16 \times 3.9/11.7 \approx 0.4$ nm of equivalent oxide thickness at 1 MV/cm. The triangular well is the standard first estimate. The electrons' own charge screens the field, so self-consistent Poisson–Schrödinger calculations give lower levels, especially in strong inversion.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Hard floor, uniform force</b>very nearly exact for the neutron (its wavefunction penetrates the glass only about 10 nm, against l = 5.9 µm); for the MOSFET the field falls with depth as the electrons screen it</li>
<li><b>Effective mass</b>a single parabolic band with mass m<sub>z</sub> across the interface; non-parabolicity and valley splitting are left out</li>
<li><b>No penetration into the oxide</b>the oxide barrier is about 3 eV high, so the wavefunction leaks into it slightly; the ideal floor ignores this</li>
</ul>

## Related {#related}

<ul class="keyline">
<li><b>[[hermite-polynomials|Hermite polynomials]]</b>the states of the other textbook well, a spring instead of a constant force</li>
</ul>
