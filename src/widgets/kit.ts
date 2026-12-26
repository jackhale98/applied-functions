/* ==========================================================================
   The two layouts used by the pages added from v0.24 on: a function explorer
   (two plots, controls, a value box) and a problem page (figures and readouts
   beside presets and controls). Both keep their state in the address.
   ========================================================================== */
import type { WidgetCtx } from '../app/params';
import { bindCtl, clampTo, ctlHtml, type CtlSpec, finder, legend } from './chart';
import { bindDigits, digitsHtml } from './digits';

export type State = Record<string, number | string>;
export interface SelectSpec { key: string; label: string; options: [value: string, label: string][] }
export interface Preset<S> { label: string; v: Partial<S> }
type Rows = [name: string, value: string, key?: boolean][];

export const roHtml = (rows: Rows) => rows.map(([k, v, key]) => `<div class="ro${key ? ' key' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`).join('').replace(/(\d) %/g, '$1\u00a0%');
export const dlHtml = (rows: [string, string][]) => rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
export const warn = (s: string) => `<small style="color:var(--red)"> ${s}</small>`;

export interface FigSpec { cls: string; title: string; aria: string; lg?: [string, string][]; note?: string; dock?: boolean; canvas?: number }
/** A captioned chart; with `canvas`, a picture of that greatest width instead. The legend and the note can be rewritten through .<cls>-lg and .<cls>-n. */
export function fig(f: FigSpec, first = false): string {
  const body = f.canvas
    ? `<canvas class="${f.cls}" role="img" style="width:100%;max-width:${f.canvas}px;display:block;margin:auto;border-radius:6px" aria-label="${f.aria}"></canvas>`
    : `<svg class="chart ${f.cls}" role="img" aria-label="${f.aria}"></svg><div class="tip"></div>`;
  return `<figure class="fig"${f.dock ? ' data-dock="primary"' : ''}${first ? '' : ' style="margin-top:16px"'}><figcaption><span>${f.title}</span><span class="${f.cls}-lg">${f.lg ? legend(f.lg) : ''}</span></figcaption><div style="position:relative">${body}</div>${f.note === undefined ? '' : `<p class="small mute ${f.cls}-n" style="margin:6px 0 0">${f.note}</p>`}</figure>`;
}
const selectHtml = (s: SelectSpec, prefix: string) => `<div class="c"><label for="${prefix}-${s.key}"><span>${s.label}</span></label><select id="${prefix}-${s.key}">${s.options.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>`;

/** Reads the state from the address, binds controls, and writes changes back. */
function bindState<S extends State>(el: HTMLElement, ctx: WidgetCtx, prefix: string, url: string, init: S, specs: CtlSpec[], selects: SelectSpec[], update: () => void) {
  const P = ctx.params, S = { ...init } as State;
  for (const k of Object.keys(init)) S[k] = typeof init[k] === 'number' ? P.num(url + k, init[k] as number) : P.str(url + k, init[k] as string);
  for (const s of selects) if (!s.options.some(([v]) => v === String(S[s.key]))) S[s.key] = init[s.key];
  clampTo(S, specs);
  const save = () => P.set(Object.fromEntries(Object.entries(S).map(([k, v]) => [url + k, v])));
  const syncs = specs.map((sp) => bindCtl(el, sp, prefix, () => S[sp.key] as number, (v) => { S[sp.key] = v; save(); update(); }));
  const sels = selects.map((s) => {
    const e = el.querySelector(`#${prefix}-${s.key}`) as HTMLSelectElement;
    e.value = String(S[s.key]);
    e.addEventListener('change', () => { S[s.key] = typeof init[s.key] === 'number' ? +e.value : e.value; save(); update(); });
    return () => { e.value = String(S[s.key]); };
  });
  const sync = () => { syncs.forEach((f) => f()); sels.forEach((f) => f()); };
  const set = (v: Partial<S>) => { Object.assign(S, v); clampTo(S, specs); sync(); save(); update(); };
  return { S: S as S, set };
}

export interface AppDef<S extends State> {
  prefix: string; init: S; specs: CtlSpec[]; selects?: SelectSpec[]; presets: Record<string, Preset<S>>;
  figs: string; note: string; more?: string;
}
/** A problem page. The caller makes its charts afterwards and then calls its own update once. */
export function appKit<S extends State>(el: HTMLElement, ctx: WidgetCtx, d: AppDef<S>, update: () => void) {
  el.innerHTML = `<div class="inst"><div class="figs">${d.figs}<dl class="readouts key4" style="margin-top:16px"></dl><details class="more"><summary>${d.more ?? 'More outputs'}</summary><dl class="readouts rest"></dl></details></div>
    <div class="ctl"><div class="quick" role="group" aria-label="Examples">${Object.entries(d.presets).map(([k, p]) => `<button type="button" data-p="${k}">${p.label}</button>`).join('')}</div>
    ${(d.selects ?? []).map((s) => selectHtml(s, d.prefix)).join('')}${d.specs.map((s) => ctlHtml(s, d.prefix)).join('')}
    <p class="note">${d.note}</p><button type="button" class="ghost reset">Reset</button></div></div>`;
  const q = finder(el), { S, set } = bindState(el, ctx, d.prefix, '', d.init, d.specs, d.selects ?? [], update);
  q('.quick').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) set({ ...d.init, ...d.presets[b.dataset.p!].v }); });
  q('.reset').addEventListener('click', () => set(d.init));
  return { S, set, q, tip: (cls: string) => q(`.${cls}`).nextElementSibling as HTMLElement, readouts: (key: Rows, rest: Rows) => { q('.key4').innerHTML = roHtml(key); q('.rest').innerHTML = roHtml(rest); } };
}

export interface ExplorerDef<S extends State> { prefix: string; init: S; specs: CtlSpec[]; selects?: SelectSpec[]; a: FigSpec; b: FigSpec }
/** A function explorer: two plots, controls, and a value box with a choice of digits. Address keys are prefixed, so a page can hold more than one. */
export function explorerKit<S extends State>(el: HTMLElement, ctx: WidgetCtx, d: ExplorerDef<S>, update: () => void) {
  el.innerHTML = `<div class="cols2">${fig(d.a, true)}${fig(d.b, true)}</div>
    <div class="cols2" style="margin-top:6px"><div class="ctl">${(d.selects ?? []).map((s) => selectHtml(s, d.prefix)).join('')}${d.specs.map((s) => ctlHtml(s, d.prefix)).join('')}</div>
    <div class="evalbox">${digitsHtml()}<div class="big"></div><dl></dl></div></div>`;
  const q = finder(el), { S, set } = bindState(el, ctx, d.prefix, d.prefix, d.init, d.specs, d.selects ?? [], update);
  const undig = bindDigits(q('.evalbox'), update);
  return { S, set, q, undig, tip: (cls: string) => q(`.${cls}`).nextElementSibling as HTMLElement, value: (big: string, rows: [string, string][]) => { q('.big').innerHTML = big; q('.evalbox dl').innerHTML = dlHtml(rows); } };
}
