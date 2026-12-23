/* Cross-field panels on topic pages, the DLMF coverage view, and chapter search. */
import MiniSearch from 'minisearch';
import type { Coverage, Elsewhere, IndexEntry } from '../content/schema';
import { type Library, esc, fmt, label, topicHref } from './data';

const ext = (url: string, text: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`;
const topicLink = (lib: Library, id: string) => {
  const t = lib.byId.get(id);
  if (!t) return '';
  return t.live ? `<a href="${topicHref(id)}">${label(t)}</a>` : `<span class="mute">${label(t)} <small>(planned)</small></span>`;
};

function useCard(lib: Library, e: Elsewhere, via?: IndexEntry): string {
  return `<li class="use"><span class="fld">${esc(e.field)}</span><b>${esc(e.title)}</b><span class="nt">${esc(e.note)}</span>
    <span class="src">${via ? `via ${topicLink(lib, via.id)} · ` : ''}${e.topic ? `${topicLink(lib, e.topic)} · ` : ''}source: ${ext(e.source.url, esc(e.source.label))}</span></li>`;
}

/** "Same maths" analogy tables and "elsewhere" cards for one topic. */
export function crossFieldHtml(lib: Library, t: IndexEntry): string {
  let s = '';
  for (const a of lib.index.analogies.filter((x) => x.a === t.id || x.b === t.id)) {
    const flip = a.b === t.id, other = lib.byId.get(flip ? a.a : a.b)!;
    const col = (r: [string, string, string]) => (flip ? [r[0], r[2], r[1]] : r);
    s += `<section class="twin"><h2 id="same-maths-${a.id}">Same maths: ${fmt(other.short ?? other.title)}</h2>
      <p class="takeaway">${esc(a.why)}</p>
      <div class="eq"><div class="tex">${a.equationHtml}</div></div>
      <div class="scroll"><table class="wtable dict"><thead><tr><th>Role</th><th>Here: ${label(t)}</th><th>There: <a href="${topicHref(other.id)}">${label(other)}</a></th></tr></thead>
      <tbody>${a.map.map((r) => { const [k, x, y] = col(r); return `<tr><th>${fmt(k)}</th><td>${fmt(x)}</td><td>${fmt(y)}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="proof"><span class="chip checked">Proven by a test</span> <code>${esc(a.test)}</code>${a.sources.length ? ` · ${a.sources.map((x) => ext(x.url, esc(x.label))).join(' · ')}` : ''}</p></section>`;
  }
  let uses: { e: Elsewhere; via?: IndexEntry }[] = [];
  if (t.type === 'function') uses = lib.index.elsewhere.filter((e) => e.function === t.id).map((e) => ({ e }));
  else {
    const fns = t.relations.filter((r) => r.type === 'uses').map((r) => lib.byId.get(r.target)!).filter((f) => f?.type === 'function');
    for (const f of fns) for (const e of lib.index.elsewhere) if (e.function === f.id && e.topic !== t.id) uses.push({ e, via: f });
  }
  if (uses.length) {
    const h = t.type === 'function' ? 'Elsewhere: other fields that use it' : 'The same functions in other fields';
    s += `<section class="elsewhere"><h2 id="elsewhere">${h}</h2>
      <p class="mute small">Each use comes from a cited source. <a href="#/map?focus=${t.id}">See the connections on the map</a>.</p>
      <ul class="uses">${uses.map(({ e, via }) => useCard(lib, e, via)).join('')}</ul></section>`;
  }
  return s;
}

/* ---------------- DLMF coverage ---------------- */
const PLAN_LABEL: Record<string, string> = { planned: 'Planned here', candidate: 'Candidate', reference: 'Reference only', 'out-of-scope': 'Out of scope' };
const chUrl = (ch: number) => `https://dlmf.nist.gov/${ch}`;
export function coverageView(lib: Library): string {
  const C = lib.index.coverage;
  const n = (f: (c: (typeof C)[number]) => boolean) => C.filter(f).length;
  const row = (c: (typeof C)[number]) => {
    const state = c.live ? 'live' : c.plan;
    return `<li class="cov ${state}" id="ch-${c.ch}"><span class="no">${c.ch}</span><div><b>${ext(chUrl(c.ch), esc(c.title))}</b>
      <span class="chip ${c.live ? 'checked' : ''}">${c.live ? 'Live here' : PLAN_LABEL[c.plan]}</span>
      <p class="nt">${esc(c.note)}</p>${c.topics.length ? `<p class="tps">${c.topics.map((id) => topicLink(lib, id)).join(' · ')}</p>` : ''}</div></li>`;
  };
  return `<div class="crumbs"><a href="#/">Home</a> › <a href="#/library">Library</a> › <span>DLMF coverage</span></div>
  <div class="lede"><h1>Coverage of the DLMF</h1><p class="mute">Every chapter of the NIST Digital Library of Mathematical Functions and where this library stands on it. A test fails if a chapter is missing or a function page is not mapped to one.</p></div>
  <div class="covbar" role="img" aria-label="${n((c) => c.live)} live, ${n((c) => !c.live && c.plan === 'planned')} planned, ${n((c) => c.plan === 'candidate')} candidates, ${n((c) => c.plan === 'reference')} reference only, ${n((c) => c.plan === 'out-of-scope')} out of scope">
    ${C.map((c) => `<a href="#/coverage?ch=${c.ch}" data-ch="${c.ch}" class="${c.live ? 'live' : c.plan}" title="${c.ch}. ${esc(c.title)}"></a>`).join('')}</div>
  <p class="covkey small"><span class="k live"></span>Live ${n((c) => c.live)} <span class="k planned"></span>Planned ${n((c) => !c.live && c.plan === 'planned')} <span class="k candidate"></span>Candidate ${n((c) => c.plan === 'candidate')} <span class="k reference"></span>Reference ${n((c) => c.plan === 'reference')} <span class="k out-of-scope"></span>Out of scope ${n((c) => c.plan === 'out-of-scope')}</p>
  <ul class="covlist">${C.map(row).join('')}</ul>`;
}

/** Search over DLMF chapters, for queries naming functions that have no page yet. */
export function buildChapterSearch(lib: Library) {
  const ms = new MiniSearch<{ id: number }>({ fields: ['title', 'kw', 'note'], storeFields: ['id'], searchOptions: { boost: { title: 3, kw: 3, note: 1 }, prefix: true, fuzzy: 0.15 } });
  ms.addAll(lib.index.coverage.map((c) => ({ id: c.ch, title: c.title, kw: c.keywords.join(' '), note: c.note })));
  return (q: string): Coverage[] => q.trim() ? ms.search(q).filter((r) => r.score > 4).map((r) => lib.index.coverage.find((c) => c.ch === r.id)!) : [];
}
export function chapterHitsHtml(chs: Coverage[]): string {
  if (!chs.length) return '';
  return `<h2 style="font-size:20px;margin-top:28px">In the DLMF</h2><ul class="covlist">${chs.slice(0, 4).map((c) => `<li class="cov"><span class="no">${c.ch}</span><div><b>${ext(chUrl(c.ch), esc(c.title))}</b> <span class="chip">${PLAN_LABEL[c.plan]}</span><p class="nt">${esc(c.note)}</p></div></li>`).join('')}</ul>`;
}
/** Extra search text for topics from the cross-field data. */
export function crossFieldText(lib: Library): Map<string, string> {
  const m = new Map<string, string>();
  const add = (id: string, s: string) => m.set(id, `${m.get(id) ?? ''} ${s}`);
  for (const e of lib.index.elsewhere) { const s = `${e.field} ${e.title} ${e.note}`; add(e.function, s); if (e.topic) add(e.topic, s); }
  for (const a of lib.index.analogies) { const s = `${a.title} ${a.map.flat().join(' ')}`; add(a.a, s); add(a.b, s); }
  return m;
}
