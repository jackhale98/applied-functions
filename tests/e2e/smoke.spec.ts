import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // WebKit reports an aborted service-worker fetch during reload as a page error; it is not an app error.
  page.on('pageerror', (e) => { if (/sw\.js due to access control/.test(e.message)) return; throw e; });
});

test('home → search → application → function reference → back keeps state', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'What are you trying to work out?' })).toBeVisible();

  // Search in problem language.
  const q = page.locator('#q2');
  await q.fill('quenching a bar');
  await expect(page.locator('#qres2 a').first()).toContainText(/conduction/i);
  await page.locator('#qres2 a', { hasText: 'long cylinder' }).first().click();
  await expect(page).toHaveURL(/#\/t\/cylinder-conduction/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('long cylinder');

  // Change the radius: the URL records it and readouts update.
  const before = await page.locator('.readouts dd').first().textContent();
  const radius = page.locator('#cd-cylinder-L-n');
  await radius.fill('50');
  await radius.dispatchEvent('change');
  await expect(page.locator('.readouts dd').first()).not.toHaveText(before!);
  await expect(page).toHaveURL(/L=50/, { timeout: 2000 });

  // Follow an inline link to the zeros section of the Bessel page.
  await page.locator('article a.tlink[href*="sec=zeros"]').first().click();
  await expect(page).toHaveURL(/#\/t\/bessel-j/);
  await expect(page.locator('.backbar')).toContainText('Cylinder conduction');
  await expect(page.locator('.widget[data-widget="bessel-zeros"] table')).toBeVisible();

  // Back to the application with its state intact.
  await page.locator('.backbar button').click();
  await expect(page).toHaveURL(/#\/t\/cylinder-conduction.*L=50/);
  await expect(page.locator('#cd-cylinder-L-n')).toHaveValue('50');
});

test('heat-equation demo conserves heat while it runs', async ({ page }) => {
  await page.goto('./#/t/heat-equation');
  const w = page.locator('.widget[data-widget="diffusion-demo"]');
  await w.locator('.play').click();
  await page.waitForTimeout(600);
  await expect(w.locator('.st')).not.toHaveText('0');
  await expect(w.locator('.tot')).toHaveText('100.00 %');
});

test('domain page filters by geometry', async ({ page }) => {
  await page.goto('./#/d/thermal');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thermal');
  await page.locator('[data-facet="geometry"][data-v="cylinder"]').click();
  await expect(page.locator('.tlist .t').first()).toBeVisible();
  const titles = await page.locator('.tlist .t').allTextContents();
  expect(titles.join(' ')).toContain('long cylinder');
  expect(titles.join(' ')).not.toContain('plane wall');
});

test('every live page renders math and mounts its widgets', async ({ page }) => {
  for (const id of ['plane-wall-conduction', 'cylinder-conduction', 'heat-equation', 'separation-of-variables', 'fourier-series', 'bessel-j', 'mass-spring-damper', 'rlc-transient', 'second-order-ode', 'exponential-function', 'dc-motor-response', 'step-response', 'skin-effect', 'kelvin-functions', 'elliptic-integrals', 'current-loop-field', 'pendulum-large-amplitude', 'pulsatile-pipe-flow', 'fresnel-integrals', 'clothoid-paths', 'error-function', 'semi-infinite-heating', 'spherical-bessel', 'sphere-conduction', 'convective-cooling-biot', 'lumped-capacitance', 'root-finding', 'cantilever-natural-frequencies', 'beam-equation', 'hyperbolic-functions', 'straight-fin', 'modified-bessel', 'annular-fin', 'kaiser-window-filter', 'gamma-function', 'weibull-life', 'column-buckling', 'membrane-vibration', 'bessel-y', 'beam-deflection', 'beam-elastic-foundation', 'lambert-w', 'exponential-integral', 'colebrook-friction', 'diode-resistor', 'theis-well', 'needle-probe', 'airy-functions', 'rainbow', 'self-buckling-column', 'quantum-linear-well', 'legendre-polynomials', 'gauss-quadrature', 'sun-synchronous-orbit', 'chebyshev-polynomials', 'lowpass-filters', 'incomplete-gamma', 'reliability-demonstration', 'hertz-contact', 'jacobian-elliptic', 'knife-edge-diffraction', 'sampling-aliasing', 'bode-plot', 'hole-stress-concentration', 'thick-walled-cylinder', 'shaft-critical-speed', 'fourier-series', 'heat-equation', 'separation-of-variables', 'struve-functions', 'piston-radiation', 'mathieu-functions', 'parametric-resonance']) {
    await page.goto(`./#/t/${id}`);
    await expect(page.locator(`article[data-topic="${id}"] .katex`).first(), `${id} renders math`).toBeVisible(); // this page's article, not the previous one
    await expect(page.locator('.widget-loading')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // name the widest offenders, so a failure on a browser we cannot run locally says what to fix
    const culprits = overflow > 0 ? await page.evaluate(() => [...document.querySelectorAll('main *')].map((el) => [el, el.getBoundingClientRect()] as const)
      .filter(([el, r]) => r.right > innerWidth + 1 && r.width > 0 && !el.closest('.toc, .scroll, .tex, .katex-display, svg'))
      .slice(0, 6).map(([el, r]) => `${el.tagName}.${el.className} right=${Math.round(r.right)} “${(el.textContent ?? '').slice(0, 50)}”`).join(' | ')) : '';
    expect(overflow, `${id} horizontal overflow ${culprits}`).toBeLessThanOrEqual(0);
  }
});

test('time playback advances the clock', async ({ page }) => {
  await page.goto('./#/t/plane-wall-conduction');
  const w = page.locator('.widget[data-widget="conduction"]');
  const t0 = await w.locator('.tval').textContent();
  await w.locator('.play').click();
  await page.waitForTimeout(800);
  await w.locator('.play').click();
  await expect(w.locator('.tval')).not.toHaveText(t0!);
});

test('mechanical → electrical twin keeps natural frequency and damping ratio', async ({ page }) => {
  await page.goto('./#/t/mass-spring-damper');
  const w = page.locator('.widget[data-widget="oscillator"]');
  const fn = await w.locator('.key4 dd').nth(0).textContent();
  const zeta = await w.locator('.key4 dd').nth(1).textContent();
  await w.locator('.twin').click();
  await expect(page).toHaveURL(/#\/t\/rlc-transient\?/);
  const w2 = page.locator('.widget[data-widget="oscillator"]');
  await expect(w2.locator('.key4 dd').nth(0)).toHaveText(fn!);
  await expect(w2.locator('.key4 dd').nth(1)).toHaveText(zeta!);
  await expect(page.locator('.backbar')).toContainText('Mass–spring–damper');
});

test('skin effect: higher frequency raises AC resistance', async ({ page }) => {
  await page.goto('./#/t/skin-effect?d=2&f=1000&mat=cu');
  const w = page.locator('.widget[data-widget="skin-effect"]');
  const low = parseFloat((await w.locator('.key4 dd').nth(1).textContent())!);
  await page.goto('./#/t/skin-effect?d=2&f=100000&mat=cu');
  await expect(w.locator('.key4 dd').nth(1)).not.toHaveText(String(low));
  const high = parseFloat((await w.locator('.key4 dd').nth(1).textContent())!);
  expect(high).toBeGreaterThan(low);
});

test('clothoid turn: no transition means a step; a longer transition lowers the jerk; the slider range follows R·Δ', async ({ page }) => {
  await page.goto('./#/t/clothoid-paths?d=90&R=2&Ls=0&v=2&W=0.5');
  const w = page.locator('.widget[data-widget="clothoid-turn"]');
  await expect(w.locator('.key4 dd').nth(1)).toHaveText('step');
  await page.goto('./#/t/clothoid-paths?d=90&R=2&Ls=1&v=2&W=0.5');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('4.00'); // v³/(R·Ls) = 8/2
  const ls = w.locator('#ct-Ls-n');
  await ls.fill('2'); await ls.dispatchEvent('change');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('2.00');
  await expect(page).toHaveURL(/Ls=2/, { timeout: 2000 });
  await expect(w.locator('#ct-Ls-r')).toHaveAttribute('max', '3.142'); // R·Δ = 2·π/2
  await w.locator('.quick button', { hasText: 'Car on a bend' }).click();
  await expect(w.locator('#ct-R-n')).toHaveValue('200');
});

test('Fresnel explorer: values, method switch and the link to clothoid paths', async ({ page }) => {
  await page.goto('./#/t/fresnel-integrals?fx=1');
  const w = page.locator('.widget[data-widget="fresnel-explorer"]');
  await expect(w.locator('.big')).toContainText('C(1) = 0.779893'); // C(1), default 6 digits
  await expect(w.locator('.big')).not.toContainText('0.7798934');
  await expect(w.locator('dl')).toContainText('power series');
  await w.locator('.quick button', { hasText: '3' }).click();
  await expect(w.locator('dl')).toContainText('continued fraction');
  await w.locator('.quick button', { hasText: '6' }).click();
  await expect(w.locator('dl')).toContainText('asymptotic series');
  await expect(page).toHaveURL(/fx=6/, { timeout: 2000 });
  await page.locator('article a.tlink[href="#/t/clothoid-paths"]').first().click();
  await expect(page.locator('h1')).toContainText('clothoids');
});

test('error-function explorer: values, method switch, URL state', async ({ page }) => {
  await page.goto('./#/t/error-function?ex=0.5');
  const w = page.locator('.widget[data-widget="erf-explorer"]');
  await expect(w.locator('.big')).toContainText('erf(0.5) = 0.520500'); // 6 digits by default, trailing zeros kept
  await w.locator('.digits button', { hasText: '15' }).click();
  await expect(w.locator('.digits button', { hasText: '15' })).toHaveAttribute('aria-pressed', 'true');
  await expect(w.locator('.big')).toContainText('0.520499877813047'); // erf(0.5) in full
  await expect(w.locator('dl')).toContainText('power series');
  await w.locator('.quick button', { hasText: '3' }).click();
  await expect(w.locator('dl')).toContainText('continued fraction');
  await expect(w.locator('.big')).toContainText('2.20904969985854'); // erfc(3) = 2.209…e-5
  await expect(page).toHaveURL(/ex=3/, { timeout: 2000 });
  // the digits choice is remembered on other explorers
  await page.goto('./#/t/fresnel-integrals?fx=1');
  await expect(page.locator('.widget[data-widget="fresnel-explorer"] .big')).toContainText('0.779893400376823');
});

test('thick-body heating: switching the surface condition swaps controls and updates the readouts', async ({ page }) => {
  await page.goto('./#/t/semi-infinite-heating?bc=temperature&mat=steel&Ti=20&Ts=120&t=1&xp=5');
  const w = page.locator('.widget[data-widget="semi-infinite"]');
  await expect(w.locator('.key4 dd').first()).toContainText('120');
  await expect(w.locator('.key4 dd').nth(2)).toContainText('12.7 mm'); // 3.64√(αt) for steel at 1 s = 12.65 mm
  await expect(w.locator('[data-k="q0"]')).toBeHidden();
  await w.locator('#si-bc').selectOption('convection');
  await expect(w.locator('[data-k="h"]')).toBeVisible();
  await expect(w.locator('[data-k="Ts"]')).toBeHidden();
  await expect(page).toHaveURL(/bc=convection/, { timeout: 2000 });
  await w.locator('.quick button', { hasText: 'Concrete wall in a fire' }).click();
  await expect(w.locator('#si-mat')).toHaveValue('conc');
});

test('spherical Bessel explorer: method follows n and x, and the upward-recurrence readout shows the instability', async ({ page }) => {
  await page.goto('./#/t/spherical-bessel?sn=20&sx=5');
  const w = page.locator('.widget[data-widget="sph-bessel-explorer"]');
  await expect(w.locator('dl')).toContainText('downward recurrence');
  await expect(w.locator('dl')).toContainText('off by a factor of');
  await expect(w.locator('.big')).toContainText('5.42773'); // j_20(5) = 5.427727e-12, 6 digits
  await w.locator('.quick button', { hasText: /^2$/ }).click();
  await expect(page).toHaveURL(/sn=2/, { timeout: 2000 });
  const x = w.locator('#sb-x-n'); await x.fill('10'); await x.dispatchEvent('change');
  await expect(w.locator('dl')).toContainText('upward recurrence');
  await expect(w.locator('dl')).toContainText('agrees');
});

test('convective cooling: the quench preset has Bi ≈ 2.78; the lumped page opens on a small Bi; the root explorer follows Bi', async ({ page }) => {
  await page.goto('./#/t/convective-cooling-biot');
  const w = page.locator('.widget[data-widget="biot-cooling"]');
  await expect(w.locator('.key4 dd').first()).toHaveText('2.78'); // 5000 × 0.025 / 45
  await w.locator('#bc-g').selectOption('sphere');
  await expect(page).toHaveURL(/g=sphere/, { timeout: 2000 });
  const r = page.locator('.widget[data-widget="biot-roots"]');
  await expect(r.locator('.tb tbody tr').first()).toContainText('0.860334'); // wall, Bi = 1
  const bi = r.locator('#br-bi-n'); await bi.fill('100'); await bi.dispatchEvent('change');
  await expect(r.locator('.tb tbody tr').first()).toContainText('1.555245'); // approaches π/2 as Bi grows
  await page.goto('./#/t/lumped-capacitance');
  const l = page.locator('.widget[data-widget="biot-cooling"]');
  await expect(l.locator('.key4 dd').first()).toContainText('10'); // Bi on V/A ≈ 9.3 × 10⁻⁵
  await expect(l.locator('.key4 dd').nth(1)).toContainText('10.4 s'); // τ = ρcD/(6h) = 10.36 s with h = 60
});

test('root race: Newton from 0.2 lands on the second mode; the raw 14th-mode equation still brackets correctly', async ({ page }) => {
  await page.goto('./#/t/root-finding?eq=cant&x0=0.2');
  const w = page.locator('.widget[data-widget="root-race"]');
  const newtonRow = w.locator('.res tbody tr', { hasText: /^Newton/ });
  await expect(newtonRow).toContainText('4.69409113297'); // second mode, not 1.875
  await expect(w.locator('.res tbody tr', { hasText: 'Bisection' })).toContainText('1.87510406871');
  await w.locator('#rr-eq').selectOption('raw14');
  await expect(page).toHaveURL(/eq=raw14/, { timeout: 2000 });
  await expect(w.locator('.eqnote')).toContainText('rounding noise');
  await expect(w.locator('.res tbody tr', { hasText: 'Bisection' })).toContainText('42.41150082346');
});

test('cantilever: the robot-link preset carries 1 kg at 14.0 Hz, and 38.1 Hz without the payload', async ({ page }) => {
  await page.goto('./#/t/cantilever-natural-frequencies');
  const w = page.locator('.widget[data-widget="cantilever"]');
  await expect(w.locator('.key4 dd').first()).toContainText('14.0');
  const m = w.locator('#cb-M-n'); await m.fill('0'); await m.dispatchEvent('change');
  await expect(w.locator('.key4 dd').first()).toContainText('38.1');
  await expect(page).toHaveURL(/M=0/, { timeout: 2000 });
  await w.locator('#cb-kind').selectOption('rect');
  await expect(w.locator('[data-k="b"]')).toBeVisible(); await expect(w.locator('[data-k="D"]')).toBeHidden();
});

test('beam equation: supports change λ₁ and the frequency ratio; free–free reports two rigid-body modes', async ({ page }) => {
  await page.goto('./#/t/beam-equation');
  const w = page.locator('.widget[data-widget="beam-modes"]');
  await expect(w.locator('.key4 dd').first()).toContainText('1.87510'); // cantilever by default
  await w.getByRole('button', { name: 'Fixed–fixed' }).click();
  await expect(w.locator('.key4 dd').first()).toContainText('4.73004');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('6.36');
  await expect(page).toHaveURL(/le=clamped/, { timeout: 2000 });
  await w.locator('#bm-l').selectOption('free'); await w.locator('#bm-r').selectOption('free');
  await expect(w.locator('.key4 dd').first()).toContainText('4.73004');
  await expect(w.locator('.key4 dd').nth(3)).toContainText('2');
  await expect(w.locator('.eqn')).toContainText('cos λ cosh λ = 1');
  await w.locator('#bm-l').selectOption('pinned'); await w.locator('#bm-r').selectOption('pinned');
  await expect(w.locator('.key4 dd').nth(2)).toContainText('4.00');
});

test('hyperbolic explorer: cosh − sinh computed directly is 0 at x = 20, while e^−x is not', async ({ page }) => {
  await page.goto('./#/t/hyperbolic-functions');
  const w = page.locator('.widget[data-widget="hyperbolic-explorer"]');
  await expect(w.locator('.big')).toContainText('cosh(1) = 1.54308');
  await w.getByRole('button', { name: '20', exact: true }).click();
  await expect(page).toHaveURL(/hx=20/, { timeout: 2000 });
  const dl = w.locator('.evalbox dl');
  await expect(dl).toContainText('2.06115 × 10⁻⁹');
  await expect(dl.locator('dd').nth(3)).toContainText('0');
});

test('straight fin: the aluminium pin is 96 % efficient; insulated tip and plate shape switch', async ({ page }) => {
  await page.goto('./#/t/straight-fin');
  const w = page.locator('.widget[data-widget="straight-fin"]');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('96.4'); // η, convective tip
  await w.locator('#fn-kind').selectOption('plate');
  await expect(w.locator('[data-k="w"]')).toBeVisible(); await expect(w.locator('[data-k="D"]')).toBeHidden();
  await expect(page).toHaveURL(/kind=plate/, { timeout: 2000 });
});

test('annular fin and modified Bessel explorer: 95.9 % on a 25 mm tube; I₀(1) = 1.26607', async ({ page }) => {
  await page.goto('./#/t/annular-fin');
  const a = page.locator('.widget[data-widget="annular-fin"]');
  await expect(a.locator('.key4 dd').nth(1)).toContainText('95.9');
  await expect(a.locator('.key4 dd').nth(2)).toContainText('97');
  await a.locator('.quick button', { hasText: '80 mm' }).click();
  await expect(a.locator('.key4 dd').nth(1)).toContainText('79.4');
  await page.goto('./#/t/modified-bessel');
  const m = page.locator('.widget[data-widget="modbessel-explorer"]');
  await expect(m.locator('.big')).toContainText('1.26607');
  await m.locator('.quick button', { hasText: 'x = 700' }).click();
  await expect(m.locator('.evalbox dl')).toContainText('Miller');
});

test('Kaiser filter: the vibration preset needs 74 taps and lands just short; the 2 dB margin meets 60 dB', async ({ page }) => {
  await page.goto('./#/t/kaiser-window-filter');
  const w = page.locator('.widget[data-widget="kaiser-filter"]');
  await expect(w.locator('.key4 dd').first()).toContainText('74');
  await expect(w.locator('.key4 dd').nth(2)).toContainText('short');
  await w.locator('#kf-mg').check();
  await expect(w.locator('.key4 dd').nth(2)).toContainText('✓');
  await expect(page).toHaveURL(/mg=1/, { timeout: 2000 });
});

test('header: the full name fits beside the icon buttons, and search opens as a popup', async ({ page }) => {
  await page.goto('./#/');
  const brand = (await page.locator('.brand').boundingBox())!, btn = (await page.locator('#searchBtn').boundingBox())!;
  expect(brand.x + brand.width).toBeLessThanOrEqual(btn.x);
  await expect(page.locator('.brand')).toContainText('Applied Functions');
  await page.locator('#searchBtn').click();
  await expect(page.locator('#searchPop')).toBeVisible();
  await expect(page.locator('#q')).toBeFocused();
  await page.locator('#q').fill('annular');
  await expect(page.locator('#qres a').first()).toContainText('Annular fin');
  await page.keyboard.press('Escape');
  await expect(page.locator('#searchPop')).toBeHidden();
  await page.locator('#searchBtn').click();
  await page.locator('#q').fill('kaiser');
  await page.locator('#qres a', { hasText: 'Kaiser' }).first().click();
  await expect(page).toHaveURL(/kaiser-window-filter/);
  await expect(page.locator('#searchPop')).toBeHidden();
});

test('home: stats, new pages and problem areas link to live pages', async ({ page }) => {
  await page.goto('./#/');
  await expect(page.locator('.stats li').first()).toContainText('problems you can work');
  await expect(page.locator('.tiles.recent a').first()).toHaveAttribute('href', /ship-wake/);
  await page.locator('.areas2 a', { hasText: 'Straight fin' }).click();
  await expect(page.locator('.widget[data-widget="straight-fin"]')).toBeVisible();
});

test('gamma and Weibull: Γ(4.5) = 11.6317; β = 1.5 mean is 4.05 × B10', async ({ page }) => {
  await page.goto('./#/t/gamma-function');
  const g = page.locator('.widget[data-widget="gamma-explorer"]');
  await expect(g.locator('.big')).toContainText('11.6317');
  await g.locator('.quick button', { hasText: '171.7' }).click();
  await expect(g.locator('.big')).toContainText('overflow');
  await page.goto('./#/t/weibull-life');
  const w = page.locator('.widget[data-widget="weibull-life"]');
  await expect(w.locator('.key4 dd').nth(3)).toContainText('4.05');
  await w.locator('.quick button', { hasText: 'Random' }).click();
  await expect(w.locator('.key4 dd').nth(3)).toContainText('9.49');
});

test('column buckling: the 1 m rod buckles at 15.5 kN (Euler); 300 mm long it is in the Johnson range', async ({ page }) => {
  await page.goto('./#/t/column-buckling');
  const w = page.locator('.widget[data-widget="buckling"]');
  await expect(w.locator('.key4 dd').first()).toContainText('15.5');
  await expect(w.locator('.key4 dd').nth(3)).toContainText('Euler');
  await w.locator('.quick button', { hasText: '300 mm' }).click();
  await expect(w.locator('.key4 dd').first()).toContainText('69.6');
  await expect(w.locator('.key4 dd').nth(3)).toContainText('Johnson');
});

test('membrane: the (1, 1) mode is 1.593 times the fundamental; choosing a row shows that mode', async ({ page }) => {
  await page.goto('./#/t/membrane-vibration');
  const w = page.locator('.widget[data-widget="membrane-modes"]');
  await expect(w.locator('.key4 dd').nth(2)).toContainText('1.593');
  await w.locator('tbody tr', { hasText: '(0, 2)' }).click();
  await expect(w.locator('.key4 dd').nth(2)).toContainText('2.295');
  await expect(page).toHaveURL(/mode=3/, { timeout: 2000 });
  // The parameters must visibly move something: doubling √T doubles every frequency and slides the chosen mode right
  await expect(w.locator('.mhz')).toContainText('(0, 2) at 436.6 Hz');
  const x0 = Number(await w.locator('svg.spec circle.dotr').getAttribute('cx'));
  await page.fill('#mb2-T-n', '8000'); await page.dispatchEvent('#mb2-T-n', 'change');
  await expect(w.locator('.mhz')).toContainText('(0, 2) at 873.1 Hz');
  await expect.poll(async () => Number(await w.locator('svg.spec circle.dotr').getAttribute('cx'))).toBeGreaterThan(x0 + 10);
});

test('kaiser: a pass-band edge above the stop-band edge is adjusted, not a crash', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/t/kaiser-window-filter');
  const w = page.locator('.widget[data-widget="kaiser-filter"]');
  await expect(w.locator('.key4 dd').first()).toBeVisible();
  await page.fill('#kf-fs-n', '96000'); await page.dispatchEvent('#kf-fs-n', 'change');
  await page.fill('#kf-fst-n', '20000'); await page.dispatchEvent('#kf-fst-n', 'change');
  await page.fill('#kf-fp-n', '30000'); await page.dispatchEvent('#kf-fp-n', 'change');
  await expect(w.locator('.rest')).toContainText('must lie above the pass-band edge');
  await page.fill('#kf-fst-n', '30001'); await page.dispatchEvent('#kf-fst-n', 'change'); // a 1 Hz transition: thousands of taps
  await expect(w.locator('.key4 dd').first()).toContainText('capped');
  expect(errors).toEqual([]);
});

test('dc motor: changing the supply voltage changes the dial, not just the plots', async ({ page }) => {
  await page.goto('./#/t/dc-motor-response');
  const dial = page.locator('.widget[data-widget="dc-motor"] canvas.dial');
  await expect(dial).toBeVisible();
  await page.waitForTimeout(300);
  const before = await dial.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.fill('#dm-V-n', '24'); await page.dispatchEvent('#dm-V-n', 'change');
  await expect.poll(() => dial.evaluate((c: HTMLCanvasElement) => c.toDataURL())).not.toBe(before);
});

test('Bessel Y: Y₀(2.5) = 0.498070 with the Wronskian check; the coax TE₁₁ preset gives 19.40 GHz', async ({ page }) => {
  await page.goto('./#/t/bessel-y');
  const w = page.locator('.widget[data-widget="bessel-y-explorer"]');
  await expect(w.locator('.big')).toContainText('0.498070');
  await expect(w.locator('dl')).toContainText('1.000000000000000');
  const a = page.locator('.widget[data-widget="annulus-modes"]');
  await a.locator('.quick button', { hasText: 'TE₁₁' }).click();
  await expect(a.locator('.key4')).toContainText('19.40 GHz');
  await a.locator('tbody tr').nth(2).click();
  await expect(a.locator('.mname')).toContainText('m = 3');
});

test('beam deflection: robot link sags 5.74 mm; a pinned–free beam is refused with a warning', async ({ page }) => {
  await page.goto('./#/t/beam-deflection');
  const w = page.locator('.widget[data-widget="beam-static"]');
  await expect(w.locator('.key4 dd').first()).toContainText('5.74');
  await expect(w.locator('.scene svg')).toBeVisible();
  await w.locator('#bs-le').selectOption('pinned');
  await expect(w.locator('.warn')).toBeVisible();
  await w.locator('#bs-re').selectOption('pinned');
  await expect(w.locator('.warn')).toBeHidden();
  await expect(w.locator('.scene svg')).toBeVisible();
});

test('elastic foundation: a 98 kN wheel deflects the rail 1.55 mm; a second wheel 2.5 m away relieves it', async ({ page }) => {
  await page.goto('./#/t/beam-elastic-foundation');
  const w = page.locator('.widget[data-widget="beam-foundation"]');
  await expect(w.locator('.key4 dd').first()).toContainText('1.55');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('22.8');
  await w.locator('.quick button', { hasText: 'two wheels' }).click();
  await expect(w.locator('.key4 dd').nth(1)).toContainText('20.7');
  await w.locator('.quick button', { hasText: 'Floating' }).click();
  await expect(w.locator('.scene svg')).toBeVisible();
});

test('application pages show a drawing of the real object as well as plots', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => { if (!/sw\.js/.test(e.message)) errors.push(e.message); });
  const pages: [string, string][] = [
    ['straight-fin', '.scene svg'], ['annular-fin', '.scene svg'], ['column-buckling', '.scene svg'], ['cantilever-natural-frequencies', '.scene svg'],
    ['convective-cooling-biot', 'canvas.body'], ['semi-infinite-heating', '.scene svg'], ['weibull-life', '.scene svg'], ['step-response', '.stage svg'],
    ['kaiser-window-filter', '.scope svg'], ['pulsatile-pipe-flow', '.pipe svg'], ['beam-deflection', '.scene svg'], ['beam-elastic-foundation', '.scene svg'],
    ['colebrook-friction', '.scene svg'], ['diode-resistor', '.scene svg'], ['theis-well', '.scene svg'], ['needle-probe', '.scene svg'], ['rainbow', 'canvas.sky'], ['self-buckling-column', '.scene svg'], ['quantum-linear-well', '.scene svg'], ['sun-synchronous-orbit', '.scene svg'], ['lowpass-filters', '.scene svg'], ['reliability-demonstration', '.scene svg'], ['hertz-contact', '.scene svg'], ['knife-edge-diffraction', '.scene svg'], ['bode-plot', '.scene svg'], ['shaft-critical-speed', '.scene svg'],
  ];
  for (const [id, sel] of pages) {
    await page.goto(`./#/t/${id}`);
    // measured in one step: the animated drawings replace their markup many times a second
    await expect.poll(() => page.evaluate((q) => document.querySelector(q)?.getBoundingClientRect().height ?? 0, `article[data-topic="${id}"] .widget ${sel}`), { message: id }).toBeGreaterThan(80);
  }
  expect(errors).toEqual([]);
});

