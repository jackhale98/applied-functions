# Applied Functions

An interactive mathematical reference for mechanical, robotics and mechatronics engineers. You start from a problem (cooling a shaft, a vibrating beam, a motor winding heating up), change the model, and follow links to the functions and methods behind the answer. The NIST DLMF is the mathematical authority; explanations, figures and code are original.

**Status: v0.22.** 68 complete pages in 8 problem areas, a map of connections, proven cross-field twins, cited uses in other fields, and a DLMF coverage map checked by the build (14 of 36 chapters live). Offline-capable PWA. New in v0.22: the Struve functions H_ν and L_ν (DLMF chapter 11), computed so the power series' cancellation never shows (Y + K by quadrature for large x); sound from a loudspeaker, a parking sensor or a sonar transducer as a piston in a baffle — radiation resistance and mass, the beam pattern, level and power — with the sound field drawn live, in a new Acoustics group. v0.21 added the Fourier series, heat equation and separation of variables hub pages, now checked; sampling and aliasing (folding, the harmonics of a square wave, a wagon wheel filmed backwards); Bode plots for a servo joint (gain and phase margins against the closed-loop step) and for a resonance; stress concentration round a hole (Kirsch, with finite-width factors) and thick-walled cylinders and press fits (Lamé), each drawn as a stress map; and the critical speed of a rotating shaft (Jeffcott rotor, Dunkerley and Rayleigh, ISO balance grades). v0.20 added the Jacobian elliptic functions sn, cn, dn (DLMF chapter 22), with real and complex arguments; elliptic (Cauer) filters as a third type in the low-pass designer, with notch-biquad stages and poles and zeros checked against an independent design; the large-swing pendulum now drawn from its exact solution in sn; knife-edge diffraction from the Fresnel integrals, for radio links over hills and roofs (Fresnel-zone clearance, the Earth's bulge, ITU-R P.526) and the fringes at the edge of a laser's shadow. v0.19 added the incomplete gamma functions P and Q (DLMF chapter 8), computed so the small tail is never 1 minus the other, with chi-squared and Poisson readings; reliability demonstration tests (test length from an MTBF or B10 requirement, Weibayes for a known Weibull shape, the chance that a good design still fails, and a simulated test bench) and how many spares to stock, in a new problem area, Reliability and testing; Hertz contact stress for ball bearings, wheels on rails and gear teeth, with the contact ellipse from the complete elliptic integrals, the stresses below the surface, and sections through the contact drawn to scale. v0.18 added Chebyshev polynomials (DLMF 18 and §3.11) with equal-ripple and minimax properties and a live Runge comparison of Chebyshev against equally spaced interpolation, and low-pass filter design, Butterworth against Chebyshev: order from a spec, Bode plot, step response, poles, and the Sallen–Key op-amp circuit drawn with its capacitor values; a home page showing four fields at once in a compact grid; sliders rebuilt for touch (tap or drag sideways to set, drag up or down to scroll). v0.17 added Legendre polynomials (DLMF chapters 14 and 18) with Gauss–Legendre quadrature raced against the trapezium and Simpson rules, and Sun-synchronous orbits from Earth's P₂ bulge (J₂), checked against a direct integration of the orbit; a home-page showcase from four fields; controls that stay put on Safari when the layout above them changes. v0.16 added the Airy functions Ai and Bi (DLMF chapter 9) with three applications in three fields: the rainbow in Airy's wave theory (coloured for white light, with supernumerary arcs, drop size and the sun's disc), how tall a pole or mast can stand under its own weight (Greenhill) and how much top load it carries below that, and quantum states in a linear potential (neutrons bouncing on a mirror, electrons in a MOSFET inversion layer); a new problem area, Light, waves and quantum. v0.15 added the Lambert W function (both real branches and Wright's ω, accurate right up to the branch point) and the exponential integral E₁, each with the applications that need it: Colebrook pipe friction solved exactly, a diode with a series resistor, drawdown around a pumped well (Theis), and thermal conductivity by needle probe; a new Groundwater group and a proven well ↔ needle analogy. v0.14 added Bessel functions of the second kind Y_ν (Temme's series, Steed's continued fractions and Hankel's expansion) with annulus cross products and coaxial-line cut-offs; static beam deflection for any pair of clamped, pinned and free ends; beams on an elastic (Winkler) foundation, from rails on ballast to floating walkways; drawings of the real object beside the plots on every application page (beams, rail, coax, fins coloured by temperature, the column bowing as it nears its critical load, the cantilever swinging in a chosen mode, a cooling body, a heated slab, a batch of units failing, a positioning stage replaying its step response, a filtered signal and the pulsing pipe); pinned plots no longer make the page jump; the map has about a quarter of the crossing links it had. v0.13 added the gamma function (with ln Γ and the overflow and cancellation traps), Weibull life and reliability, column buckling (Euler and Johnson, four end conditions) and the vibrating circular membrane; a map rebuilt on d3-zoom with label-aware layout. v0.12 added straight and annular fins, modified Bessel functions I_n and K_n (computed in scaled form), and FIR low-pass design with a Kaiser window, the first signal-processing page; a redesigned home page and a pop-up search; and an independent audit of every page, with each correction pinned by a test. v0.11 added the Euler–Bernoulli beam equation, with free vibration for every pair of clamped, pinned and free ends from one numerically stable solver, and the hyperbolic functions with their cancellation and overflow traps shown live. v0.10 added root finding (five methods raced on real equations) natural frequencies of a cantilever with a tip payload, a text-size setting; a full-screen map with about 43 % fewer crossing links. v0.9 added cooling with surface convection (finite Biot number) for walls, cylinders and spheres, with an eigenvalue explorer, and lumped-capacitance cooling with its accuracy measured against the full solution. v0.8 added spherical Bessel functions (with Miller's downward recurrence and a live demonstration of why upward recurrence fails) and transient conduction in a sphere; a Digits selector on every function explorer. v0.7 added the error function and thick-body heating; v0.6 Fresnel integrals and clothoid paths.

**Live site:** https://jackhale98.github.io/applied-functions/

## Quick start

```bash
npm install
npm run dev          # builds content, starts Vite at http://localhost:5173
npm test             # content validation + numerical tests (vitest)
npm run build        # type-check + production build in dist/ (static, PWA)
npm run test:e2e     # Playwright: desktop Chrome, Android, iPhone (Safari)
```

With a system Chrome and no Playwright browser download: `CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=desktop --project=mobile`.

Python is only needed to regenerate the reference values: `pip install mpmath && npm run fixtures`.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`: unit and content tests, then the production build, then publication of `dist/` to GitHub Pages. A failing test stops the deploy. The site uses a relative base (`./`) and hash routes, so no path configuration is needed for the `/applied-functions/` sub-path. The separate `ci.yml` workflow also runs the end-to-end browser tests on every push and pull request.

One-time repository setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Layout

```
content/                 # the library: Markdown + YAML, validated at build time
  taxonomy.yaml          #   problem areas, groups and facets (equation, geometry)
  planned.yaml           #   topics listed for structure; no page yet
  citations-verified.yaml#   DLMF numbers checked against dlmf.nist.gov
  applications/ concepts/ equations/ functions/ methods/
scripts/
  build-content.ts       # md → JSON pages, KaTeX at build time, link and schema checks
  content.test.ts        # invariants of the built index
  gen_fixtures.py        # mpmath reference values (40 digits)
src/
  numerics/              # pure maths, no DOM; every routine has tests
  widgets/               # interactive figures, each lazily loaded
  app/                   # shell: router, search, sidebar, pages
  content/schema.ts      # zod schema shared by build and app
tests/e2e/               # Playwright smoke tests
```

## Architecture

- **Content is data.** Each topic is a Markdown file with typed frontmatter: id, type, status, problem area, facets, keywords, typed relations and references. The build renders math with KaTeX (no runtime math library), resolves `[[topic-id]]` links, and fails on any broken link, unknown relation target, schema error or KaTeX error.
- **Navigation is applications-first.** The top level is five problem areas with groups (Thermal → Transient conduction → …). Each area can be filtered by governing equation and geometry, because those two choose the functions. Search covers titles, keywords written in problem language, summaries and page text. The mathematics library is the secondary entry. The sidebar only expands the current branch.
- **Relationships are typed and directional** (`uses`, `solves`, `generalization-of`, `analogous-to`, …). Pages show outbound and inbound links; function pages list the applications that use them. The relationship graph view is not built yet; the data model supports it.
- **State in the URL.** Routes are hash-based (`#/t/cylinder-conduction?L=50&t=12`), so they work on any static host. Widget settings are written to the URL, so links reproduce a view and Back returns with settings and scroll position intact.
- **Numerics are separate from UI.** `src/numerics` has no DOM code. Widgets tabulate and draw; they never implement mathematics.
- **Pinned plots on phones.** `src/app/dock.ts` pins a widget's plot under the top bar while you scroll through its controls (slides in and out; a dropdown chooses the plot, All pins every plot, Hide collapses). Any widget with a `.ctl` element gets it; `data-dock="primary"` marks the default plot.
- **Offline.** vite-plugin-pwa precaches the shell, widget chunks, fonts and all content JSON. The initial JS is about 24 kB gzipped; each widget is its own chunk.

## How correctness is guarded

1. **Reference values:** J<sub>ν</sub>, J′<sub>ν</sub>, zeros, Γ, Kelvin functions, K and E, Fresnel C, S, f, g, erf, erfc, ierfc and the conduction series are compared with 40-digit mpmath values (`src/numerics/__fixtures__/reference.json`).
2. **Identities:** recurrence, bound, limiting forms, orthogonality and interlacing are checked numerically, independently of the fixtures.
3. **Independent solver:** the conduction series are compared with a finite-volume Crank–Nicolson solver for all three geometries.
4. **Claims in prose are tests:** e.g. the 18 % overshoot quoted on the plane-wall page and the Gibbs constant on the Fourier page are computed in `series.test.ts`.
5. **Citations:** every DLMF number cited in content must appear in `citations-verified.yaml` (checked against dlmf.nist.gov) or the tests fail.
6. **Honest status:** each page is `draft`, `checked` or `reviewed`, shown on the page with a "How this page was checked" note.

Numerical validation (this build): second-order responses agree with independent RK4 integration to 10⁻⁹ for ζ from 0 to 2.5, and overshoot, resonance peak, bandwidth and log-decrement formulas are checked numerically; J<sub>ν</sub> max abs error 1.3×10⁻¹² over 2,380 points (0 ≤ ν ≤ 11, 0 ≤ x ≤ 5000); zeros 7×10⁻¹³; J₀ zeros up to m = 2000 within 7×10⁻¹⁵ relative; conduction series vs mpmath 10⁻¹², vs the finite-volume solver 5×10⁻⁴ (the solver's own discretisation error). 460 unit tests; 52 end-to-end scenarios run on desktop and mobile (three run on mobile only, one on desktop only). Kelvin functions ber, bei and derivatives agree with 40-digit mpmath to 10⁻¹² of |ber + i bei| for 0 ≤ x ≤ 60; skin-effect impedance agrees with an independent complex-Bessel evaluation to 10⁻¹⁰; the DC-motor model passes an energy-balance check to 10⁻⁴. Fresnel C and S agree with mpmath to 5.6×10⁻¹⁶ relative for 0 ≤ x ≤ 10⁶ (f and g to 1.3×10⁻¹⁴), using three methods (power series, erfc continued fraction, asymptotic series) whose switch points were chosen where neighbours agree best; clothoid segments agree with brute-force integration to 10⁻⁹ of their length. erfc is within 2×10⁻¹⁵ of 60-digit mpmath values from −6 until it underflows near x = 27, and e^{x²} erfc x from −6 to 1000 (ierfc 6×10⁻¹⁵); the thick-body solutions satisfy the heat equation, their surface conditions and an energy balance, and match the plane-wall series to 0.2 % while αt/L² ≤ 0.05. Spherical Bessel j_n and y_n agree with 50-digit mpmath to 10⁻¹⁴ relative for 0 ≤ n ≤ 100 and 10⁻⁶ ≤ x ≤ 1000 in every method, and with the library's own J at half-integer order. Convective-surface eigenvalues agree with 40-digit bisection to 10⁻¹⁴ for Bi from 0.01 to 100, and the temperature series with an independent finite-volume solver with a convective surface to 5×10⁻⁴. Cantilever eigenvalues agree with 60-digit bisection of the raw frequency equation to 10⁻¹⁴ (with and without a tip mass) and with an independent finite-element model to 10⁻⁶. For all six pairs of clamped, pinned and free ends, beam eigenvalues agree with 60-digit bisection of the classical equations to 10⁻¹⁴ and with finite elements to 10⁻⁶, and the mode shapes are orthonormal to 10⁻¹⁰. The browser's sinh, cosh and tanh agree with mpmath to 4×10⁻¹⁶. e^{−x}I_n and eˣK_n agree with 50-digit mpmath to 2×10⁻¹⁵ and 4×10⁻¹⁵ for 0 ≤ n ≤ 100 and 10⁻⁶ ≤ x ≤ 3×10⁴; the fin solutions agree with independent finite-difference and finite-volume solutions to 10⁻⁸; Kaiser-window designs are measured, not assumed, over a 120-design grid. Γ and ln Γ agree with 50-digit mpmath (Γ to 1.5×10⁻¹⁵ for |x| ≤ 10); buckling loads with a finite-element model with geometric stiffness to 10⁻⁶; membrane zeros with an independent finite-volume eigen-solve to 10⁻⁶. J_ν, Y_ν and their derivatives agree with 50-digit mpmath to 2×10⁻¹⁴ of √(J² + Y²) for 0 ≤ ν ≤ 50 and x ≤ 100, and annulus cross-product zeros to 10⁻¹³; static beam deflections agree with a finite-element model (exact at nodes) to 10⁻¹⁰, and beams on an elastic foundation with a finite-element model with a consistent foundation matrix to 10⁻⁸. Lambert W agrees with 50-digit mpmath within a few units in the last place times its conditioning, to 10⁻¹⁵ given the branch-point offset directly; E₁ and eˣE₁ to 3×10⁻¹⁵ from 10⁻³⁰⁰ to 10⁵ (E₁ itself while it is a normal double); Colebrook friction factors with 40-digit root finding to 3×10⁻¹⁵ over Re 4000–10⁹; diode currents with 40-digit bisection to 10⁻¹⁴. Airy functions and derivatives agree with 50-digit mpmath within 4 × 10⁻¹⁵ times their condition number ζ from x = −2800 to 103 (scaled forms to 10⁵), and their zeros to 2 × 10⁻¹⁵; the rainbow's Airy scaling is checked against brute-force integration of the full phase, the self-buckling loads against RK4 shooting, and the quantum levels against a finite-difference eigenvalue solve. Legendre polynomials agree with 50-digit mpmath within 20n units in the last place up to n = 1000, Gauss–Legendre nodes to 2 × 10⁻¹⁶, and the J₂ node drift with direct RK4 integration of the orbit within 0.5 %.

## Known limitations

- The error function is implemented for real x only (the complex Faddeeva function is not).
- Thick-body heating assumes constant properties and a flat surface.
- Cantilever and beam frequencies use Euler–Bernoulli theory (no shear deformation or rotary inertia), ideal supports and a uniform section; the sliding (guided) end is not offered.
- Convective cooling assumes one constant h over the whole surface; radiation and boiling (temperature-dependent h) are not modelled.
- Fresnel integrals are implemented for real x only (complex arguments, needed for some diffraction problems, are not).
- The clothoid designer covers symmetric turns at constant speed; asymmetric transitions and speed profiles through the turn are not modelled.
- J<sub>ν</sub> is implemented for real 0 ≤ ν ≤ 11 and real x ≥ 0 only. Large order with moderate argument needs DLMF §10.20 uniform expansions.
- Conduction models assume constant properties, a fixed surface temperature (infinite Biot number) and no generation.
- The heat-equation, separation-of-variables and Fourier-series pages are `draft`: some statements are not yet machine-checked.
- The oscillator models assume linear springs and viscous damping (no friction, no saturation).
- No relationship-graph visualisation yet; relations appear as lists.
- iPhone Safari is configured in Playwright but has not been run here (WebKit could not be installed in this environment). Offline behaviour has not been tested end to end.
- Dependencies are pinned to the previous major versions (Vite 6, TypeScript 5.8, Vitest 3, Zod 3); upgrading is a separate task.
- Rust/WebAssembly has not been benchmarked. The TypeScript evaluators run at about 0.1–0.4 µs per call, which is adequate so far.

## Adding a page

1. Create `content/<type>s/<id>.md` with frontmatter (copy an existing page). If it was planned, delete its entry from `planned.yaml`.
2. Link with `[[other-id]]`, write equations with `$…$` / `$$…$$`, cite DLMF with `:::eq dlmf=10.2.1` blocks or `[DLMF 10.2.1](dlmf:10.2.1)`.
3. Add any new DLMF number to `citations-verified.yaml` only after checking it on dlmf.nist.gov.
4. Put new mathematics in `src/numerics` with tests, then a widget in `src/widgets` (register it in `names.ts` and `registry.ts`).
5. Set `status: checked` only when the formulas on the page are exercised by tests, and say how in `verification`.
