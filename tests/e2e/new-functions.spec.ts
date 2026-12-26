/** Pages for theta, zeta, incomplete beta, Kummer, Si/Ci, Hermite, Bernoulli, spheroidal and Pearcey functions, with their applications. */
import { expect, test, type Page } from '@playwright/test';

const LIB = ['theta-functions', 'polylogarithm', 'incomplete-beta', 'kummer-function', 'sine-cosine-integrals', 'hermite-polynomials', 'bernoulli-numbers', 'spheroidal-wave-functions', 'pearcey-integral'];
const APPS = ['laser-flash', 'thermal-radiation-bands', 'small-sample-confidence', 'laminar-pipe-heat-transfer', 'dipole-antenna', 'laser-beam', 'trapezoid-rule', 'spectrum-windows', 'ship-wake'];

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', (e) => { if (!/sw\.js due to access control/.test(e.message)) errors.push(e.message); }); return errors; };
async function open(page: Page, id: string) {
  await page.goto(`./#/t/${id}`);
  await expect(page.locator(`article[data-topic="${id.split('?')[0]}"] .widget`).first()).toBeVisible();
  await expect(page.locator('.widget-loading')).toHaveCount(0);
}
/** Anything on screen that is not a number: in the text of the widget or in the geometry of its drawings. */
const broken = (page: Page) => page.evaluate(() => {
  const w = document.querySelector('.widget')!, bad = /NaN|undefined|Infinity/;
  const text = (w.textContent ?? '').match(/.{0,40}(NaN|undefined|Infinity).{0,20}/)?.[0] ?? '';
  const geo = [...w.querySelectorAll('svg *')].find((e) => [...e.attributes].some((a) => bad.test(a.value)));
  return text || (geo ? geo.outerHTML.slice(0, 160) : '');
});

for (const [name, ids] of [['functions', LIB], ['applications', APPS]] as const) {
  test(`the new ${name} render, fit the screen and raise no errors`, async ({ page }) => {
    const errors = watch(page);
    for (const id of ids) {
      await open(page, id);
      await expect(page.locator(`article[data-topic="${id}"] .katex`).first(), id).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${id} overflow`).toBeLessThanOrEqual(0);
      expect(await broken(page), id).toBe('');
    }
    expect(errors).toEqual([]);
  });
  test(`the new ${name}: every example and both ends of every slider give numbers`, async ({ page }) => {
    test.slow();
    const errors = watch(page);
    for (const id of ids) {
      await open(page, id);
      const w = page.locator('.widget').first(), frame = () => page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
      for (const b of await w.locator('[data-p]').all()) { await b.click(); await frame(); expect(await broken(page), `${id}: ${await b.textContent()}`).toBe(''); }
      const n = await w.locator('input[type=range]').count();
      for (const s of await w.locator('select').all()) for (const v of await s.locator('option').evaluateAll((o) => o.map((e) => (e as HTMLOptionElement).value))) { await s.selectOption(v); await frame(); expect(await broken(page), `${id}: option ${v}`).toBe(''); }
      for (let i = 0; i < n; i++) for (const end of ['min', 'max'] as const) {
        const r = w.locator('input[type=range]').nth(i);
        const back = await r.evaluate((e: HTMLInputElement, k) => { const old = e.value; e.value = e[k]; e.dispatchEvent(new Event('input', { bubbles: true })); return old; }, end);
        await frame(); expect(await broken(page), `${id}: slider ${i} at ${end}`).toBe('');
        await r.evaluate((e: HTMLInputElement, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, back);
      }
    }
    expect(errors).toEqual([]);
  });
}

test('the new widgets show the numbers their pages quote', async ({ page }) => {
  const key = page.locator('.widget .key4').first(), big = page.locator('.widget .big').first();
  for (const [id, ...texts] of [
    ['laser-flash', '141 ms', '3.95 mm²/s'],
    ['thermal-radiation-bands', '37.8 %', '9.56 µm'],
    ['small-sample-confidence', '499 to 543', '4.303', '81.1 %'],
    ['laminar-pipe-heat-transfer', '63.1 °C', '388 W', '203'],
    ['dipole-antenna', '62.7 − j9.69 Ω', '1.33', '0.990 m'],
    ['laser-beam', '10.1 mm', '12.5 mW/cm²'],
    ['trapezoid-rule', '1.720518592', '0.00224'],
    ['spectrum-windows', 'Yes', '39.1 Hz'],
    ['ship-wake', '19.47°', '8.31 m', '0.364'],
  ]) { await open(page, id); for (const t of texts) expect((await key.textContent())!.replace(/\u00a0/g, ' '), id).toContain(t); }
  for (const [id, t] of [['theta-functions', '1.31740'], ['polylogarithm', '0.582241'], ['incomplete-beta', '0.617217'], ['kummer-function', '−15.2367'], ['sine-cosine-integrals', '1.54993'], ['hermite-polynomials', '−20.0000'], ['bernoulli-numbers', '1/42'], ['spheroidal-wave-functions', '0.817557'], ['pearcey-integral', '1.25745']]) { await open(page, id); await expect(big, id).toContainText(t); }
});

test('small samples: the pass-or-fail charts are drawn at full size when that test is chosen', async ({ page }) => {
  await open(page, 'small-sample-confidence');
  await page.locator('.widget select').first().selectOption('pass');
  await expect.poll(() => page.evaluate(() => { const w = document.querySelector('.widget')!.getBoundingClientRect().width; return Math.min(...[...document.querySelectorAll('.widget .pass svg.chart')].map((c) => c.getBoundingClientRect().width / w)); })).toBeGreaterThan(0.5);
});

test('the full map starts without the other-field circles; an area shows them on a wide screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones start with an overview');
  await page.goto('./#/map');
  const chip = page.locator('[data-t="uses"]');
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-area]').selectOption('thermal');
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await chip.click(); // the reader's own choice then holds
  await page.locator('[data-area]').selectOption('control');
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
});

test('laser flash without any heat loss: Parker’s formula is exact', async ({ page }) => {
  await open(page, 'laser-flash?h=0&tp=0');
  await expect(page.locator('.widget .key4')).toContainText('exact here');
});

test('phone: the new widgets work with their plot pinned', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'dock is for narrow screens');
  const errors = watch(page);
  await page.goto('./#/'); await page.evaluate(() => localStorage.setItem('af-pin-plots', '1')); await page.reload();
  for (const id of ['laser-flash', 'dipole-antenna', 'spectrum-windows', 'ship-wake', 'pearcey-integral', 'theta-functions']) {
    await open(page, id);
    const ctl = page.locator('.widget .ctl').first(); await expect(ctl).toBeVisible(); await page.waitForTimeout(300);
    await ctl.evaluate((c) => scrollTo(0, c.getBoundingClientRect().top + scrollY - 62));
    await expect(page.locator('.dock'), id).toBeVisible();
    await ctl.evaluate((c) => { for (const r of c.querySelectorAll<HTMLInputElement>('input[type=range]')) { r.value = String((+r.min + +r.max) / 2); r.dispatchEvent(new Event('input', { bubbles: true })); } });
    expect(errors, id).toEqual([]);
  }
});
