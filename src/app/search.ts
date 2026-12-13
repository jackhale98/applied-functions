import MiniSearch from 'minisearch';
import type { IndexEntry } from '../content/schema';
import { type Library, TYPE_LABEL, esc, fmt, topicHref } from './data';
import { crossFieldText } from './crossfield';

const STOP = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'to', 'for', 'and', 'with', 'how', 'do', 'i', 'my', 'what', 'is', 'does', 'why', 'long', 'when']);

export interface Hit { t: IndexEntry; score: number }

export function buildSearch(lib: Library) {
  const domainTitle = new Map(lib.index.taxonomy.domains.map((d) => [d.id, d.title]));
  const ms = new MiniSearch<{ id: string }>({
    fields: ['title', 'short', 'kw', 'summary', 'text', 'type', 'area', 'group', 'cross'],
    storeFields: ['id'],
    processTerm: (term) => { const t = term.toLowerCase(); return STOP.has(t) ? null : t; },
    searchOptions: {
      boost: { title: 4, short: 3, kw: 3, summary: 2, cross: 1.6, area: 1.5, group: 1.5, type: 1, text: 0.6 },
      prefix: true, fuzzy: 0.2, combineWith: 'OR',
    },
  });
  const cross = crossFieldText(lib);
  ms.addAll(lib.index.topics.map((t) => ({
    cross: cross.get(t.id) ?? '',
    id: t.id, title: t.title, short: t.short ?? '', kw: t.keywords.join(' '), summary: t.summary, text: t.text ?? '',
    type: TYPE_LABEL[t.type], area: t.domains.map((d) => domainTitle.get(d)).join(' '), group: t.group ?? '',
  })));
  return (q: string): Hit[] => {
    if (!q.trim()) return [];
    return ms.search(q)
      .map((r) => ({ t: lib.byId.get(r.id as string)!, score: r.score * (lib.byId.get(r.id as string)!.live ? 1.3 : 1) }))
      .sort((a, b) => b.score - a.score);
  };
}

export function hitHtml(h: Hit, lib: Library, i: number): string {
  const t = h.t, area = t.domains.map((d) => lib.index.taxonomy.domains.find((x) => x.id === d)?.title).filter(Boolean)[0];
  return `<a href="${topicHref(t.id)}" role="option" id="qr-${i}" data-i="${i}"><span>${fmt(t.title)}</span>${t.live ? '' : ' <span class="chip">planned</span>'}<br><span class="ty">${TYPE_LABEL[t.type]}${area ? ` · ${esc(area)}` : ''}</span></a>`;
}

/** Wires an input to a dropdown result list with keyboard navigation. */
export function attachSearch(input: HTMLInputElement, box: HTMLElement, search: (q: string) => Hit[], lib: Library, go: (hash: string) => void) {
  let hits: Hit[] = [], sel = -1;
  const close = () => { box.classList.remove('on'); input.setAttribute('aria-expanded', 'false'); sel = -1; input.removeAttribute('aria-activedescendant'); };
  const draw = () => {
    const q = input.value.trim();
    if (!q) return close();
    hits = search(q).slice(0, 8);
    box.innerHTML = hits.length
      ? hits.map((h, i) => hitHtml(h, lib, i)).join('') + `<a href="#/search?q=${encodeURIComponent(q)}" data-i="all" class="ty">All results for “${esc(q)}” →</a>`
      : `<div class="none">Nothing found for “${esc(q)}”. Try a physical description, e.g. “cooling bar” or “vibration”.</div>`;
    box.classList.add('on'); input.setAttribute('aria-expanded', 'true'); sel = -1;
  };
  const mark = () => {
    box.querySelectorAll('a').forEach((a, i) => a.setAttribute('aria-selected', String(i === sel)));
    if (sel >= 0) input.setAttribute('aria-activedescendant', `qr-${sel}`);
  };
  input.addEventListener('input', draw);
  input.addEventListener('focus', () => { if (input.value.trim()) draw(); });
  input.addEventListener('keydown', (e) => {
    const n = box.querySelectorAll('a').length;
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(n - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(-1, sel - 1); mark(); }
    else if (e.key === 'Escape') { close(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const a = sel >= 0 ? box.querySelectorAll('a')[sel] : null;
      close(); input.blur();
      go(a ? a.getAttribute('href')! : `#/search?q=${encodeURIComponent(input.value.trim())}`);
    }
  });
  box.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    e.preventDefault(); close(); go(a.getAttribute('href')!);
  });
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target as Node) && e.target !== input) close(); });
}
