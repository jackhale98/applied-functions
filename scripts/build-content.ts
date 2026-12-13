/* ==========================================================================
   Content build: content/**.md + taxonomy.yaml + planned.yaml
     → public/content/index.json, public/content/topics/<id>.json,
       public/content/claims.json (every DLMF citation, for the verifier)

   Markdown extensions
     [[id]] / [[id|text]] / [[id#section|text]]   topic link (validated)
     $...$, $$...$$                                 KaTeX, rendered at build time
     :::eq dlmf=10.2.1                              display equation with a
     <tex>                                          DLMF citation
     :::
     ::widget{name="conduction" geometry="slab"}    interactive widget mount
     [text](dlmf:10.22.37)                          DLMF citation link
     ## Heading {#anchor}                           explicit heading id
   Any broken link, unknown relation target, schema error or KaTeX error
   fails the build.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import YAML from 'yaml';
import { WIDGET_NAMES } from '../src/widgets/names';
import { GLYPHS } from '../src/app/glyphs';
import { TaxonomySchema, TopicMetaSchema, type IndexEntry, type TopicMeta, type TopicPage } from '../src/content/schema';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'content');
const OUT = path.join(ROOT, 'public', 'content');
const WIDGETS: readonly string[] = WIDGET_NAMES;

const errors: string[] = [];
const fail = (file: string, msg: string) => errors.push(`${path.relative(ROOT, file)}: ${msg}`);

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.endsWith('.md') ? [path.join(dir, d.name)] : []);
}

function splitFrontmatter(src: string, file: string): { data: unknown; body: string } {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) { fail(file, 'missing YAML frontmatter'); return { data: {}, body: src }; }
  return { data: YAML.parse(m[1]), body: m[2] };
}

const dlmfUrl = (eq: string) => `https://dlmf.nist.gov/${eq.split('.').slice(0, 2).join('.')}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const md = new MarkdownIt({ html: true, typographer: true, linkify: false });
/** Link labels and titles use plain-text subscripts (J_ν, I_ν); render them as <sub>. */
const subs = (html: string) => html.replace(/([A-Za-zΓ])_\{?([A-Za-z0-9ν,]+)\}?/g, '$1<sub>$2</sub>');

/* ---- load taxonomy + topics ---- */
const taxonomy = TaxonomySchema.parse(YAML.parse(fs.readFileSync(path.join(SRC, 'taxonomy.yaml'), 'utf8')));
const domainIds = new Set(taxonomy.domains.map((d) => d.id));