test('drawings follow the controls: the column bows more as the load rises; the cantilever shows the chosen mode', async ({ page }) => {
  await page.goto('./#/t/column-buckling');
  const w = page.locator('.widget[data-widget="buckling"]');
  await expect(w.locator('.scene')).toContainText('largest bow');
  const bow = async () => Number((await w.locator('.scene text').filter({ hasText: 'largest bow' }).textContent())!.match(/[\d.]+/)![0]);
  const b0 = await bow();
  await page.fill('#bk-P-n', '12'); await page.dispatchEvent('#bk-P-n', 'change');
  await expect.poll(bow).toBeGreaterThan(b0 * 1.5);
  await page.goto('./#/t/cantilever-natural-frequencies');
  const c = page.locator('.widget[data-widget="cantilever"]');
  await c.locator('.seg button', { hasText: '3' }).click();
  await expect(c.locator('.scene')).toContainText('mode 3');
});

test('Lambert W and E₁ explorers: W₀(1) = 0.567143, the branch-point slider, E₁(1) = 0.219384', async ({ page }) => {
  await page.goto('./#/t/lambert-w');
  const w = page.locator('.widget[data-widget="lambert-explorer"]');
  await expect(w.locator('.big')).toContainText('0.567143');
  await w.locator('.quick button', { hasText: '10⁻¹²' }).click();
  await expect(w.locator('.big')).toContainText('W₋₁');
  await expect(w.locator('dl')).toContainText('branch series');
  await page.goto('./#/t/exponential-integral');
  const e = page.locator('.widget[data-widget="expint-explorer"]');
  await e.getByRole('button', { name: 'x = 1', exact: true }).click();
  await expect(e.locator('.big')).toContainText('0.219384');
});

