/* Page renderers. Each returns HTML for <main>; interactive parts are wired in app.ts. */
import { crossFieldHtml } from './crossfield';
import type { IndexEntry, TopicPage } from '../content/schema';
import { type Library, STATUS_LABEL, TYPE_LABEL, esc, fmt, label, topicHref } from './data';
import type { Hit } from './search';
import type { NavState } from './router';
import { glyphSvg } from './glyphs';

const domainOf = (lib: Library, t: IndexEntry) => lib.index.taxonomy.domains.find((d) => d.id === t.domains[0]);
const statusChip = (t: IndexEntry) => `<span class="chip ${t.status}">${t.live ? STATUS_LABEL[t.status] : 'Planned'}</span>`;

/** Functions/concepts/methods an application uses (outbound "uses"). */
function mathOf(lib: Library, t: IndexEntry): IndexEntry[] {
  return t.relations.filter((r) => r.type === 'uses').map((r) => lib.byId.get(r.target)!).filter((x) => x && x.type !== 'application');
}
const mathTags = (lib: Library, t: IndexEntry) => {
  const m = mathOf(lib, t);
  return m.length ? `<span class="f">${m.map((x) => `<a href="${topicHref(x.id)}">${label(x)}</a>`).join(' · ')}</span>` : '';
};
export function topicItem(lib: Library, t: IndexEntry, showArea = false): string {
  const d = domainOf(lib, t);
  return `<li class="${t.live ? 'live' : 'pl'}"><a class="gl" href="${topicHref(t.id)}" tabindex="-1" aria-hidden="true">${glyphSvg(t.glyph)}</a><a class="t" href="${topicHref(t.id)}">${fmt(t.title)}</a>${t.live ? '' : `<span class="chip">planned</span>`}<span class="d">${fmt(t.summary)}</span>${showArea && d ? `<span class="f"><span>${esc(d.title)} · ${esc(t.group ?? '')}</span></span>` : ''}${mathTags(lib, t)}</li>`;
}

/* ---------------- home ---------------- */
/** Most recently added pages, newest first (kept by hand when pages ship). */
const RECENT = ['kaiser-window-filter', 'annular-fin', 'modified-bessel', 'straight-fin', 'beam-equation', 'hyperbolic-functions', 'cantilever-natural-frequencies', 'root-finding'];
const REPO = 'https://github.com/jackhale98/applied-functions';