interface Raw { file: string; meta: TopicMeta; body: string; live: boolean }
const raws: Raw[] = [];
for (const file of walk(SRC)) {
  const { data, body } = splitFrontmatter(fs.readFileSync(file, 'utf8'), file);
  const r = TopicMetaSchema.safeParse(data);
  if (!r.success) { fail(file, r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')); continue; }
  if (r.data.status === 'planned') fail(file, 'a page with a body cannot have status "planned"');
  raws.push({ file, meta: r.data, body, live: true });
}
const plannedFile = path.join(SRC, 'planned.yaml');
for (const p of YAML.parse(fs.readFileSync(plannedFile, 'utf8')) as unknown[]) {
  const r = TopicMetaSchema.safeParse({ status: 'planned', ...(p as object) });
  if (!r.success) { fail(plannedFile, `${(p as { id?: string }).id}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`); continue; }
  raws.push({ file: plannedFile, meta: r.data, body: '', live: false });
}

const byId = new Map<string, Raw>();
for (const r of raws) {
  if (byId.has(r.meta.id)) fail(r.file, `duplicate id "${r.meta.id}" (also in ${path.relative(ROOT, byId.get(r.meta.id)!.file)})`);
  byId.set(r.meta.id, r);
}
for (const r of raws) {
  for (const d of r.meta.domains) if (!domainIds.has(d)) fail(r.file, `unknown domain "${d}"`);
  if (!r.meta.glyph) fail(r.file, `${r.meta.id}: missing glyph`);
  else if (!(GLYPHS as readonly string[]).includes(r.meta.glyph)) fail(r.file, `${r.meta.id}: unknown glyph "${r.meta.glyph}"`);
  const dom = taxonomy.domains.find((d) => d.id === r.meta.domains[0]);
  if (r.meta.type === 'application' && r.meta.group && dom && !dom.groups.includes(r.meta.group)) fail(r.file, `group "${r.meta.group}" not listed for domain ${dom.id}`);
  for (const rel of r.meta.relations) if (!byId.has(rel.target)) fail(r.file, `relation target "${rel.target}" does not exist`);
  for (const [facet, vals] of Object.entries(r.meta.facets)) {
    const f = taxonomy.facets[facet];
    if (!f) fail(r.file, `unknown facet "${facet}"`);
    else for (const v of vals) if (!(v in f.values)) fail(r.file, `unknown ${facet} value "${v}"`);
  }
}

/* ---- render ---- */
function tex(t: string, display: boolean, file: string): string {
  try { return katex.renderToString(t.trim(), { displayMode: display, throwOnError: true, output: 'htmlAndMathml', strict: 'ignore' }); }
  catch (e) { fail(file, `KaTeX: ${(e as Error).message}`); return `<code>${esc(t)}</code>`; }
}

const claims: { page: string; dlmf: string }[] = [];

function render(r: Raw): TopicPage {
  const ph: string[] = [];
  const hold = (html: string, block = false) => { ph.push(html); return block ? `\n\nAFPH${ph.length - 1}X\n\n` : `AFPH${ph.length - 1}X`; };
  const widgets: string[] = [];
  let s = r.body;

  s = s.replace(/^:::eq([^\n]*)\n([\s\S]*?)\n:::\s*$/gm, (_m, attrs: string, body: string) => {
    const dl = attrs.match(/dlmf=([\d.]+)/)?.[1];
    if (dl) claims.push({ page: r.meta.id, dlmf: dl });
    const ref = dl ? `<a class="eqref" href="${dlmfUrl(dl)}" data-dlmf="${dl}">DLMF (${dl})</a>` : '';
    return hold(`<div class="eq"><div class="tex">${tex(body, true, r.file)}</div>${ref}</div>`, true);
  });
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, t: string) => hold(`<div class="eq"><div class="tex">${tex(t, true, r.file)}</div></div>`, true));
  s = s.replace(/(?<![\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_m, t: string) => hold(tex(t, false, r.file)));
  s = s.replace(/^::widget\{([^}]*)\}\s*$/gm, (_m, attrs: string) => {
    const props: Record<string, string> = {};
    for (const a of attrs.matchAll(/(\w+)="([^"]*)"/g)) props[a[1]] = a[2];
    if (!WIDGETS.includes(props.name)) fail(r.file, `unknown widget "${props.name}"`);
    widgets.push(props.name);
    return hold(`<div class="widget" data-widget="${esc(props.name)}" data-props="${esc(JSON.stringify(props))}"><p class="widget-loading">Loading interactive figure…</p></div>`, true);
  });
  s = s.replace(/\[\[([a-z0-9-]+)(?:#([a-z0-9-]+))?(?:\\?\|([^\]]+))?\]\]/g, (_m, tid: string, sec: string | undefined, text: string | undefined) => {
    const t = byId.get(tid);
    if (!t) { fail(r.file, `broken link [[${tid}]]`); return text ?? tid; }
    const label = text ?? t.meta.short ?? t.meta.title;
    const lab = subs(md.renderInline(label));
    if (!t.live) return hold(`<span class="planned" title="Planned topic: ${esc(t.meta.title)}">${lab}</span>`);
    return hold(`<a class="tlink" href="#/t/${tid}${sec ? `?sec=${sec}` : ''}" data-topic="${tid}">${lab}</a>`);
  });

  const toc: { id: string; title: string }[] = [];
  const env = {};
  const tokens = md.parse(s, env);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== 'heading_open') continue;
    const inline = tokens[i + 1];
    let hid = '';
    inline.content = inline.content.replace(/\s*\{#([a-z0-9-]+)\}\s*$/, (_m, x: string) => { hid = x; return ''; });
    if (inline.children) {
      const last = inline.children[inline.children.length - 1];
      if (last?.type === 'text') last.content = last.content.replace(/\s*\{#[a-z0-9-]+\}\s*$/, '');
    }
    hid ||= slug(inline.content);
    t.attrSet('id', hid);
    if (t.tag === 'h2') toc.push({ id: hid, title: inline.content.replace(/AFPH\d+X/g, '').trim() });
  }
  let html = md.renderer.render(tokens, md.options, env);
  html = html.replace(/<p>AFPH(\d+)X<\/p>/g, (_m, n) => ph[+n]).replace(/AFPH(\d+)X/g, (_m, n) => ph[+n]);
  html = html.replace(/href="dlmf:([\d.]+)"/g, (_m, eq: string) => { claims.push({ page: r.meta.id, dlmf: eq }); return `href="${dlmfUrl(eq)}" data-dlmf="${eq}"`; });
  const raw = html.match(/\]\((?:dlmf:|https?:)[^)]*\)|\[\[[^\]]*\]\]/);
  if (raw) fail(r.file, `unrendered link "${raw[0]}" (markdown inside an HTML block is not processed; use <a href>)`);
  html = html.replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>');
  for (const ref of r.meta.references) if (ref.kind === 'dlmf') claims.push({ page: r.meta.id, dlmf: ref.label.replace(/^DLMF\s*/, '') });
  return { meta: r.meta, html, toc, widgets };
}

const plain = (html: string) => html.replace(/<span class="katex[\s\S]*?<\/annotation><\/semantics><\/math><\/span>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'topics'), { recursive: true });
const index: IndexEntry[] = [];
for (const r of raws) {
  if (!r.live) { index.push({ ...r.meta, live: false }); continue; }
  const page = render(r);
  fs.writeFileSync(path.join(OUT, 'topics', `${r.meta.id}.json`), JSON.stringify(page));
  index.push({ ...r.meta, live: true, text: plain(page.html) });
}

if (errors.length) {
  console.error(`\nContent build failed with ${errors.length} error(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ built: new Date().toISOString(), taxonomy, topics: index }));
fs.writeFileSync(path.join(OUT, 'claims.json'), JSON.stringify(claims, null, 1));
const live = index.filter((t) => t.live).length;
console.log(`content: ${live} pages, ${index.length - live} planned topics, ${claims.length} DLMF citations`);
