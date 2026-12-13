// Runs after `npm run content` (see package.json "test"). Checks invariants of the built index.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import type { ContentIndex, TopicPage } from '../src/content/schema';
import { WIDGET_NAMES } from '../src/widgets/names';

const ROOT = path.resolve(import.meta.dirname, '..');
const index: ContentIndex = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content/index.json'), 'utf8'));
const ids = new Set(index.topics.map((t) => t.id));
const live = index.topics.filter((t) => t.live);

describe('content index', () => {
  it('every relation resolves', () => {
    for (const t of index.topics) for (const r of t.relations) expect(ids.has(r.target), `${t.id} → ${r.target}`).toBe(true);
  });
  it('every live page has a topic file whose widgets are registered', () => {
    for (const t of live) {
      const page: TopicPage = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content/topics', `${t.id}.json`), 'utf8'));
      for (const w of page.widgets) expect(WIDGET_NAMES as readonly string[]).toContain(w);
      for (const m of page.html.matchAll(/data-topic="([^"]+)"/g)) expect(live.map((x) => x.id)).toContain(m[1]);
    }
  });
  it('every application belongs to a known domain group', () => {
    for (const t of index.topics.filter((x) => x.type === 'application')) {
      const d = index.taxonomy.domains.find((x) => x.id === t.domains[0]);
      expect(d, t.id).toBeTruthy();
      expect(d!.groups, t.id).toContain(t.group);
    }
  });
  it('every DLMF citation has been checked against dlmf.nist.gov', () => {
    const verified = new Set((YAML.parse(fs.readFileSync(path.join(ROOT, 'content/citations-verified.yaml'), 'utf8')) as { dlmf: string }[]).map((v) => String(v.dlmf)));
    const claims: { page: string; dlmf: string }[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/content/claims.json'), 'utf8'));
    const missing = claims.filter((c) => !verified.has(c.dlmf));
    expect(missing, 'unverified citations').toEqual([]);
  });
  it('checked/reviewed pages record how they were verified', () => {
    for (const t of live.filter((x) => x.status === 'checked' || x.status === 'reviewed')) expect(t.verification, t.id).toBeTruthy();
  });
});