test('pipe friction, diode, well and needle probe: worked numbers on the pages', async ({ page }) => {
  await page.goto('./#/t/colebrook-friction');
  const p = page.locator('.widget[data-widget="pipe-friction"]');
  await expect(p.locator('.key4 dd').first()).toContainText('0.01741');
  await expect(p.locator('.key4 dd').nth(1)).toContainText('12.7');
  await page.goto('./#/t/diode-resistor');
  const d = page.locator('.widget[data-widget="diode-resistor"]');
  await expect(d.locator('.key4 dd').first()).toContainText('4.354 mA');
  await d.locator('.quick button', { hasText: '10 Ω' }).click();
  await expect(d.locator('.key4 dd').first()).toContainText('27.16 mA');
  await page.goto('./#/t/theis-well');
  const t = page.locator('.widget[data-widget="theis-well"]');
  await expect(t.locator('.key4 dd').first()).toContainText('1.93');
  await page.goto('./#/t/needle-probe');
  const n = page.locator('.widget[data-widget="needle-probe"]');
  await expect(n.locator('.key4 dd').nth(1)).toContainText('+0.45 %');
  await n.locator('.quick button', { hasText: 'too early' }).click();
  await expect(n.locator('.key4 dd').nth(1)).toContainText('+30 %');
});

