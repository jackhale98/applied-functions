/* Content schema shared by the build script (validation) and the app (types). */
import { z } from 'zod';

export const TOPIC_TYPES = ['application', 'concept', 'equation', 'function', 'method', 'numerical'] as const;

/** Directed relationship types. "A uses B" is read from A's frontmatter. */
export const RELATION_TYPES = [
  'uses', // A uses B (an application uses an equation, a method uses a function)
  'solves', // A (method/function) solves B (equation)
  'derived-from',
  'special-case-of',
  'generalization-of',
  'related-identity',
  'alternative-representation',
  'numerical-approximation-of',
  'analogous-to', // same method, different setting (plane wall ↔ cylinder)
] as const;

export const STATUS = ['planned', 'draft', 'checked', 'reviewed'] as const;
/**
 * planned  – listed for structure only, no page
 * draft    – page exists; equations not yet machine-checked
 * checked  – formulas exercised by automated numerical tests; citations fetched
 * reviewed – additionally reviewed by a subject expert (recorded in `verification`)
 */

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids are kebab-case');

export const RelationSchema = z.object({ type: z.enum(RELATION_TYPES), target: id, note: z.string().optional() });

export const ReferenceSchema = z.object({
  label: z.string(),
  url: z.string().url(),
  /** e.g. "DLMF 10.22.37" or "Wikipedia: Bessel function (applications list)" */
  kind: z.enum(['dlmf', 'wikipedia', 'text', 'library', 'other']).default('other'),
});

export const TopicMetaSchema = z.object({
  id,
  title: z.string().min(3),
  short: z.string().optional(), // short label for navigation
  type: z.enum(TOPIC_TYPES),
  glyph: z.string().optional(), // thumbnail plot id, validated against src/app/glyphs.ts
  status: z.enum(STATUS),
  summary: z.string().min(10),
  domains: z.array(id).default([]),
  group: z.string().optional(), // sub-heading within a domain
  keywords: z.array(z.string()).default([]),
  facets: z.record(z.string(), z.array(id)).default({}),
  relations: z.array(RelationSchema).default([]),
  references: z.array(ReferenceSchema).default([]),
  verification: z.string().optional(),
}).strict(); // unknown keys are errors (catches YAML flow-mapping comma mistakes)
export type TopicMeta = z.infer<typeof TopicMetaSchema>;
export type Relation = z.infer<typeof RelationSchema>;

export const DomainSchema = z.object({
  id,
  title: z.string(),
  summary: z.string(),
  groups: z.array(z.string()),
});
export const TaxonomySchema = z.object({
  domains: z.array(DomainSchema),
  facets: z.record(z.string(), z.object({ title: z.string(), values: z.record(id, z.string()) })),
  library: z.array(z.object({ type: z.enum(TOPIC_TYPES), title: z.string() })),
});
export type Domain = z.infer<typeof DomainSchema>;
export type Taxonomy = z.infer<typeof TaxonomySchema>;

/* ---- Cross-field links and DLMF coverage ---- */
const Source = z.object({ label: z.string(), url: z.string().regex(/^https:\/\/(dlmf\.nist\.gov|en\.wikipedia\.org)\//, 'sources must be DLMF or Wikipedia') }).strict();

/** One DLMF chapter and where this library stands on it. */
export const COVERAGE = ['planned', 'candidate', 'reference', 'out-of-scope'] as const;
export const CoverageSchema = z.object({
  ch: z.number().int().min(1).max(36),
  title: z.string(),
  plan: z.enum(COVERAGE),
  topics: z.array(id).default([]),
  /** Why it matters to engineers, or why it is out of scope. */
  note: z.string(),
  keywords: z.array(z.string()).default([]),
}).strict();
export type Coverage = z.infer<typeof CoverageSchema>;

/** A use of a function in another field, with a source. */
export const ElsewhereSchema = z.object({
  function: id,
  field: z.string(),
  title: z.string(),
  note: z.string(),
  source: Source,
  /** Section to check against citations-verified.yaml when the source is DLMF. */
  dlmf: z.string().regex(/^\d+\.\d+$/).optional(),
  /** A page here that covers it, if any (live or planned). */
  topic: id.optional(),
}).strict();
export type Elsewhere = z.infer<typeof ElsewhereSchema>;

/** Two applications governed by the same mathematics, with a dictionary and a test that proves it. */
export const AnalogySchema = z.object({
  id,
  a: id,
  b: id,
  title: z.string(),
  why: z.string(),
  equation: z.string(),
  map: z.array(z.tuple([z.string(), z.string(), z.string()])).min(2),
  /** Exact name of the test in src/numerics/*.test.ts that checks the correspondence. */
  test: z.string(),
  sources: z.array(Source).default([]),
}).strict();
export type Analogy = z.infer<typeof AnalogySchema>;

/** Built artefacts. */
export interface IndexEntry extends TopicMeta {
  live: boolean;
  /** Plain text used for search (live pages only). */
  text?: string;
}
export interface ContentIndex {
  built: string;
  taxonomy: Taxonomy;
  topics: IndexEntry[];
  coverage: (Coverage & { live: boolean; cited: boolean })[];
  elsewhere: Elsewhere[];
  /** `equationHtml` is the rendered KaTeX of `equation`. */
  analogies: (Analogy & { equationHtml: string })[];
}
export interface TopicPage {
  meta: TopicMeta;
  html: string;
  toc: { id: string; title: string }[];
  widgets: string[];
}
