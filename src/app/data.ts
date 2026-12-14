import type { ContentIndex, IndexEntry, TopicPage } from '../content/schema';

// Resolved once at start-up; hash navigation never changes the document path.
const BASE = new URL('content/', document.baseURI);

export interface Library {
  index: ContentIndex;
  byId: Map<string, IndexEntry>;
  /** Inbound relations: target id → [{ from, type, note }]. */
  inbound: Map<string, { from: string; type: string; note?: string }[]>;
}

let lib: Promise<Library> | null = null;
export function loadLibrary(): Promise<Library> {
  lib ??= fetch(new URL('index.json', BASE)).then((r) => {
    if (!r.ok) throw new Error(`index.json: HTTP ${r.status}`);
    return r.json();
  }).then((index: ContentIndex) => {
    const byId = new Map(index.topics.map((t) => [t.id, t]));
    const inbound = new Map<string, { from: string; type: string; note?: string }[]>();
    for (const t of index.topics) for (const r of t.relations) {
      if (!inbound.has(r.target)) inbound.set(r.target, []);
      inbound.get(r.target)!.push({ from: t.id, type: r.type, note: r.note });
    }
    return { index, byId, inbound };
  });
  return lib;
}

const pages = new Map<string, Promise<TopicPage>>();
export function loadTopic(id: string): Promise<TopicPage> {
  if (!pages.has(id)) {
    pages.set(id, fetch(new URL(`topics/${id}.json`, BASE)).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }).catch((e) => { pages.delete(id); throw e; })); // forget failures (offline, aborted) so a later visit retries
  }
  return pages.get(id)!;
}

export const TYPE_LABEL: Record<string, string> = {
  application: 'Application', concept: 'Concept', equation: 'Equation', function: 'Function', method: 'Method', numerical: 'Numerical technique',
};
export const STATUS_LABEL: Record<string, string> = {
  planned: 'Planned', draft: 'Draft: not yet machine-checked', checked: 'Checked numerically', reviewed: 'Expert reviewed',
};

const escMap: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => escMap[c]);
/** Escape, then render simple subscripts in titles: J_ν → J<sub>ν</sub>. */
export const fmt = (s: string) => esc(s).replace(/([A-Za-zΓ])_\{?([A-Za-z0-9ν,]+)\}?/g, '$1<sub>$2</sub>');
export const label = (t: IndexEntry) => fmt(t.short ?? t.title);
export const topicHref = (id: string) => `#/t/${id}`;