test('phone sliders: a tap on the track sets the value, a sideways drag moves it, a vertical drag scrolls and leaves it alone', async ({ page, context, hasTouch, browserName }) => {
  test.skip(!hasTouch || browserName !== 'chromium', 'touch dispatch through CDP (Chromium phone profile)');
  await page.goto('./#/t/theis-well');
  const r = page.locator('#tw-Q-r'); await r.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -100));
  const cdp = await context.newCDPSession(page);
  const touch = async (pts: { x: number; y: number }[]) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
    for (const q of pts.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(200);
  };
  const b = (await r.boundingBox())!, y = b.y + b.height / 2;
  await touch([{ x: b.x + b.width * 0.15, y }]);
  expect(+(await r.inputValue())).toBeLessThan(200);
  await touch(Array.from({ length: 10 }, (_, i) => ({ x: b.x + b.width * (0.15 + i * 0.07), y })));
  expect(+(await r.inputValue())).toBeGreaterThan(700);
  const v = await r.inputValue(), sy = await page.evaluate(() => scrollY), b2 = (await r.boundingBox())!;
  await touch(Array.from({ length: 10 }, (_, i) => ({ x: b2.x + b2.width * 0.3, y: b2.y + b2.height / 2 - i * 25 })));
  expect(await r.inputValue()).toBe(v);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(sy + 100);
});

test('a control being used stays put when readouts above it change height (Safari has no scroll anchoring)', async ({ page }) => {
  await page.addInitScript(() => { const st = document.createElement('style'); st.textContent = '*{overflow-anchor:none !important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
  await page.goto('./#/t/theis-well');
  const r = page.locator('#tw-r-n');
  await r.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, 150));
  for (const v of ['1580', '569', '50', '3000']) {
    const before = (await r.boundingBox())!.y;
    await r.fill(v); await r.press('Enter');
    await expect.poll(async () => Math.abs((await r.boundingBox())!.y - before), { message: v }).toBeLessThan(1.5);
  }
});

test('home: the showcase shows four fields at once, compactly, and the self-buckling and rainbow sliders change the readouts', async ({ page }) => {
  await page.goto('./#/');
  const tiles = page.locator('#heroGrid .heroTile');
  await expect(tiles).toHaveCount(4);
  for (const [i, href] of [[0, 'cylinder-conduction'], [1, 'membrane-vibration'], [2, 'rainbow'], [3, 'current-loop-field']] as [number, string][]) {
    await expect(tiles.nth(i)).toHaveAttribute('href', new RegExp(href));
    await expect.poll(() => tiles.nth(i).locator('canvas').evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(50); // drawn
  }
  const g = (await page.locator('#heroGrid').boundingBox())!, vp = page.viewportSize()!;
  expect(g.height).toBeLessThan(vp.width < 600 ? 0.45 * vp.height : 400); // all four at once, without a long page
  await expect(page.locator('.tiles a[href*="lambert-w"] path').first()).toHaveAttribute('d', /L/);
  await page.goto('./#/t/self-buckling-column');
  const h = page.locator('.widget[data-widget="self-buckling"]');
  await expect(h.locator('.key4 dd').nth(2)).toContainText('4.00');
  await h.locator('#hc-P-n').fill('1000'); await h.locator('#hc-P-n').press('Enter');
  await expect(h.locator('.key4 dd').nth(2)).toContainText('buckles');
  await page.goto('./#/t/rainbow');
  const r = page.locator('.widget[data-widget="rainbow"]');
  const top = await r.locator('.key4 dd').nth(3).textContent();
  await r.locator('#rb-sun-n').fill('30'); await r.locator('#rb-sun-n').press('Enter');
  await expect(r.locator('.key4 dd').nth(3)).not.toHaveText(top!);
});

test('Legendre pages: explorer values, the Gauss race and the Sun-synchronous inclination', async ({ page }) => {
  await page.goto('./#/t/legendre-polynomials');
  const l = page.locator('.widget[data-widget="legendre-explorer"]');
  await l.locator('.quick button').first().click();
  await expect(l.locator('.big')).toContainText('−0.125');
  await page.goto('./#/t/gauss-quadrature');
  const g = page.locator('.widget[data-widget="gauss-race"]');
  await g.locator('#gr-n-n').fill('11'); await g.locator('#gr-n-n').press('Enter');
  await expect(g.locator('.key4 dd').nth(2)).toContainText('0.041');
  await g.locator('#gr-fn').selectOption('kink');
  await expect(g.locator('.gr-note')).toContainText('kink');
  await page.goto('./#/t/sun-synchronous-orbit');
  const o = page.locator('.widget[data-widget="sun-sync"]');
  await expect(o.locator('.key4 dd').nth(1)).toContainText('98.208');
  await o.locator('.quick button', { hasText: 'ISS' }).click();
  await expect(o.locator('.key4 dd').first()).toContainText('−4.9');
  await o.locator('button.mk').click();
  await expect(o.locator('#ss-i-n')).toHaveValue(/9\d\./);
});

test('Airy pages: explorer values, rainbow angles, self-buckling height, neutron levels', async ({ page }) => {
  await page.goto('./#/t/airy-functions');
  const a = page.locator('.widget[data-widget="airy-explorer"]');
  await a.getByRole('button', { name: 'x = 0', exact: true }).click();
  await expect(a.locator('.big')).toContainText('0.355028');
  await expect(a.locator('.big')).toContainText('0.614927');
  await page.goto('./#/t/rainbow');
  const r = page.locator('.widget[data-widget="rainbow"]');
  await expect(r.locator('.key4 dd').nth(1)).toContainText('41.89°');
  await expect(r.locator('.key4 dd').nth(2)).toContainText('0.677°');
  await r.locator('.quick button', { hasText: 'Fogbow' }).click();
  await expect(r.locator('.key4 dd').nth(2)).not.toContainText('0.677°');
  await page.goto('./#/t/self-buckling-column');
  const h = page.locator('.widget[data-widget="self-buckling"]');
  await expect(h.locator('.key4 dd').first()).toContainText('20.2');
  await expect(h.locator('.key4 dd').nth(1)).toContainText('600');
  await h.locator('.quick button', { hasText: 'Timber pole' }).click();
  await expect(h.locator('.key4 dd').first()).toContainText('21.5');
  await page.goto('./#/t/quantum-linear-well');
  const q = page.locator('.widget[data-widget="quantum-well"]');
  await expect(q.locator('.key4 dd').first()).toContainText('1.407');
  await expect(q.locator('.key4 dd').nth(1)).toContainText('13.72');
  await q.locator('.quick button[data-p="si10"]').click();
  await expect(q.locator('.key4 dd').first()).toContainText('174.5');
});

test('step design: dragging the pole updates the verdict', async ({ page, hasTouch }) => {
  await page.goto('./#/t/step-response');
  const w = page.locator('.widget[data-widget="step-design"]');
  const before = await w.locator('.verdict dd').first().textContent();
  const plane = w.locator('svg.splane');
  await plane.scrollIntoViewIfNeeded(); // WebKit drops input aimed at points outside the viewport
  const box = (await plane.boundingBox())!;
  const x = box.x + box.width * 0.2, y = box.y + box.height * 0.45;
  if (hasTouch) await page.touchscreen.tap(x, y); // phones: a finger, as a reader would use it
  else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); }
  await expect(w.locator('.verdict dd').first()).not.toHaveText(before!);
});

