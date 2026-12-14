/* ==========================================================================
   How many significant digits the function explorers show. One choice for the
   whole site, remembered between visits; changing it in one explorer updates
   every explorer on the page. Values are computed to full precision either
   way: this only sets how many digits are printed.
   ========================================================================== */
export const DIGIT_CHOICES = [4, 6, 10, 15] as const;
export const DEFAULT_DIGITS = 6;
const KEY = 'af-digits';
let digits: number = DEFAULT_DIGITS;
try { const v = Number(localStorage.getItem(KEY)); if ((DIGIT_CHOICES as readonly number[]).includes(v)) digits = v; } catch { /* storage unavailable */ }
const listeners = new Set<() => void>();

export const getDigits = () => digits;
export function setDigits(n: number) {
  if (!(DIGIT_CHOICES as readonly number[]).includes(n) || n === digits) return;
  digits = n;
  try { localStorage.setItem(KEY, String(n)); } catch { /* ignore */ }
  listeners.forEach((f) => f());
}

/** The selector, for the top of an explorer's evaluation box. */
export const digitsHtml = () => `<div class="digits" role="group" aria-label="Significant digits shown"><span>Digits</span>${DIGIT_CHOICES.map((n) => `<button type="button" data-digits="${n}" aria-pressed="${n === digits}">${n}</button>`).join('')}</div>`;

/** Wire the selector(s) inside `root`; `redraw` runs whenever the choice changes (here or in another explorer). */
export function bindDigits(root: HTMLElement, redraw: () => void): () => void {
  const sync = () => { root.querySelectorAll<HTMLButtonElement>('[data-digits]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.digits! === digits))); redraw(); };
  const onClick = (e: Event) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-digits]'); if (b) setDigits(+b.dataset.digits!); };
  root.addEventListener('click', onClick);
  listeners.add(sync);
  return () => { root.removeEventListener('click', onClick); listeners.delete(sync); };
}
