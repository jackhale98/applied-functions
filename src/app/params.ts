/**
 * URL-backed state for the widgets on one page. Values live in the hash query
 * (#/t/<id>?L=25&t=5.2) so a link reproduces the view, and widgets on the same
 * page can share keys (e.g. the Bessel order ν).
 */
export type ParamValue = string | number | boolean | null;

export class ParamStore {
  private p: URLSearchParams;
  private subs = new Set<(keys: string[]) => void>();
  private timer = 0;
  constructor(init: URLSearchParams, private write: (p: URLSearchParams) => void) {
    this.p = new URLSearchParams(init);
    this.p.delete('sec');
  }
  num(k: string, d: number): number { const v = parseFloat(this.p.get(k) ?? ''); return Number.isFinite(v) ? v : d; }
  str(k: string, d: string): string { return this.p.get(k) ?? d; }
  bool(k: string, d: boolean): boolean { const v = this.p.get(k); return v === null ? d : v === '1'; }
  set(values: Record<string, ParamValue>, source?: unknown) {
    const keys = Object.keys(values);
    for (const k of keys) {
      const v = values[k];
      if (v === null) this.p.delete(k);
      else this.p.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : typeof v === 'number' ? String(+v.toPrecision(8)) : v);
    }
    for (const fn of this.subs) if (fn !== source) fn(keys);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.write(this.p), 250);
  }
  /** Remove keys, e.g. on reset. */
  clear(keys: string[]) { this.set(Object.fromEntries(keys.map((k) => [k, null]))); }
  subscribe(fn: (keys: string[]) => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  toString() { return this.p.toString(); }
}

export interface WidgetCtx {
  params: ParamStore;
  /** Navigate inside the app (records the current page as "came from"). */
  go: (hash: string) => void;
}
/** A widget module mounts into an element and returns a cleanup function. */
export type MountFn = (el: HTMLElement, props: Record<string, string>, ctx: WidgetCtx) => (() => void) | void;