test('phone: nothing floats until the reader pins the plot', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'dock is for narrow screens');
  await page.goto('./#/t/cylinder-conduction');
  await page.evaluate(() => localStorage.removeItem('af-pin-plots'));
  await page.reload();
  await expect(page.locator('.widget-loading')).toHaveCount(0);
  await page.waitForTimeout(300);
  const pin = page.locator('.widget figure[data-dock="primary"] .pinbtn');
  await expect(pin).toBeVisible();
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await page.locator('.widget figure[data-dock="primary"]').evaluate((f) => window.scrollTo(0, f.getBoundingClientRect().bottom + window.scrollY - 60));
  await page.waitForTimeout(400);
  await expect(page.locator('.dock')).toBeHidden();
  // pinning makes it follow; Unpin in the dock stops it again
  await page.evaluate(() => window.scrollTo(0, 0));
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.widget figure[data-dock="primary"]').evaluate((f) => window.scrollTo(0, f.getBoundingClientRect().bottom + window.scrollY - 60));
  await expect(page.locator('.dock')).toBeVisible();
  await page.locator('.dock .dunpin').click();
  await expect(page.locator('.dock')).toBeHidden();
  await expect(page.locator('.dock-ph')).toHaveCount(0);
});

test('phone: pinning and unpinning a plot does not move the rest of the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'dock is for narrow screens');
  await page.goto('./#/t/cantilever-natural-frequencies');
  await page.evaluate(() => localStorage.setItem('af-pin-plots', '1'));
  await page.reload();
  await expect(page.locator('.widget-loading')).toHaveCount(0);
  await page.waitForTimeout(300);
  const ctl = page.locator('.widget .ctl');
  const docTop = () => ctl.evaluate((c) => c.getBoundingClientRect().top + window.scrollY); // position on the page, independent of scrolling
  const h = () => page.evaluate(() => document.documentElement.scrollHeight);
  const top0 = await docTop(), h0 = await h();
  await ctl.evaluate((c) => window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY + 80));
  await expect(page.locator('.dock')).toBeVisible();
  await page.waitForTimeout(400);
  expect(Math.abs((await docTop()) - top0)).toBeLessThanOrEqual(1); // the placeholder keeps the full height, margins included
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('.dock')).toBeHidden();
  await page.waitForTimeout(500); // the figure has gone home
  expect(Math.abs((await docTop()) - top0)).toBeLessThanOrEqual(1);
  expect(Math.abs((await h()) - h0)).toBeLessThanOrEqual(1); // and is back at full size, not the dock's compact height
});

test('phone: plots stay pinned while scrolling through the controls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'dock is for narrow screens');
  await page.goto('./#/t/cylinder-conduction');
  await page.evaluate(() => localStorage.setItem('af-pin-plots', '1')); // the reader has chosen to pin
  await page.reload(); // one load with the choice in place (a second navigation here would abort this load's requests, which WebKit reports as page errors)
  // Regression (reported on iPhone): the dock must appear as soon as the plot leaves the screen
  // while the first controls are visible, not only after scrolling past the controls.
  await expect(page.locator('.widget-loading')).toHaveCount(0);
  await page.waitForTimeout(300); // let the router finish restoring scroll before we scroll
  await page.locator('.widget figure[data-dock="primary"]').evaluate((f) => window.scrollTo(0, f.getBoundingClientRect().bottom + window.scrollY - 60));
  const firstControlTop = await page.locator('.widget .ctl').evaluate((c) => c.getBoundingClientRect().top);
  expect(firstControlTop).toBeGreaterThan(60); // controls not yet scrolled under the header
  await expect(page.locator('.dock')).toBeVisible();
  await expect(page.locator('.dock .dsel option:checked')).toHaveText('Temperature profile');
  await page.goto('./#/t/mass-spring-damper');
  await expect(page.locator('.widget-loading')).toHaveCount(0);
  await page.waitForTimeout(300);
  const ctl = page.locator('.widget .ctl');
  await ctl.evaluate((c) => window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY + 80));
  const dock = page.locator('.dock');
  await expect(dock).toBeVisible();
  await expect(dock.locator('.dsel option:checked')).toHaveText('Response');
  // The dropdown switches the pinned plot
  await dock.locator('.dsel').selectOption({ label: 'Poles' });
  await expect(dock.locator('svg.chart.pz')).toBeVisible();
  await dock.locator('.dsel').selectOption({ label: 'Response' });
  await expect(dock.locator('svg.chart.resp')).toBeVisible();
  // Changing a control redraws the pinned plot
  const before = await dock.locator('svg.chart.resp path.s1').getAttribute('d');
  await page.fill('#os-mechanical-c-n', '60'); await page.dispatchEvent('#os-mechanical-c-n', 'change');
  await expect.poll(() => dock.locator('svg.chart.resp path.s1').getAttribute('d')).not.toBe(before);
  // All pins every plot; scrolling back to the top puts everything back
  await dock.locator('.dexp').click();
  await expect(dock.locator('.dbody > *')).toHaveCount(5);
  // All mode must not pan sideways (reported on iPhone): no horizontal scroll range, vertical gestures only.
  const pan = await dock.locator('.dbody').evaluate((d) => ({ extra: d.scrollWidth - d.clientWidth, ox: getComputedStyle(d).overflowX, ta: getComputedStyle(d).touchAction }));
  expect(pan.extra).toBeLessThanOrEqual(0);
  expect(pan.ox).toBe('hidden');
  expect(pan.ta).toBe('pan-y');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(dock).toBeHidden();
  await expect(page.locator('.dock-ph')).toHaveCount(0);
});

test('coil field: moving the sensor off the axis changes the radial field', async ({ page }) => {
  await page.goto('./#/t/current-loop-field');
  const w = page.locator('.widget[data-widget="coil-field"]');
  const br = w.locator('.key4 dd').nth(2);
  const before = await br.textContent();
  const box = (await w.locator('canvas.map').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.2);
  await expect(br).not.toHaveText(before!);
});

test('map: choosing a function shows applications in other fields reached through it', async ({ page }) => {
  await page.goto('./#/map?focus=kelvin-functions');
  const panel = page.locator('.mappanel');
  await expect(panel).toContainText('Kelvin functions');
  await expect(panel).toContainText('Pulsatile pipe flow');
  await expect(panel).toContainText('Skin effect');
  await page.locator('.mappanel [data-clear]').click();
  await expect(panel).toContainText(/Start (anywhere|with a problem area)/);
  await expect(page).not.toHaveURL(/focus=/);
});

test('cross-field: proven twin table, cited uses, DLMF coverage and chapter search', async ({ page }) => {
  await page.goto('./#/t/skin-effect');
  await expect(page.locator('.twin table')).toContainText('Stokes layer');
  await expect(page.locator('.twin .proof')).toContainText('Proven by a test');
  await page.goto('./#/t/bessel-j');
  await expect(page.locator('h1')).toContainText('Bessel function');
  expect(await page.locator('.elsewhere .use').count()).toBeGreaterThanOrEqual(6);
  await page.goto('./#/coverage');
  await expect(page.locator('.covlist > li')).toHaveCount(36);
  await page.goto('./#/search?q=blood%20flow');
  await expect(page.locator('main .tlist li').first()).toContainText('Womersley flow');
  await page.goto('./#/search?q=painlev'); // a chapter without a page of its own
  await expect(page.locator('main')).toContainText('Painlevé Transcendents');
  await page.goto('./#/search?q=mathieu');
  await expect(page.locator('main .tlist')).toContainText('Mathieu functions');
});

test('fast navigation: a page still loading does not overwrite the next one', async ({ page }) => {
  await page.goto('./#/t/skin-effect');
  await expect(page.locator('h1')).toContainText('Skin effect');
  await page.goto('./#/t/bessel-j');
  await page.goto('./#/coverage'); // immediately, before the Bessel page has loaded
  await expect(page.locator('h1')).toHaveText('Coverage of the DLMF');
  await page.waitForTimeout(800);
  await expect(page.locator('h1')).toHaveText('Coverage of the DLMF');
});

