---
id: thick-walled-cylinder
title: "Thick-walled cylinders and press fits (Lamé)"
short: Thick cylinders and press fits
glyph: inv-square
type: application
status: checked
domains: [structures]
group: Pressure vessels and fits
summary: "In a thick pipe, cylinder or hub the stresses vary as A ± B/r² through the wall, highest at the bore. Lamé's 1852 solution sizes hydraulic cylinders and high-pressure tubes, and gives the grip of a gear or bearing pressed onto a shaft: the contact pressure from the interference, the torque it can carry, and the hoop stress that might crack the hub."
keywords: [Lamé equations, thick-walled cylinder, hoop stress, radial stress, hydraulic cylinder, high-pressure tube, pressure vessel, interference fit, press fit, shrink fit, hub, shaft, contact pressure, torque capacity, thin-wall formula, pr/t]
facets: { equation: [algebraic], geometry: [cylinder] }
references:
  - { label: "Autodesk Inventor help, Press Fit Calculation Formulas (elastic thick-cylinder press fits, HMH equivalent stress)", url: "https://help.autodesk.com/cloudhelp/2026/ENU/Inventor-Help/files/GUID-6411393F-5391-467D-8234-D14DD8B5348C.htm", kind: other }
  - { label: "Autodesk Inventor help, Press Fit Calculator: joints shorter than their diameter see a higher contact pressure than calculated", url: "https://help.autodesk.com/cloudhelp/2026/ENU/Inventor-Help/files/GUID-8F650BEC-407D-43BA-B4F1-5B02B9DF212F.htm", kind: other }
  - { label: "Bertocchi et al., Shaft-hub press fit subjected to couples and radial forces, J. Mech. Mater. Struct. 13(3) (2018): the classical axisymmetric solution and the pressure peaks at the contact ends", url: "https://msp.org/jomms/2018/13-3/jomms-v13-n3-p03-p.pdf", kind: other }
verification: "Checked in src/numerics/elasticity.test.ts: the Lamé stresses meet the inner and outer pressures, satisfy radial equilibrium dσr/dr = (σθ − σr)/r, and approach the thin-wall pr/t; for the press fit, the pressure from the formula makes the computed hub-bore and shaft-surface displacements differ by exactly the interference (solid and hollow shafts); and the cylinder, hub and torque numbers quoted below."
---

::widget{name="lame"}

## Stress through a thick wall {#lame}

<p class="takeaway">Under internal pressure the inner fibres of a thick cylinder stretch more than the outer ones, so the hoop stress is largest at the bore and falls as 1/r² outwards. The thin-wall formula pr/t averages this away and underestimates the peak.</p>

For inner radius $a$, outer radius $b$, internal pressure $p_i$ and external $p_o$:

$$\sigma_r = A - \frac{B}{r^2},\quad \sigma_\theta = A + \frac{B}{r^2},\qquad A = \frac{p_i a^2 - p_o b^2}{b^2 - a^2},\quad B = \frac{(p_i - p_o)\,a^2b^2}{b^2 - a^2}.$$

With no external pressure the bore hoop stress is $p_i(a^2 + b^2)/(b^2 - a^2)$.

- **Hydraulic cylinder** (50 mm bore, 70 mm outside, 21 MPa): 64.8 MPa at the bore. The thin-wall $pr/t$ with the bore radius gives 52.5 MPa, 19 % low; that form is exactly the average hoop stress through the wall. With the mean radius it gives 63.0 MPa, 3 % low, and Barlow's outside-diameter form gives a conservative 73.5 MPa.
- **High-pressure tube** (20 mm bore, 60 mm outside, 400 MPa): exactly 500 MPa at the bore.
- **Thicker walls stop helping:** however thick the wall, the bore hoop stress never drops below $p_i$. High-pressure designs instead pre-stress the bore in compression by shrink-fitting one cylinder over another, or by autofrettage.

## Press fits {#fit}

<p class="takeaway">Press a hub onto a slightly larger shaft and the hub stretches while the shaft squeezes. The pressure between them, found from Lamé's solution for each part, is what holds a gear, pulley or bearing in place without a key.</p>

Let $\delta$ be the radial interference (half the diametral), $R$ the fit radius, $r_o$ the hub's outside radius and $r_i$ the shaft's bore (0 if solid). Making the hub bore grow and the shaft shrink by $\delta$ between them gives

$$p = \frac{\delta}{\dfrac{R}{E_o}\Big(\dfrac{r_o^2 + R^2}{r_o^2 - R^2} + \nu_o\Big) + \dfrac{R}{E_i}\Big(\dfrac{R^2 + r_i^2}{R^2 - r_i^2} - \nu_i\Big)},$$

and friction $\mu$ over a fit length $L$ carries a torque $T = 2\pi\mu pR^2L$.

- **An 80 mm steel hub on a 40 mm solid steel shaft, 30 µm diametral interference:**
  - **Contact pressure:** 58.2 MPa.
  - **Hub bore hoop stress:** 97.0 MPa in tension.
  - **Torque:** with $\mu$ = 0.15 over 40 mm, about 880 N·m.
- **The same hub on a shaft with a 20 mm bore:** the shaft gives more, so the pressure drops to 46.6 MPa.

The hub's bore tension is the stress to watch, but check yield with an equivalent stress, not σ<sub>θ</sub> alone: the bore also carries σ<sub>r</sub> = −p. For the gear hub, Tresca σ<sub>θ</sub> − σ<sub>r</sub> is 155 MPa and von Mises 136 MPa, against a hoop stress of 97 MPa. The same holds in a pressurised tube: at 400 MPa the tube's bore sees a Tresca stress of 900 MPa. Brittle hubs (cast iron) can split, and the stress adds to whatever the running load and speed produce.

## Assumptions {#assumptions}

- **Elastic, isotropic, plane stress:** open ends, so no axial stress. A closed vessel adds an axial stress $p_ia^2/(b^2 - a^2)$ but leaves $\sigma_r$ and $\sigma_\theta$ unchanged.
- **Long, uniform parts:** the classical solution ignores the pressure peaks at the two ends of the contact, so the fit's edges see higher stress than these mid-length values. A joint shorter than its diameter carries a higher pressure than calculated.
- **Smooth surfaces:** surface roughness flattens on assembly and loses some of the interference. Friction coefficients vary widely with finish and lubrication.

## Related {#related}

<ul class="keyline">
<li><b>[[hole-stress-concentration|Stress around a hole]]</b>Kirsch's solution: the same 1/r² decay in a flat plate</li>
<li><b>[[shaft-critical-speed|Shaft critical speed]]</b>what the shaft and hub then do when spun</li>
</ul>
