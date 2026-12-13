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
}
export interface TopicPage {
  meta: TopicMeta;
  html: string;
  toc: { id: string; title: string }[];
  widgets: string[];
}