test('text size: the reader can enlarge all text, and the choice is remembered', async ({ page }) => {
  await page.goto('./#/t/plane-wall-conduction');
  const body = async () => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  expect(await body()).toBeCloseTo(16, 5);
  await page.locator('#textBtn').click();
  await expect(page.locator('#textMenu')).toBeVisible();
  await page.locator('#textMenu [data-size="1.3"]').click();
  await expect.poll(body).toBeCloseTo(20.8, 5);
  await expect(page.locator('#textBtn')).toHaveAttribute('aria-label', 'Text size: largest');
  await page.keyboard.press('Escape');
  await expect(page.locator('#textMenu')).toBeHidden();
  await page.reload();
  await expect.poll(body).toBeCloseTo(20.8, 5);
  await page.locator('#textBtn').click();
  await page.locator('#textMenu [data-size="1"]').click();
  await expect.poll(body).toBeCloseTo(16, 5);
});

test('map: full screen fills the window and Escape or the button returns to the page', async ({ page }) => {
  await page.goto('./#/map');
  const btn = page.locator('.mapzoom [data-z="full"]');
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await btn.click();
  await expect(page.locator('.mapstage')).toHaveClass(/full/);
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await expect(btn).toHaveAttribute('aria-label', 'Exit full screen');
  const vp = page.viewportSize()!;
  await expect.poll(async () => (await page.locator('canvas.mapcv').boundingBox())!.height).toBeGreaterThan(vp.height * 0.95);
  await page.keyboard.press('Escape');
  await expect(page.locator('.mapstage')).not.toHaveClass(/full/);
  await btn.click();
  await expect(page.locator('.mapstage')).toHaveClass(/full/);
  await page.locator('.mapzoom [data-z="full"]').click();
  await expect(page.locator('.mapstage')).not.toHaveClass(/full/);
  await expect(page.locator('html')).not.toHaveClass(/mapfull/);
});

test('map: wheel zooms the map, not the page; find chooses a node and shows its card', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'no mouse wheel on touch devices; pinch is tested separately');
  await page.goto('./#/map');
  const cv = page.locator('canvas.mapcv');
  await expect(cv).toHaveAttribute('data-k', /\d/);
  const k0 = Number(await cv.getAttribute('data-k'));
  const box = (await cv.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => Number(await cv.getAttribute('data-k'))).toBeGreaterThan(k0 * 1.3);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
  await page.locator('.mapfind input').fill('Skin effect');
  await page.locator('.mapfind input').press('Enter');
  await expect(page.locator('.mapcard')).toBeVisible();
  await expect(page.locator('.mapcard')).toContainText('Skin effect');
  await expect(page).toHaveURL(/focus=skin-effect/);
});

test('map: a tap chooses a node and shows its card; a second tap on it opens the page', async ({ page, hasTouch, isMobile }) => {
  const [id, name] = isMobile ? ['gamma-function', 'Gamma function'] : ['error-function', 'Error function']; // the phone's overview shows only widely shared functions
  await page.addInitScript(() => localStorage.setItem('af-debug-map', '1'));
  await page.goto('./#/map');
  const cv = page.locator('canvas.mapcv');
  await cv.scrollIntoViewIfNeeded();
  await expect(cv).toHaveAttribute('data-k', /\d/);
  const at = async () => {
    const m = await page.evaluate(() => (window as unknown as { __map: () => { k: number; tx: number; ty: number; nodes: [string, number, number][] } }).__map());
    const n = m.nodes.find((x) => x[0] === id)!, b = (await cv.boundingBox())!;
    return [b.x + m.tx + m.k * n[1], b.y + m.ty + m.k * n[2]] as const;
  };
  const tap = async () => { const [x, y] = await at(); if (hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  await tap();
  await expect(page.locator('.mapcard')).toContainText(name);
  await page.waitForTimeout(900); // the camera animates to the neighbourhood (and stay clear of any double-tap window)
  const [x, y] = await at();
  expect(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.tagName, [x, y])).toBe('CANVAS'); // not under the card or buttons
  await tap();
  await expect(page).toHaveURL(new RegExp(`#/t/${id}`));
});
test('map: two-finger pinch zooms the map and leaves the page at its normal scale', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium', 'touch emulation through CDP');
  await page.goto('./#/map');
  const cv = page.locator('canvas.mapcv');
  await cv.scrollIntoViewIfNeeded();
  await expect(cv).toHaveAttribute('data-k', /\d/);
  const k0 = Number(await cv.getAttribute('data-k'));
  const b = (await cv.boundingBox())!, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [[cx - 30 - 8 * i, cy], [cx + 30 + 8 * i, cy]]);
  await touch('touchEnd', []);
  await expect.poll(async () => Number(await cv.getAttribute('data-k'))).toBeGreaterThan(k0 * 2);
  expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
});

test('every plot fills its widget on every page (no squeezed columns)', async ({ page }) => {
  const idx = await (await page.request.get('./content/index.json')).json();
  for (const t of idx.topics.filter((x: { live: boolean }) => x.live)) {
    await page.goto(`./#/t/${t.id}`);
    await expect(page.locator(`article[data-topic="${t.id}"]`)).toBeVisible(); // this page, not the one before
    await expect(page.locator('.widget-loading')).toHaveCount(0);
    const worst = () => page.evaluate(() => Math.min(1, ...[...document.querySelectorAll<HTMLElement>('.widget')].flatMap((w) => {
      const ww = w.getBoundingClientRect().width;
      return [...w.querySelectorAll<SVGElement>('svg.chart')].filter((c) => !c.closest('.dock, .ms4, [hidden]')).map((c) => c.getBoundingClientRect().width / ww);
    })));
    // on phones every chart spans (nearly) the full widget; on desktop side-by-side pairs are about a quarter each
    await expect.poll(worst, { message: t.id, timeout: 3000 }).toBeGreaterThan(page.viewportSize()!.width < 600 ? 0.8 : 0.22);
  }
});

test('Chebyshev: T5(0.5) = 0.5, Runge diverges on equal spacing; the anti-aliasing filter meets 40 dB at 5 kHz with order 3', async ({ page }) => {
  await page.goto('./#/t/chebyshev-polynomials');
  const c = page.locator('.widget[data-widget="chebyshev-explorer"]');
  await expect(c.locator('.big')).toContainText('= 0.5');
  await page.fill('#ch-x-n', '1.2'); await page.dispatchEvent('#ch-x-n', 'change');
  await expect(c.locator('.big')).toContainText('11.25');
  await page.fill('#ch-m-n', '21'); await page.dispatchEvent('#ch-m-n', 'change');
  await expect(c.locator('dl')).toContainText('equally spaced 60');
  await page.goto('./#/t/lowpass-filters');
  const w = page.locator('.widget[data-widget="lowpass-filter"]');
  await expect(w.locator('.key4 dd').first()).toContainText('47.8');
  await expect(w.locator('.key4 dd').first()).toContainText('meets');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('3 (Butterworth 4, Elliptic 3)');
  await expect(w.locator('.scene')).toContainText('64.4 nF');
  await page.selectOption('#lp-kind', 'butterworth');
  await expect(w.locator('.key4 dd').first()).toContainText('short of');
  await w.locator('.mk').click();
  await expect(w.locator('.key4 dd').first()).toContainText('50');
  await expect(page.locator('#lp-n-n')).toHaveValue('4');
});

test('incomplete gamma, reliability test and spares: NIST 400 h plan is 1198 h; zero-failure plan passes a 2× design 31.6 %; 200 pumps need 51 spares', async ({ page }) => {
  await page.goto('./#/t/incomplete-gamma');
  const g = page.locator('.widget[data-widget="incgamma-explorer"]');
  await g.locator('.quick button', { hasText: 'Poisson' }).click();
  await expect(g.locator('dl')).toContainText('0.891');
  await page.goto('./#/t/reliability-demonstration');
  const r = page.locator('.widget[data-widget="reliability-test"]');
  await expect(r.locator('.key4 dd').first()).toContainText('1,151');
  await expect(r.locator('.key4 dd').nth(2)).toContainText('31.6');
  await expect(r.locator('.scene')).toContainText(/PASS|FAIL/);
  await r.locator('.quick button', { hasText: 'NIST' }).click();
  await expect(r.locator('.key4 dd').first()).toContainText('1,198');
  const s = page.locator('.widget[data-widget="spares"]');
  await expect(s.locator('.key4 dd').first()).toHaveText('51');
});

test('Hertz contact: 6205 inner race at 2.8 kN is 3639 MPa; the rail patch is 14.8 × 11.2 mm; gear line contact 793 MPa', async ({ page }) => {
  await page.goto('./#/t/hertz-contact');
  const w = page.locator('.widget[data-widget="hertz-contact"]');
  await expect(w.locator('.key4 dd').first()).toContainText('3639');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('3.71 × 0.396');
  await w.locator('.quick button', { hasText: 'Wheel on rail' }).click();
  await expect(w.locator('.key4 dd').nth(1)).toContainText('14.8 × 11.2');
  await w.locator('.quick button', { hasText: 'Spur gear' }).click();
  await expect(w.locator('.key4 dd').first()).toContainText('792.');
  await page.selectOption('#hz-kind', 'point');
  await page.selectOption('#hz-s2x', 'concave');
  await page.fill('#hz-r2x-n', '5'); await page.dispatchEvent('#hz-r2x-n', 'change');
  await expect(w.locator('.scene')).toContainText('do not close');
});