export function homeView(lib: Library): string {
  const topics = lib.index.topics, live = topics.filter((t) => t.live);
  const apps = topics.filter((t) => t.type === 'application');
  const liveApps = live.filter((t) => t.type === 'application'), liveLib = live.filter((t) => t.type !== 'application');
  const chapters = lib.index.coverage.filter((c) => c.live).length;
  const card = (t: IndexEntry) => `<li><a href="${topicHref(t.id)}">${glyphSvg(t.glyph, 240, 80)}<b>${fmt(t.short ?? t.title)}</b><span>${esc(TYPE_LABEL[t.type])}</span></a></li>`;
  const areas = lib.index.taxonomy.domains.map((d) => {
    const inD = apps.filter((t) => t.domains[0] === d.id), on = inD.filter((t) => t.live), planned = inD.length - on.length;
    const also = liveApps.filter((t) => t.domains.includes(d.id) && t.domains[0] !== d.id);
    const links = [...on, ...also].map((t) => `<li><a href="${topicHref(t.id)}">${fmt(t.short ?? t.title)}</a></li>`).join('');
    return `<li class="area"><h3><a href="#/d/${d.id}">${esc(d.title)}</a></h3><p class="sum">${esc(d.summary)}</p>
      ${links ? `<ul class="alinks">${links}</ul>` : '<p class="mute small">Nothing live yet.</p>'}
      <a class="more" href="#/d/${d.id}">${planned ? `${planned} more planned · ` : ''}all of ${esc(d.title.toLowerCase())} →</a></li>`;
  }).join('');
  const recent = RECENT.map((id) => lib.byId.get(id)).filter((t): t is IndexEntry => !!t && t.live);
  const tries = ['quenching a steel bar', 'heat sink fin', 'beam vibration', 'digital filter design', 'skin effect', 'blood flow', 'robot path planning'];
  return `<section class="hero">
    <div>
      <h1>What are you trying to work out?</h1>
      <p>Start from an engineering problem. Each page shows the model, lets you change it, and links to the functions and methods behind the answer.</p>
      <div class="bigsearch" role="search">
        <svg class="searchico" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 11l4 4" stroke="currentColor" stroke-width="1.6"/></svg>
        <input id="q2" type="search" placeholder="e.g. cooling a shaft" autocomplete="off" aria-label="Describe your problem" aria-controls="qres2" aria-expanded="false">
        <div class="qres" id="qres2" role="listbox"></div>
      </div>
      <div class="tries" aria-label="Example searches">${tries.map((t) => `<button type="button" data-try="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    </div>
    <figure class="heroFig"><canvas id="heroCanvas" aria-label="Wall, cylinder and sphere cross-sections coloured by temperature during cooling"></canvas>
      <figcaption>One equation, three shapes: a wall, a cylinder and a sphere at the same Fourier number. The functions differ: cosines, Bessel J<sub>0</sub>, and sin x/x.</figcaption></figure>
  </section>
  <ul class="stats" aria-label="What is here">
    <li><b>${liveApps.length}</b><span>problems you can work</span></li>
    <li><b>${liveLib.length}</b><span>functions, equations and methods</span></li>
    <li><a href="#/coverage"><b>${chapters}</b><span>of 36 DLMF chapters covered, every equation number checked</span></a></li>
    <li><b>${apps.length - liveApps.length + topics.filter((t) => t.type !== 'application' && !t.live).length}</b><span>more topics planned</span></li>
  </ul>
  <h2>New</h2>
  <ul class="tiles recent">${recent.map(card).join('')}</ul>
  <h2>Start from a problem</h2>
  <ul class="areas2">${areas}</ul>
  <a class="mapcta" href="#/map"><span><b>Map of connections</b><span class="mute">See which functions link problems across fields, including fields outside engineering.</span></span><span aria-hidden="true">→</span></a>
  <h2>The mathematics</h2>
  <p class="mute" style="margin:0 0 6px">Each function page explains what it is, where it comes from in engineering, and how it is computed here, with an explorer.</p>
  <ul class="tiles small">${liveLib.map(card).join('')}</ul>
  <p style="margin-top:10px"><a href="#/library">The whole library, with what is planned →</a></p>
  <section class="checked">
    <h2>How the numbers are checked</h2>
    <ul class="keyline">
      <li><b>Reference values</b>the special functions are compared with mpmath at 40–60 significant digits, across their whole range, not just friendly points</li>
      <li><b>A second method</b>each application is checked against an independent calculation: finite differences or elements, direct integration, or the governing equation itself</li>
      <li><b>Quoted numbers</b>worked examples and stated limits are pinned by tests that fail if they stop being true</li>
      <li><b>Independent review</b>each page is read by a reviewer that re-derives the formulas, recomputes the numbers in its own code and checks every DLMF equation number on dlmf.nist.gov</li>
    </ul>
    <p class="small mute">Code, tests and content: <a href="${REPO}">github.com/jackhale98/applied-functions</a>.</p>
  </section>`;
}

/* ---------------- domain ---------------- */
export function domainView(lib: Library, id: string, params: URLSearchParams): string {
  const d = lib.index.taxonomy.domains.find((x) => x.id === id);
  if (!d) return notFound(`No problem area “${esc(id)}”.`);
  const apps = lib.index.topics.filter((t) => t.type === 'application' && t.domains.includes(id));
  const sel: Record<string, string | null> = { equation: params.get('equation'), geometry: params.get('geometry') };
  const shown = apps.filter((t) => Object.entries(sel).every(([f, v]) => !v || (t.facets[f] ?? []).includes(v)));
  const facetRow = (f: string) => {
    const vals = [...new Set(apps.flatMap((t) => t.facets[f] ?? []))];
    const ft = lib.index.taxonomy.facets[f];
    return `<div class="filters" role="group" aria-label="${esc(ft.title)}"><span class="lbl">${esc(ft.title)}</span><button type="button" data-facet="${f}" data-v="" aria-pressed="${!sel[f]}">Any</button>${vals.map((v) => `<button type="button" data-facet="${f}" data-v="${v}" aria-pressed="${sel[f] === v}">${esc(ft.values[v])}</button>`).join('')}</div>`;
  };
  const primary = shown.filter((t) => t.domains[0] === id), secondary = shown.filter((t) => t.domains[0] !== id);
  const section = (h: string, items: IndexEntry[], area = false) => items.length ? `<h2 style="font-size:22px;margin-top:30px">${esc(h)}</h2><ul class="tlist">${items.sort((a, b) => Number(b.live) - Number(a.live)).map((t) => topicItem(lib, t, area)).join('')}</ul>` : '';
  const groups = d.groups.map((g) => section(g, primary.filter((t) => t.group === g))).join('') + section('Also relevant, from other areas', secondary, true);
  const math = new Map<string, number>();
  for (const t of apps) for (const m of mathOf(lib, t)) math.set(m.id, (math.get(m.id) ?? 0) + 1);
  const mathList = [...math.entries()].sort((a, b) => b[1] - a[1]).map(([mid, n]) => { const m = lib.byId.get(mid)!; return `<li><a href="${topicHref(mid)}" ${m.live ? '' : 'style="color:var(--mute)"'}>${label(m)}</a><span class="mute">${n}</span></li>`; }).join('');
  return `<div class="crumbs"><a href="#/">Home</a> › <span>Problem areas</span></div>
  <div class="lede"><h1>${esc(d.title)}</h1><p class="mute">${esc(d.summary)}</p></div>
  <div class="twocol"><div>${facetRow('equation')}${facetRow('geometry')}
  ${groups || `<p class="mute" style="margin-top:24px">No applications match these filters.</p>`}</div>
  <aside class="mathbox" style="margin-top:20px"><h3>Mathematics in this area</h3><p class="small mute" style="margin:0 0 8px">Functions and methods used by its applications, with how many use each.</p><ul>${mathList}</ul></aside></div>`;
}

/* ---------------- library ---------------- */
export function libraryView(lib: Library): string {
  const users = (id: string) => (lib.inbound.get(id) ?? []).filter((r) => lib.byId.get(r.from)?.type === 'application').length;
  return `<div class="crumbs"><a href="#/">Home</a> › <span>Library</span></div>
  <div class="lede"><h1>Mathematics library</h1><p class="mute">Functions, concepts, equations and methods, with how many applications use each. Most people arrive here from an application.</p></div>
  ${lib.index.taxonomy.library.map((s) => {
    const items = lib.index.topics.filter((t) => t.type === s.type).sort((a, b) => Number(b.live) - Number(a.live) || users(b.id) - users(a.id));
    return `<h2>${esc(s.title)}</h2><ul class="tlist">${items.map((t) => topicItem(lib, t).replace('</li>', `<span class="f"><span>Used by ${users(t.id)} application${users(t.id) === 1 ? '' : 's'}</span></span></li>`)).join('')}</ul>`;
  }).join('')}`;
}

/* ---------------- search ---------------- */
export function searchView(lib: Library, q: string, hits: Hit[], typeSel: string | null): string {
  const types = [...new Set(hits.map((h) => h.t.type))];
  const shown = typeSel ? hits.filter((h) => h.t.type === typeSel) : hits;
  return `<div class="crumbs"><a href="#/">Home</a> › <span>Search</span></div>
  <div class="lede"><h1>Results for “${esc(q)}”</h1><p class="mute">${hits.length} topic${hits.length === 1 ? '' : 's'}, complete pages first where relevance is similar.</p></div>
  <div class="filters" role="group" aria-label="Filter by type"><button type="button" data-type="" aria-pressed="${!typeSel}">All</button>${types.map((t) => `<button type="button" data-type="${t}" aria-pressed="${typeSel === t}">${TYPE_LABEL[t]}</button>`).join('')}</div>
  <ul class="tlist">${shown.map((h) => topicItem(lib, h.t, true)).join('') || '<li class="mute">No results.</li>'}</ul>`;
}

/* ---------------- topic ---------------- */
const OUT_LABEL: Record<string, string> = {
  uses: 'Uses', solves: 'Solves', 'derived-from': 'Derived from', 'special-case-of': 'Special case of', 'generalization-of': 'Generalises',
  'related-identity': 'Related', 'alternative-representation': 'Alternative form of', 'numerical-approximation-of': 'Approximates', 'analogous-to': 'Same method elsewhere',
};
const IN_LABEL: Record<string, string> = {
  uses: 'Used by', solves: 'Solved by', 'derived-from': 'Leads to', 'special-case-of': 'Special cases', 'generalization-of': 'Generalised by',
  'related-identity': 'Related', 'alternative-representation': 'Alternative forms', 'numerical-approximation-of': 'Approximated by', 'analogous-to': 'Same method elsewhere',
};
export function relatedHtml(lib: Library, t: IndexEntry): string {
  const groups = new Map<string, { id: string; note?: string }[]>();
  const add = (k: string, id: string, note?: string) => {
    if (!groups.has(k)) groups.set(k, []);
    if (!groups.get(k)!.some((x) => x.id === id)) groups.get(k)!.push({ id, note });
  };
  for (const r of t.relations) add(OUT_LABEL[r.type], r.target, r.note);
  for (const r of lib.inbound.get(t.id) ?? []) {
    const from = lib.byId.get(r.from)!;
    add(r.type === 'uses' && from.type === 'application' ? 'Used in applications' : IN_LABEL[r.type], r.from, r.note);
  }
  if (!groups.size) return '';
  const order = ['Used in applications', 'Uses', 'Solves', 'Same method elsewhere', 'Generalises', 'Generalised by', 'Special case of', 'Special cases', 'Used by', 'Solved by', 'Related'];
  const keys = [...groups.keys()].sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
  return `<div class="relbody">${keys.map((k) => {
    const items = groups.get(k)!.map(({ id, note }) => ({ e: lib.byId.get(id)!, note })).sort((a, b) => Number(b.e.live) - Number(a.e.live));
    return `<h4>${esc(k)}</h4><ul>${items.map(({ e, note }) => `<li><a href="${topicHref(e.id)}" ${e.live ? '' : 'class="pl" style="color:var(--mute)"'}>${label(e)}</a>${e.live ? '' : ' <small class="mute">planned</small>'}${note ? `<span class="nt">${esc(note)}</span>` : ''}</li>`).join('')}</ul>`;
  }).join('')}</div>`;
}

function crumbs(lib: Library, t: IndexEntry): string {
  if (t.type === 'application') {
    const d = domainOf(lib, t);
    return `<a href="#/">Home</a> › ${d ? `<a href="#/d/${d.id}">${esc(d.title)}</a> › <span>${esc(t.group ?? '')}</span>` : ''}`;
  }
  const sec = lib.index.taxonomy.library.find((s) => s.type === t.type);
  return `<a href="#/">Home</a> › <a href="#/library">Library</a> › <span>${esc(sec?.title ?? '')}</span>`;
}

export function topicView(lib: Library, t: IndexEntry, page: TopicPage | null, state: NavState): string {
  const back = state.from ? `<div class="backbar"><span>You came from <b>${state.from.title}</b>.</span><button type="button" data-back>← Back to it</button></div>` : '';
  const head = `<div class="crumbs">${crumbs(lib, t)}</div>${back}
    <div class="lede"><h1>${fmt(t.title)}</h1><p class="mute">${fmt(t.summary)}</p>
    <div class="meta"><span class="chip">${TYPE_LABEL[t.type]}</span>${statusChip(t)}<a class="maplink small" href="#/map?focus=${t.id}">See on the map</a></div></div>`;
  const rel = relatedHtml(lib, t);
  if (!page) {
    return `${head}<article data-topic="${t.id}"><p>This topic is planned and has no page yet. It is listed so you can see where it fits and what it connects to.</p>
      ${crossFieldHtml(lib, t)}${rel ? `<h2>Connections</h2>${rel}` : ''}</article>`;
  }
  const toc = page.toc.length > 1 ? `<nav class="toc" aria-label="On this page">${page.toc.map((h) => `<button type="button" data-sec="${h.id}">${esc(h.title)}</button>`).join('')}</nav>` : '';
  const refs = t.references.length ? `<h2 id="references">References</h2><ul class="reflist">${t.references.map((r) => `<li><a href="${esc(r.url)}">${esc(r.label)}</a></li>`).join('')}</ul>` : '';
  const how = `<details class="howchecked"><summary>How this page was checked · ${STATUS_LABEL[t.status]}</summary><p>${esc(t.verification ?? 'Not yet recorded.')}</p></details>`;
  return `${head}${toc}<article data-topic="${t.id}">${page.html}${crossFieldHtml(lib, t)}${rel ? `<div class="relinline"><h2 id="related">Related</h2>${rel}</div>` : ''}${refs}${how}</article>`;
}

export function notFound(msg: string): string {
  return `<div class="lede" style="margin-top:24px"><h1>Not found</h1><p class="mute">${msg}</p><p><a href="#/">Go to the start page</a></p></div>`;
}
