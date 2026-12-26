---
id: colebrook-friction
title: Pipe friction (Colebrook–White)
short: Pipe friction
glyph: friction
type: application
status: checked
domains: [fluids]
group: Pipe flow
summary: "How much pressure it takes to push water, air or oil through a pipe. Colebrook's friction factor hides f on both sides of the equation; Lambert W solves it exactly in one step, and the Moody chart is just this function drawn for many roughnesses."
keywords: [Colebrook equation, Colebrook–White, Darcy friction factor, Moody chart, pressure drop, head loss, Darcy–Weisbach, pipe roughness, Reynolds number, Haaland, Swamee–Jain, Lambert W, water main, duct]
facets: { equation: [algebraic], geometry: [cylinder] }
relations:
  - { type: uses, target: lambert-w, note: "1/√f = −(2/ln 10) ln(a c ω(z))" }
  - { type: related-identity, target: pulsatile-pipe-flow, note: "the laminar, oscillating counterpart in the same pipe" }
references:
  - { label: "Wikipedia: Darcy friction factor formulae", url: "https://en.wikipedia.org/wiki/Darcy_friction_factor_formulae", kind: wikipedia }
  - { label: "Wikipedia: Darcy–Weisbach equation", url: "https://en.wikipedia.org/wiki/Darcy%E2%80%93Weisbach_equation", kind: wikipedia }
  - { label: "Hydraulic Institute: pipe roughness values", url: "https://datatool.pumps.org/fluid-flow-III/general", kind: other }
verification: "The Lambert W solution agrees with 40-digit root finding of Colebrook's equation to 3 × 10⁻¹⁵ for Re = 4000 to 10⁹ and ε/D = 0 to 0.05 (42 cases), and with plain fixed-point iteration. The overflow of the textbook W form, the fully rough limit, the accuracy of Haaland and Swamee–Jain quoted below, laminar f = 64/Re and the Darcy–Weisbach drop are tested in src/numerics/colebrook.test.ts."
---

::widget{name="pipe-friction"}

## The friction factor {#colebrook}

<p class="takeaway">The pressure lost to friction in a straight pipe is Δp = f (L/D) ρv²/2. Everything difficult is in the friction factor f, which depends on the Reynolds number and on how rough the wall is compared with the bore.</p>

This is the Darcy (Darcy–Weisbach or Moody) friction factor, 64/Re in laminar flow. Some books, mostly in chemical engineering, use the Fanning factor, which is a quarter of it (16/Re).

$$\Delta p = f\,\frac{L}{D}\,\frac{\rho v^2}{2}, \qquad \mathrm{Re} = \frac{vD}{\nu}.$$

In laminar flow ($\mathrm{Re} < 2300$) $f = 64/\mathrm{Re}$. In turbulent flow ($\mathrm{Re} > 4000$) engineers use Colebrook's equation, with the absolute roughness $\varepsilon$ of the wall:

$$\frac{1}{\sqrt f} = -2\log_{10}\!\left(\frac{\varepsilon/D}{3.7} + \frac{2.51}{\mathrm{Re}\sqrt f}\right).$$

$f$ is on both sides, so it is usually solved by iteration, or replaced by an explicit fit. Between 2300 and 4000 the flow can be either, and $f$ is genuinely uncertain.

## Solved exactly {#lambert}

<p class="takeaway">Write x = 1/√f. The equation is x = −c ln(b + a x): the unknown both outside and inside a logarithm, which is exactly what Lambert W undoes.</p>

With $a = 2.51/\mathrm{Re}$, $b = (\varepsilon/D)/3.7$ and $c = 2/\ln 10$, setting $y = b + ax$ turns the equation into $\tfrac{y}{ac}\,e^{y/ac} = e^{b/ac}/(ac)$, so $y = ac\,W\!\left(e^{b/ac}/(ac)\right)$ and $x = -c\ln y$. Written with [[lambert-w|Wright's ω]], $\omega(z) = W(e^z)$,

$$\frac{1}{\sqrt f} = -c\,\ln\bigl(a c\,\omega(z)\bigr), \qquad z = \frac{b}{ac} - \ln(ac).$$

The more common published form, $x = c\,W\!\left(e^{b/ac}/ac\right) - b/a$, is the same root but has two numerical problems. Its argument $e^{b/ac}/ac$ overflows as soon as $b/(ac) - \ln(ac) > 709.8$ (about $b/(ac) > 697$), which for $\varepsilon/D = 0.01$ means any Reynolds number above about $5.6 \times 10^5$, and for $\varepsilon/D = 0.05$ above $1.1 \times 10^5$. Before that, it subtracts numbers up to about 160 times larger than the answer, losing two digits. The ω form has neither problem, and it agrees with high-precision root finding to the last digit or two.

<ul class="keyline">
<li><b>Explicit fits</b>Haaland's formula is within 1.5 % of Colebrook, and Swamee and Jain's within 3 %, over Re = 10⁴ to 10⁸ and ε/D = 10⁻⁶ to 0.05 (computed here). The widget shows both against the exact value</li>
<li><b>Fully rough limit</b>at very high Re the 2.51 term vanishes and f → [2 log₁₀(3.7D/ε)]⁻², independent of the flow: the flat right-hand ends of the Moody chart</li>
</ul>

## Worked examples {#examples}

- **Water main.** Commercial steel, ε = 0.0457 mm, 154 mm bore, water at 1.5 m/s: Re = 2.3 × 10⁵, ε/D = 3.0 × 10⁻⁴, f = 0.0174. The drop is 12.7 kPa per 100 m, 1.30 m of head.
- **Copper tube.** 13.6 mm bore, drawn tubing (ε = 0.0015 mm), 1 m/s: Re = 1.36 × 10⁴, f = 0.0287. Over 10 m that costs 10.5 kPa.
- **Air duct.** Galvanized, ε = 0.152 mm (the Hydraulic Institute value for galvanized iron pipe; duct design tables use smoother values, around 0.09 mm, which give 47 Pa), 300 mm across, air at 8 m/s: Re = 1.6 × 10⁵, f = 0.0193, only 49 Pa over 20 m. Air is light, so the drop is small even though it is 4.2 m of air column.

## Assumptions {#limits}

<ul class="keyline">
<li><b>Fully developed, steady, incompressible flow</b>entrances, bends, valves and fittings add their own losses; gases need care once the pressure falls by more than a few per cent</li>
<li><b>Colebrook is a fit</b>it was built for commercial pipes and is within the scatter of the data it summarises, not an exact law. Its exact solution is exact only to Colebrook</li>
<li><b>Roughness is a single number</b>the values are for new, clean pipe; corrosion and scale can raise ε many times over the life of a system</li>
<li><b>The transition zone</b>between Re 2300 and 4000 no formula is reliable; the widget plots Colebrook there only to join the curves</li>
<li><b>Laminar flow</b>below Re 2300 friction is simple but heat transfer is not: see [[laminar-pipe-heat-transfer|laminar pipe heat transfer]]</li>
</ul>