test('Jacobian elliptic functions, elliptic filter, exact pendulum: sn(1, 0) = sin 1; order-3 elliptic gives 59.9 dB at 5 kHz with notch stages', async ({ page }) => {
  await page.goto('./#/t/jacobian-elliptic');
  const j = page.locator('.widget[data-widget="jacobi-explorer"]');
  await j.locator('.quick button', { hasText: 'k = 0:' }).click();
  await expect(j.locator('.big')).toContainText('0.841471');
  await page.goto('./#/t/lowpass-filters');
  const w = page.locator('.widget[data-widget="lowpass-filter"]');
  await page.selectOption('#lp-kind', 'elliptic');
  await expect(w.locator('.key4 dd').first()).toContainText('59.9');
  await expect(w.locator('.key4 dd').nth(1)).toContainText('3 (Butterworth 4, Chebyshev 3)');
  await expect(w.locator('.scene')).toContainText('notch biquad');
  await page.goto('./#/t/pendulum-large-amplitude');
  await expect(page.locator('.widget[data-widget="pendulum"] .key4')).toContainText('Fastest swing');
});

test('knife-edge diffraction: microwave link loses 7.77 dB; Wi-Fi over a roof 27.3 dB; the brightest laser fringe is 0.685 mm from the edge', async ({ page }) => {
  await page.goto('./#/t/knife-edge-diffraction');
  const w = page.locator('.widget[data-widget="knife-edge"]');
  await expect(w.locator('.key4 dd').first()).toContainText('7.77');
  await w.locator('.quick button', { hasText: 'Wi-Fi' }).click();
  await expect(w.locator('.key4 dd').first()).toContainText('27.3');
  const f = page.locator('.widget[data-widget="edge-fringes"]');
  await expect(f.locator('.key4 dd').first()).toContainText('0.685');
});

test('backlog pages: aliasing 1.2 kHz → 200 Hz; Bode K = 10 gives 47.4° margin; Kirsch K_t = 3; press fit 58.2 MPa; fan critical 1526 rpm', async ({ page }) => {
  await page.goto('./#/t/sampling-aliasing');
  await expect(page.locator('.widget[data-widget="aliasing"] .key4 dd').first()).toContainText('200 Hz');
  await page.locator('.widget[data-widget="aliasing"] .quick button', { hasText: 'Wagon wheel' }).click();
  await expect(page.locator('.widget[data-widget="aliasing"] .wtxt')).toContainText('backwards');
  await page.goto('./#/t/bode-plot');
  await expect(page.locator('.widget[data-widget="bode"] .key4 dd').first()).toContainText('47.4');
  await page.goto('./#/t/hole-stress-concentration');
  const k = page.locator('.widget[data-widget="kirsch"]');
  await expect(k.locator('.key4 dd').nth(1)).toContainText('3');
  await k.locator('.quick button', { hasText: 'Pure shear' }).click();
  await expect(k.locator('.key4 dd').nth(1)).toContainText('4');
  await page.goto('./#/t/thick-walled-cylinder');
  await expect(page.locator('.widget[data-widget="lame"] .key4 dd').first()).toContainText('58.2');
  await page.goto('./#/t/shaft-critical-speed');
  await expect(page.locator('.widget[data-widget="jeffcott"] .key4 dd').first()).toContainText('1526');
});

test('Struve: H₁ at x = 5 and the method readout; piston: woofer 91 dB, sonar beam ±12.1°', async ({ page }) => {
  await page.goto('./#/t/struve-functions');
  const ev = page.locator('.widget[data-widget="struve-explorer"] .evalbox');
  await expect(ev.locator('.big')).toContainText('0.807');   // H₁(5) = 0.80781…
  await expect(ev.locator('dl')).toContainText('power series');
  await page.locator('#sv-x-n').fill('300'); await page.locator('#sv-x-n').press('Enter');
  await expect(ev.locator('dl')).toContainText('11.5.2');
  await page.goto('./#/t/piston-radiation');
  const w = page.locator('.widget[data-widget="piston"]');
  await expect(w.locator('.key4')).toContainText('91.0 dB');
  await w.locator('.quick button', { hasText: 'Sonar' }).click();
  await expect(w.locator('.key4')).toContainText('±12.1°');
  await expect(w.locator('.key4')).toContainText('re 1 µPa');
  await expect(w.locator('canvas.pf')).toBeVisible();
});

test('Mathieu: a₂(5) and the Floquet verdict; parametric: Kapitza stays up, pumped swing grows, mass filter passes m/z 100', async ({ page }) => {
  await page.goto('./#/t/mathieu-functions');
  const ev = page.locator('.widget[data-widget="mathieu-explorer"] .evalbox');
  await expect(ev.locator('.big')).toContainText('7.44911');   // a₂(5) = 7.449109…
  await expect(ev.locator('dl')).toContainText('unstable, solutions grow');   // (5, 3) lies between b₂ = 2.10 and a₂ = 7.45
  await page.locator('#me-a-n').fill('2'); await page.locator('#me-a-n').press('Enter');
  await expect(ev.locator('dl')).toContainText('stable, ν');                  // a₁ = 1.86 < 2 < b₂ = 2.10
  await page.goto('./#/t/parametric-resonance');
  const w = page.locator('.widget[data-widget="parametric"]');
  await expect(w.locator('.key4')).toContainText('stays up');
  await expect(w.locator('.key4')).toContainText('6.306 mm');
  await w.locator('.quick button', { hasText: 'twice its frequency' }).click();
  await expect(w.locator('.key4')).toContainText('swings up');
  await w.locator('.quick button', { hasText: 'm/z 100' }).click();
  await expect(w.locator('.key4')).toContainText('passes');
  await w.locator('.quick button', { hasText: 'm/z 99' }).click();
  await expect(w.locator('.key4')).toContainText('lost on the x rods');
});

test('a link with impossible values opens a working page, with the values brought into range', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => { if (!/sw\.js due to access control/.test(e.message)) errors.push(e.message); });
  await page.goto('/#/t/thick-walled-cylinder?a=-1000000000&b=1000000000&p=1000000000&mode=zzz');
  await expect(page.locator('.widget .key4 dd').first()).not.toHaveText(/NaN|undefined/);
  await page.goto('/#/t/beam-deflection?nm=%3Cimg%20src%3Dx%20onerror%3D%22window.__hit%3D1%22%3E&L=1');
  await expect(page.locator('.widget .key4 dd').first()).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __hit?: number }).__hit)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('phone: every control still works while its plot is pinned (the pinned figure has left the widget)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'dock is for narrow screens');
  const errors: string[] = []; page.on('pageerror', (e) => { if (!/sw\.js due to access control/.test(e.message)) errors.push(e.message); });
  await page.goto('./#/');
  await page.evaluate(() => localStorage.setItem('af-pin-plots', '1'));
  await page.reload(); // the setting is read at start-up
  for (const id of ['bessel-j', 'membrane-vibration', 'parametric-resonance', 'spherical-bessel', 'struve-functions', 'thick-walled-cylinder']) {
    await page.goto(`./#/t/${id}`);
    await expect(page.locator('.widget-loading')).toHaveCount(0);
    const ctl = page.locator('.widget .ctl').first();
    await expect(ctl).toBeVisible();
    await page.waitForTimeout(300);
    await ctl.evaluate((c) => window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY + 60));
    await expect(page.locator('.dock')).toBeVisible();
    await ctl.evaluate((c) => { for (const r of c.querySelectorAll<HTMLInputElement>('input[type=range]')) { r.value = String((+r.min + +r.max) / 2); r.dispatchEvent(new Event('input', { bubbles: true })); } });
    expect(errors, id).toEqual([]);
  }
});

test('map: one problem area at a time, from the menu or a link; choosing a topic outside it widens the map again', async ({ page }) => {
  await page.goto('./#/d/thermal');
  await page.getByRole('link', { name: 'See this area on the map' }).click();
  const sel = page.locator('[data-area]'), items = page.locator('.maplist li');
  await expect(sel).toHaveValue('thermal');
  await expect(items.first()).toBeAttached();
  const some = await items.count();
  await expect(page.locator('.maplist')).toContainText('Lumped cooling');
  await expect(page.locator('.maplist')).not.toContainText('DC motor');
  await sel.selectOption('electrical');
  await expect(page).toHaveURL(/area=electrical/);
  await expect(page.locator('.maplist')).toContainText('DC motor');
  await expect(page.locator('.maplist')).not.toContainText('Lumped cooling');
  await page.goto('./#/map?area=electrical&focus=lumped-capacitance'); // the topic wins over the area
  await expect(sel).toHaveValue('');
  await expect(page.locator('.mapcard')).toContainText('Lumped');
  expect(await items.count()).toBeGreaterThan(some * 2);
});

test('coil: a sensor on the wire says so instead of showing a number', async ({ page }) => {
  await page.goto('./#/t/current-loop-field?a=30&s=1&cfg=pair&sr=30&sz=15');
  await expect(page.locator('.wirenote')).toBeVisible();
  await expect(page.locator('.widget .key4').first()).toContainText('—');
  await page.goto('./#/t/current-loop-field?a=30&s=1&cfg=pair&sr=12&sz=5');
  await expect(page.locator('.wirenote')).toBeHidden();
  await expect(page.locator('.widget .key4').first()).not.toContainText('NaN');
});

