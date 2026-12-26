import { describe, expect, it } from 'vitest';
import { type Box, FULL, type Frame, arrange, fill } from './arrange';

// eight areas joined by twelve functions, as on the map's overview
const boxes: Box[] = [...Array.from({ length: 8 }, () => ({ r: 17, w: 92, below: 54 })), ...Array.from({ length: 12 }, (_, i) => ({ r: 10 + (i % 3) * 4, w: 78, below: 46 + (i % 3) * 4 }))];
const links: [number, number][] = Array.from({ length: 12 }, (_, i) => [0, 1, 2].map((j): [number, number] => [(i * 3 + j * 2) % 8, 8 + i])).flat();
const frame: Frame = { w: 356, h: 554, obstacles: [{ x0: 304, y0: 10, x1: 346, y1: 171 }] };
const rect = (p: { x: number; y: number }, b: Box) => ({ x0: p.x - b.w / 2, x1: p.x + b.w / 2, y0: p.y - b.r, y1: p.y + b.below });
type R = ReturnType<typeof rect>;
const overlap = (a: R, b: R) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

describe('arrange', () => {
  const at = arrange(boxes, links, frame), rs = at.map((p, i) => rect(p, boxes[i]));
  it('keeps every node and label inside the frame', () => {
    expect(fill(boxes, frame)).toBeLessThan(FULL);
    for (const r of rs) { expect(r.x0).toBeGreaterThanOrEqual(0); expect(r.x1).toBeLessThanOrEqual(frame.w); expect(r.y0).toBeGreaterThanOrEqual(0); expect(r.y1).toBeLessThanOrEqual(frame.h); }
  });
  it('overlaps no two boxes, and none with the buttons', () => {
    rs.forEach((a, i) => { for (let j = i + 1; j < rs.length; j++) expect(overlap(a, rs[j]), `${i} and ${j}`).toBe(false); expect(overlap(a, frame.obstacles[0]), `${i} and the buttons`).toBe(false); });
  });
  it('gives the same arrangement every time', () => expect(arrange(boxes, links, frame)).toEqual(at));
  it('untangles a ring of eight, which can be drawn without a crossing', () => {
    const P = arrange(boxes.slice(0, 8), Array.from({ length: 8 }, (_, i): [number, number] => [i, (i + 1) % 8]), frame);
    const s = (a: number, b: number, c: number) => (P[b].x - P[a].x) * (P[c].y - P[a].y) - (P[b].y - P[a].y) * (P[c].x - P[a].x);
    let n = 0;
    for (let i = 0; i < 8; i++) for (let j = i + 2; j < 8; j++) { const a = i, b = (i + 1) % 8, c = j, d = (j + 1) % 8; if (d !== a && s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) n++; }
    expect(n).toBe(0);
  });
  it('leaves no small node under a large button', () => {
    const dots: Box[] = Array.from({ length: 24 }, () => ({ r: 7, w: 14, below: 7 })), big = { x0: 10, y0: 10, x1: 130, y1: 60 };
    const P = arrange(dots, Array.from({ length: 23 }, (_, i): [number, number] => [i, i + 1]), { w: 200, h: 200, obstacles: [big] });
    P.forEach((p, i) => expect(overlap(rect(p, dots[i]), big), String(i)).toBe(false));
  });
  it('copes with nothing, one node, and more than fits', () => {
    expect(arrange([], [], frame)).toEqual([]);
    expect(arrange([boxes[0]], [], frame)).toHaveLength(1);
    for (const p of arrange(boxes, links, { w: 90, h: 120, obstacles: [] })) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
});
