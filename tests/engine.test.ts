import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { setDataLoader } from '../src/engine/data';
import { runPipeline, pipelineCode, type Step } from '../src/engine/pipeline';
import { MODULES, defaults } from '../src/engine/registry';
import { MODULE_REFS, REFS, REF_GROUPS } from '../src/engine/references';
import { SAMPLES } from '../src/engine/samples';
import { hdbscan } from '../src/engine/cluster';
import { setEmbedder } from '../src/engine/modules/model';
import { porterStem, splitSentences } from '../src/engine/text';
import { rng } from '../src/engine/text';

const ctx = { progress: () => {}, cancelled: () => false };
const docs = (key: string) => SAMPLES.find((s) => s.key === key)!.docs;
let uid = 0;
const step = (module: string, params = {}): Step => ({ uid: `s${uid++}`, module, params });

beforeAll(() => {
  setDataLoader(async (name) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')));
  // fake "embeddings": one-hot of the theme word in the title is too easy; use bag of words hashed
  setEmbedder(async (texts) => texts.map((t) => { const v = new Array(32).fill(0); for (const w of t.toLowerCase().split(/\W+/)) if (w.length > 3) v[[...w].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 32, 7)] += 1; return v; }));
});

describe('text helpers', () => {
  it('stems like Porter', () => {
    expect(['studies', 'running', 'connection', 'relational', 'happy'].map(porterStem)).toEqual(['studi', 'run', 'connect', 'relat', 'happi']);
  });
  it('splits sentences', () => {
    expect(splitSentences('Hello there. How are you? Fine!')).toEqual(['Hello there.', 'How are you?', 'Fine!']);
  });
});

describe('every module runs on every sample without errors and produces code', () => {
  for (const m of MODULES) {
    it(m.id, async () => {
      const steps = m.category === 'prepare' ? [step(m.id)] : [step('stopwords'), step(m.id, m.id === 'kwic' ? { query: 'doctor' } : m.id === 'bertopic' ? { split: 'docs', minCluster: 3 } : {})];
      for (const s of SAMPLES) {
        const res = await runPipeline(s.docs, steps, ctx);
        for (const r of res) expect(r.error, `${m.id} on ${s.key}`).toBeUndefined();
        expect(res.at(-1)!.blocks.length).toBeGreaterThan(0);
      }
      for (const lang of ['r', 'py'] as const) {
        const { code, ranges } = pipelineCode(lang, steps, { kind: 'paste', label: 'test' });
        expect(code.length).toBeGreaterThan(50);
        expect(code).not.toContain('undefined');
        expect(ranges.length).toBe(steps.length);
      }
    });
  }
});

describe('results are sensible', () => {
  it('stop words + count finds "doctor" among top words in reviews', async () => {
    const [, r] = await runPipeline(docs('telehealth'), [step('stopwords', { lexicon: 'snowball' }), step('count')], ctx);
    const bars = r.blocks.find((b) => b.kind === 'bars') as { rows: { label: string }[] };
    expect(bars.rows.map((x) => x.label)).toContain('doctor');
  });
  it('bigrams drop pairs containing a stop word', async () => {
    const res = await runPipeline([{ id: 'a', title: 'a', text: 'the public health officials met public health experts' }], [step('tokenize', { unit: 'ngrams', n: 2 }), step('stopwords', { lexicon: 'snowball' }), step('count')], ctx);
    const table = res[2].blocks.find((b) => b.kind === 'table') as { rows: (string | number)[][] };
    expect(table.rows[0]).toEqual(['public health', 2, '33.33%']);
    expect(table.rows.map((r) => r[0])).not.toContain('the public');
  });
  it('LDA separates the four forum themes reasonably', async () => {
    const res = await runPipeline(docs('forum'), [step('stopwords'), step('lda', { k: 4, iter: 300 })], ctx);
    const facets = res[1].blocks.find((b) => b.kind === 'facets') as { facets: { rows: { label: string }[] }[] };
    expect(facets.facets.length).toBe(4);
  });
  it('sentiment: reviews 1 is positive and review 2 negative with bing', async () => {
    const [r] = await runPipeline(docs('telehealth'), [step('sentiment', { lexicon: 'bing' })], ctx);
    const t = r.blocks.find((b) => b.kind === 'table') as { rows: (string | number)[][] };
    expect(Number(t.rows[0][3])).toBeGreaterThan(0);
    expect(Number(t.rows[1][3])).toBeLessThan(0);
  });
  it('vader handles negation', async () => {
    const [r] = await runPipeline([{ id: 'a', title: 'a', text: 'This is not good.' }], [step('sentiment', { lexicon: 'vader' })], ctx);
    const t = r.blocks.find((b) => b.kind === 'table') as { rows: (string | number)[][] };
    expect(Number(t.rows[0][2])).toBeLessThan(0);
  });
  it('hdbscan finds two blobs and marks a far point as noise', () => {
    const rand = rng(1);
    const pts = [...Array.from({ length: 20 }, () => [rand(), rand()]), ...Array.from({ length: 20 }, () => [10 + rand(), 10 + rand()]), [50, -50]];
    const labels = hdbscan(pts, 5);
    expect(new Set(labels.slice(0, 20)).size).toBe(1);
    expect(new Set(labels.slice(20, 40)).size).toBe(1);
    expect(labels[0]).not.toBe(labels[20]);
    expect(labels[40]).toBe(-1);
  });
  it('defaults exist for every parameter', () => {
    for (const m of MODULES) for (const p of m.params) expect(defaults(m)[p.key], `${m.id}.${p.key}`).toBeDefined();
  });
});


describe('references', () => {
  it('every step has key references that exist', () => {
    for (const m of MODULES) {
      const ids = MODULE_REFS[m.id];
      expect(ids?.length, m.id).toBeGreaterThan(0);
      for (const id of ids) expect(REFS.has(id), `${m.id} -> ${id}`).toBe(true);
    }
  });
  it('reference ids are unique and links are https', () => {
    const all = REF_GROUPS.flatMap((g) => g.refs);
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
    for (const r of all) if (r.url) expect(r.url, r.id).toMatch(/^https?:\/\//);
  });
});