test('offline: after one visit the home page, an unvisited topic and the map open without a network', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service workers are driven through Chromium here');
  await page.goto('./#/');
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('h1')).toContainText('What are you trying to work out');
  await page.goto('./#/t/column-buckling');
  await expect(page.locator('.widget .readouts').first()).toContainText('Critical load');
  await page.goto('./#/map');
  await expect(page.locator('.maplist li').first()).toBeAttached();
});

test('scrolling right after touching a control is not undone', async ({ page }) => {
  // The control in use is held still when the layout above it changes; a scroll by the reader in the same frame must win.
  await page.goto('./#/t/cylinder-conduction');
  await expect(page.locator('.widget-loading')).toHaveCount(0);
  await page.waitForTimeout(300);
  const [want, got] = await page.locator('.widget .ctl input').first().evaluate(async (c) => {
    const y = Math.round(c.getBoundingClientRect().top + window.scrollY - 200);
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 200));
    c.dispatchEvent(new Event('change', { bubbles: true }));
    window.scrollTo(0, y + 150);
    await new Promise((r) => setTimeout(r, 200));
    return [y + 150, window.scrollY];
  });
  expect(Math.abs(got - want)).toBeLessThanOrEqual(1);
});

test('map on a phone: an overview of the areas, one tap into an area, and Back returns', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'wide screens show the whole map');
  await page.addInitScript(() => localStorage.setItem('af-debug-map', '1'));
  await page.goto('./#/map');
  type M = { k: number; tx: number; ty: number; nodes: [string, number, number, string][] };
  const map = () => page.evaluate(() => (window as unknown as { __map: () => M }).__map());
  const cv = page.locator('canvas.mapcv'), sel = page.locator('[data-area]'), back = page.locator('.mapback');
  await expect(cv).toHaveAttribute('data-k', /\d/);
  const m = await map();
  expect(m.nodes.filter((n) => n[3] === 'area')).toHaveLength(8);
  expect(m.nodes.length).toBeLessThanOrEqual(22); // not the seventy topics of the whole library
  expect(m.nodes.some((n) => n[3] === 'app')).toBe(false);
  expect(await page.locator('.maplist li').count()).toBeGreaterThan(60); // every topic is still in the list
  await expect(back).toBeHidden();
  await cv.scrollIntoViewIfNeeded();
  const b = (await cv.boundingBox())!, n = m.nodes.find((x) => x[0] === 'area:thermal')!;
  await page.touchscreen.tap(b.x + m.tx + m.k * n[1], b.y + m.ty + m.k * n[2]);
  await expect(sel).toHaveValue('thermal');
  await expect(page).toHaveURL(/area=thermal/);
  await expect(page.locator('.maplist')).not.toContainText('DC motor');
  await back.click();
  await expect(sel).toHaveValue('');
  await expect(page).not.toHaveURL(/area=/);
  // the same from the list of areas, then the phone's own Back
  await page.locator('.mappanel button', { hasText: 'Control and signals' }).click();
  await expect(sel).toHaveValue('control');
  await page.goBack();
  await expect(sel).toHaveValue('');
  await expect(page).toHaveURL(/#\/map/);
  // a chosen topic is shown with its connections alone
  await page.goto('./#/map?focus=bessel-j');
  await expect(page.locator('.mapcard')).toContainText('Bessel function');
  const f = await map();
  expect(f.nodes.length).toBeLessThan(25);
  expect(f.nodes.map((x) => x[0])).toContain('skin-effect');
  expect(f.nodes.map((x) => x[0])).not.toContain('weibull-life');
});

test('no page slides sideways on narrow phones, also with the largest text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'narrow screens');
  const pages = [['', /./], ['map', 'Map of connections'], ['library', /library/i], ['d/thermal', 'Thermal'], ['t/skin-effect', /Skin effect/]] as const;
  for (const [width, size] of [[320, '1'], [360, '1'], [360, '1.3'], [390, '1.3']] as const) {
    await page.setViewportSize({ width, height: 700 });
    await page.addInitScript((s) => localStorage.setItem('af-text-size', s), size); // the last one added wins
    for (const [path, heading] of pages) { // one full load for each size, then links within the page: reloading a page still loading makes WebKit report its scripts as failed
      await page.goto(path ? `./?w=${width}-${size}#/${path}` : `./?w=${width}-${size}`);
      await expect(page.locator('h1').first()).toHaveText(heading);
      await expect(page.locator('.mapwait, .widget-loading')).toHaveCount(0);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs'))).toBe(size);
      expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('#themeBtn')!.getBoundingClientRect().right)), `${path || 'home'} at ${width} px, text ${size}`).toBeLessThanOrEqual(width);
    }
  }
});

// One test each: after the first visit the service worker has every file, and blocking the network has no effect.
for (const [what, path, message, works] of [['the map', 'map', 'Could not load the map', '.maplist li'], ['a figure', 't/lambert-w', 'This interactive figure failed to load', '.widget svg']] as const) {
  test(`a failed download: ${what} says so, and one reload is enough once the connection is back`, async ({ page }) => {
    // Safari's engine remembers a failed script through the first reload, so the app has to ask again.
    const code = /\/assets\/(?!index-)[^/]*\.js/, asked: string[] = [];
    page.on('request', (r) => { if (code.test(r.url())) asked.push(r.url().split('/').at(-1)!); });
    await page.route(code, (r) => r.abort());
    await page.goto(`./#/${path}`);
    await expect(page.locator('main')).toContainText(message);
    await page.unroute(code);
    asked.length = 0;
    await page.reload();
    const back = await page.locator(works).first().waitFor({ state: 'attached', timeout: 8000 }).then(() => true, () => false);
    expect(back, `not back after the reload; it asked for: ${asked.join(', ')}`).toBe(true);
    await expect(page.locator('main')).not.toContainText(message);
  });
}

test.describe('a failed download on the home page', () => {
  const hero = /\/assets\/hero-[^/]*\.js/;
  test('after a brief loss of connection there is no empty frame: the drawings appear, or are left out', async ({ page }) => {
    let n = 0;
    await page.route(hero, (r) => (n++ < 1 ? r.abort() : r.continue()));
    await page.goto('./#/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.heroGrid:empty')).toHaveCount(0); // Chrome 159 fetches the file again; Chrome 136 keeps the failure until the page is reloaded
  });
  test.describe('without an offline copy', () => {
    test.use({ serviceWorkers: 'block' });
    test('the drawings are left out and no error is reported', async ({ page }) => {
      await page.route(hero, (r) => r.abort());
      await page.goto('./#/');
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.heroFig')).toHaveCount(0);
    });
  });
});

test.describe('readouts and figures corrected after the content review', () => {
  test('heat equation: the total heat reads 100 % for every starting shape', async ({ page }) => {
    await page.goto('./#/t/heat-equation');
    const tot = page.locator('.tot').first();
    for (const s of ['step', 'ripples', 'hot spot']) {
      await page.locator('[data-s]', { hasText: s }).first().click();
      await expect(tot).toHaveText(/^(100\.0\d|99\.9\d) %$/);
    }
  });
  test('truncated series: at Fo = 0 the largest error is 1 however many terms are used', async ({ page }) => {
    for (const n of [1, 40]) {
      await page.goto(`./#/t/plane-wall-conduction?trN=${n}`);
      await expect(page.locator('.e0').first()).toHaveText('max error 1.0');
    }
  });
  test('root race: no method is marked wrong on the raw 14th mode', async ({ page }) => {
    await page.goto('./#/t/root-finding?eq=raw14');
    await expect(page.locator('.res tbody tr')).toHaveCount(5);
    await expect(page.locator('.res')).toContainText('42.4115008');
    await expect(page.locator('.res')).not.toContainText('different root');
  });
  test('step response: a lightly damped pole rises in a fraction of a second', async ({ page }) => {
    await page.goto('./#/t/step-response?os=10&ts=2&sg=-0.02&wd=2.498');
    await expect(page.locator('.verdict')).toContainText('411 ms');
  });
  test('Bode plot: the joint and its step response leave the screen in the machine-mount view', async ({ page }) => {
    await page.goto('./#/t/bode-plot?mode=res');
    await expect(page.locator('.sfig')).toBeHidden();
    await expect(page.locator('.widget[data-widget="bode"] .key4')).toContainText('Resonance peak');
  });
  test('upside-down pendulum: near the upper limit it rocks and does not fall', async ({ page }) => {
    await page.goto('./#/t/parametric-resonance?mode=pend&L=0.2&A=95&f=50&z=0.02&inv=1');
    await expect(page.locator('.widget[data-widget="parametric"] .key4')).toContainText('without falling over');
  });
  test('hole in a vessel wall: the section plotted is the one that carries the peak', async ({ page }) => {
    await page.goto('./#/t/hole-stress-concentration?sx=50&sy=100&dw=0.2');
    const w = page.locator('.widget:has(.klig)');
    await expect(w.locator('.ligw')).toContainText('σᵧ');
    await expect(w.locator('.key4')).toContainText('only for tension along x');
  });
  test('beam and contact widgets say when the theory behind them no longer holds', async ({ page }) => {
    await page.goto('./#/t/hertz-contact?s1x=convex&r1x=5&s1y=convex&r1y=5&s2x=concave&r2x=5.05&s2y=concave&r2y=5.05&P=10000');
    await expect(page.locator('.widget:has(.hzs) .key4')).toContainText('Too large for Hertz');
    await page.goto('./#/t/hertz-contact');
    await expect(page.locator('.widget:has(.hzs) .key4')).toContainText('MPa');
    await expect(page.locator('.widget:has(.hzs) .key4')).not.toContainText('Too large');
  });
});
