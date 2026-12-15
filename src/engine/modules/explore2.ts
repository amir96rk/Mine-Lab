import type { Module, Block } from '../types';
import { groupBy, countBy, topEntries, splitSentences, WORD_RE, q } from '../text';
import { loadData, type StopLists } from '../data';
import { tfidfRows } from './explore';

/* ------------------------------------------------------------------ */
export const keywords: Module = {
  id: 'keywords',
  title: 'Keyword extraction',
  category: 'explore',
  kind: 'analysis',
  needs: 'docs',
  summary: 'Pull out key phrases automatically with RAKE or TextRank.',
  explain: 'RAKE splits text into candidate phrases at stop words and punctuation, then scores each word by degree ÷ frequency (words that appear in long phrases score higher). TextRank builds a graph of words that occur near each other and ranks them with PageRank, the algorithm Google used for web pages. Both work on the raw text, so put this step before stop-word removal.',
  params: [
    { key: 'method', label: 'Method', type: 'select', default: 'rake', options: [{ value: 'rake', label: 'RAKE (key phrases)' }, { value: 'textrank', label: 'TextRank (key words)' }] },
    { key: 'top', label: 'How many', type: 'number', min: 5, max: 40, default: 15 },
    { key: 'window', label: 'Co-occurrence window (words)', type: 'number', min: 2, max: 10, default: 3, when: (p) => p.method === 'textrank' },
  ],
  async run(state, p) {
    const stop = new Set((await loadData<StopLists>('stopwords')).smart);
    const top = Number(p.top) || 15;
    const text = state.docs.map((d) => d.text).join('\n');
    if (p.method === 'textrank') {
      const win = Number(p.window) || 3;
      const edges = new Map<string, Map<string, number>>();
      for (const s of splitSentences(text)) {
        const ws = [...s.toLowerCase().matchAll(WORD_RE)].map((m) => m[0]).filter((w) => !stop.has(w) && w.length > 2 && !/^\d+$/.test(w));
        for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < Math.min(ws.length, i + win); j++) {
          if (ws[i] === ws[j]) continue;
          for (const [a, b] of [[ws[i], ws[j]], [ws[j], ws[i]]]) { const m = edges.get(a) || edges.set(a, new Map()).get(a)!; m.set(b, (m.get(b) || 0) + 1); }
        }
      }
      let score = new Map([...edges.keys()].map((k) => [k, 1]));
      const outW = new Map([...edges].map(([k, m]) => [k, [...m.values()].reduce((a, b) => a + b, 0)]));
      for (let it = 0; it < 40; it++) {
        const next = new Map<string, number>();
        for (const k of edges.keys()) {
          let s = 0;
          for (const [nb, w] of edges.get(k)!) s += (w / outW.get(nb)!) * score.get(nb)!;
          next.set(k, 0.15 + 0.85 * s);
        }
        score = next;
      }
      const rows = topEntries(score, top);
      return { state, blocks: [
        { kind: 'bars', title: 'TextRank keywords', valueLabel: 'TextRank score', rows: rows.map(([label, value]) => ({ label, value: +value.toFixed(3) })) },
        { kind: 'table', title: 'All keyword scores', columns: ['keyword', 'score'], rows: topEntries(score).map(([w, s]) => [w, +s.toFixed(4)]), numeric: [false, true], csvName: 'textrank' },
      ] };
    }
    // RAKE
    const phrases: string[][] = [];
    for (const chunk of text.toLowerCase().split(/[.,;:!?()"“”\n\r\t\-–—\[\]]+/)) {
      let cur: string[] = [];
      for (const m of chunk.matchAll(WORD_RE)) {
        const w = m[0];
        if (stop.has(w) || /^\d+$/.test(w)) { if (cur.length) phrases.push(cur); cur = []; }
        else cur.push(w);
      }
      if (cur.length) phrases.push(cur);
    }
    const freq = new Map<string, number>(), deg = new Map<string, number>();
    for (const ph of phrases) for (const w of ph) { freq.set(w, (freq.get(w) || 0) + 1); deg.set(w, (deg.get(w) || 0) + ph.length); }
    const scores = new Map<string, number>();
    for (const ph of phrases) { if (ph.length > 4) continue; const k = ph.join(' '); scores.set(k, ph.reduce((a, w) => a + deg.get(w)! / freq.get(w)!, 0)); }
    const counts = countBy(phrases, (ph) => ph.join(' '));
    const rows = topEntries(scores, top);
    return { state, blocks: [
      { kind: 'bars', title: 'RAKE key phrases', valueLabel: 'RAKE score', rows: rows.map(([label, value]) => ({ label, value: +value.toFixed(2), tip: `“${label}”: score ${value.toFixed(2)}, seen ${counts.get(label)}×` })) },
      { kind: 'table', title: 'All candidate phrases', columns: ['phrase', 'score', 'n'], rows: topEntries(scores).map(([k, s]) => [k, +s.toFixed(3), counts.get(k) || 0]), numeric: [false, true, true], csvName: 'rake' },
    ] };
  },
  r({ p }) {
    if (p.method === 'textrank') return { libs: ['udpipe', 'textrank', 'dplyr'], body: `# TextRank needs part-of-speech tags; udpipe adds them\nud_model <- udpipe_download_model("english")\nanno <- udpipe(docs$text, object = ud_model$file_model)\n\nkw <- textrank_keywords(anno$lemma,\n                        relevant = anno$upos %in% c("NOUN", "ADJ"),\n                        ngram_max = 1, p = 1)\nhead(kw$pagerank$vector |> sort(decreasing = TRUE), ${p.top})` };
    return { libs: ['udpipe', 'dplyr'], body: `ud_model <- udpipe_download_model("english")\nanno <- udpipe(docs$text, object = ud_model$file_model)\n\nkeywords_rake(anno, term = "lemma", group = "doc_id",\n              relevant = anno$upos %in% c("NOUN", "ADJ")) |>\n  arrange(desc(rake)) |>\n  head(${p.top})` };
  },
  py({ p }) {
    if (p.method === 'textrank') return { libs: ['spacy'], body: `import pytextrank  # pip install pytextrank\nnlp = spacy.load("en_core_web_sm")\nnlp.add_pipe("textrank")\ndoc = nlp(" ".join(docs["text"]))\nfor phrase in doc._.phrases[:${p.top}]:\n    print(round(phrase.rank, 3), phrase.text)` };
    return { libs: [], body: `from rake_nltk import Rake  # pip install rake-nltk\nrake = Rake(max_length=4)\nrake.extract_keywords_from_text(" ".join(docs["text"]))\nfor score, phrase in rake.get_ranked_phrases_with_scores()[:${p.top}]:\n    print(round(score, 2), phrase)` };
  },
};

/* ------------------------------------------------------------------ */
export function tfidfMatrix(tokens: { doc: string; token: string }[]) {
  const rows = tfidfRows(tokens as never);
  const docs = [...new Set(tokens.map((t) => t.doc))];
  const vocab = [...new Set(rows.map((r) => r.term))];
  const vi = new Map(vocab.map((v, i) => [v, i]));
  const X = docs.map(() => new Float64Array(vocab.length));
  const di = new Map(docs.map((d, i) => [d, i]));
  for (const r of rows) X[di.get(r.doc)!][vi.get(r.term)!] = r.tf_idf;
  return { docs, vocab, X };
}

const norm = (v: Float64Array) => Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1;
export function cosine(a: Float64Array, b: Float64Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s / (norm(a) * norm(b));
}

export const similarity: Module = {
  id: 'similarity',
  title: 'Document similarity',
  category: 'explore',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Compare every pair of documents with cosine similarity of their tf-idf vectors.',
  explain: 'Each document becomes a vector with one number per word (its tf-idf). Cosine similarity measures the angle between two vectors: 1 = the same word profile, 0 = no shared distinctive words.',
  params: [],
  run(state) {
    const t = (id: string) => state.docs.find((d) => d.id === id)?.title || id;
    const { docs, X } = tfidfMatrix(state.tokens || []);
    if (docs.length < 2) return { state, blocks: [{ kind: 'note', tone: 'warn', text: 'Add at least two documents.' }] };
    const shown = docs.slice(0, 30);
    const values = shown.map((_, i) => shown.map((__, j) => +cosine(X[i], X[j]).toFixed(3)));
    const pairs: (string | number)[][] = [];
    for (let i = 0; i < docs.length; i++) for (let j = i + 1; j < docs.length; j++) pairs.push([t(docs[i]), t(docs[j]), +cosine(X[i], X[j]).toFixed(4)]);
    pairs.sort((a, b) => (b[2] as number) - (a[2] as number));
    return { state, blocks: [
      { kind: 'heatmap', title: 'Cosine similarity (tf-idf)', labels: shown.map(t), values, valueLabel: 'cosine similarity' },
      { kind: 'table', title: 'Most similar pairs', columns: ['doc 1', 'doc 2', 'cosine'], rows: pairs, numeric: [false, false, true], csvName: 'similarity' },
    ] };
  },
  r() {
    return { libs: ['dplyr', 'tidytext', 'widyr'], body: `tokens |>\n  count(doc, word) |>\n  bind_tf_idf(word, doc, n) |>\n  pairwise_similarity(doc, word, tf_idf, upper = FALSE, sort = TRUE)` };
  },
  py() {
    return { libs: ['pandas'], body: `from sklearn.feature_extraction.text import TfidfVectorizer\nfrom sklearn.metrics.pairwise import cosine_similarity\n\njoined = tokens.groupby("doc")["word"].apply(" ".join)\nX = TfidfVectorizer(token_pattern=r"\\S+").fit_transform(joined)\nsim = pd.DataFrame(cosine_similarity(X), index=joined.index, columns=joined.index)\nprint(sim.round(3))` };
  },
};

/* ------------------------------------------------------------------ */
const POS_TAGS = ['Noun', 'Verb', 'Adjective', 'Adverb', 'Pronoun', 'Determiner', 'Preposition', 'Conjunction', 'Value'];
const ENT_TAGS = ['Person', 'Place', 'Organization', 'Date'];

export const posNer: Module = {
  id: 'pos',
  title: 'Parts of speech & entities',
  category: 'explore',
  kind: 'analysis',
  needs: 'docs',
  summary: 'Tag nouns, verbs and adjectives, and find people, places and organizations.',
  explain: 'Part-of-speech tagging labels each word as a noun, verb, adjective… Named-entity recognition (NER) finds names of people, places and organizations. The in-browser tagger (compromise.js) is rule-based and small; spaCy and udpipe in the code panel use trained statistical models and are more accurate. Use raw text (before cleaning) because capital letters help.',
  params: [{ key: 'show', label: 'Highlight', type: 'select', default: 'entities', options: [{ value: 'entities', label: 'Named entities' }, { value: 'pos', label: 'Parts of speech' }] }],
  async run(state, p) {
    const { default: nlp } = await import('compromise');
    const blocks: Block[] = [];
    const entCounts = new Map<string, number>();
    const posCounts = new Map<string, Map<string, number>>();
    const tagged = state.docs.slice(0, 10).map((d) => {
      const doc = nlp(d.text.slice(0, 20000));
      const ents: [string, string][] = [];
      doc.people().out('array').forEach((x: string) => ents.push([x, 'Person']));
      doc.places().out('array').forEach((x: string) => ents.push([x, 'Place']));
      doc.organizations().out('array').forEach((x: string) => ents.push([x, 'Organization']));
      for (const [x, tag] of ents) { const k = `${x.replace(/[.,;:!?]+$/, '')}\u0000${tag}`; entCounts.set(k, (entCounts.get(k) || 0) + 1); }
      const spans: { text: string; tag?: string }[] = [];
      const terms = doc.json({ terms: { tags: true } }) as { terms: { text: string; pre: string; post: string; tags: string[] }[] }[];
      for (const s of terms) for (const term of s.terms) {
        const tag = p.show === 'pos' ? POS_TAGS.find((x) => term.tags.includes(x)) : ENT_TAGS.find((x) => term.tags.includes(x));
        if (term.pre) spans.push({ text: term.pre });
        spans.push({ text: term.text, tag });
        if (term.post) spans.push({ text: term.post });
        const pt = POS_TAGS.find((x) => term.tags.includes(x));
        if (pt) { const m = posCounts.get(pt) || posCounts.set(pt, new Map()).get(pt)!; const w = term.text.toLowerCase(); m.set(w, (m.get(w) || 0) + 1); }
      }
      return { title: d.title, spans };
    });
    blocks.push({ kind: 'tagged', title: p.show === 'pos' ? 'Parts of speech' : 'Named entities', docs: tagged, tags: p.show === 'pos' ? POS_TAGS : ENT_TAGS.slice(0, 3) });
    if (state.docs.length > 10) blocks.push({ kind: 'note', text: 'Highlighting shows the first 10 documents.' });
    if (p.show === 'pos') {
      blocks.push({ kind: 'facets', title: 'Most frequent words by part of speech', valueLabel: 'count', facets: ['Noun', 'Verb', 'Adjective', 'Adverb'].map((tag) => ({ title: tag + 's', rows: topEntries(posCounts.get(tag) || new Map(), 10).map(([label, value]) => ({ label, value })) })) });
    }
    blocks.push({ kind: 'table', title: 'Entities found', columns: ['entity', 'type', 'n'], rows: topEntries(entCounts).map(([k, n]) => [...k.split('\u0000'), n]), numeric: [false, false, true], csvName: 'entities' });
    return { state, blocks };
  },
  r() {
    return { libs: ['udpipe', 'dplyr'], body: `ud_model <- udpipe_download_model("english")\nanno <- udpipe(docs$text, object = ud_model$file_model, doc_id = docs$doc) |>\n  as_tibble()\n\n# parts of speech\nanno |> count(upos, sort = TRUE)\nanno |> filter(upos == "ADJ") |> count(lemma, sort = TRUE)\n\n# named entities: udpipe has none; use spacyr (needs Python + spaCy)\n# spacyr::spacy_parse(docs$text, entity = TRUE) |> spacyr::entity_extract()` };
  },
  py() {
    return { libs: ['spacy', 'pandas'], body: `nlp = spacy.load("en_core_web_sm")  # python -m spacy download en_core_web_sm\n\nrows, ents = [], []\nfor doc_id, doc in zip(docs["doc"], nlp.pipe(docs["text"])):\n    rows += [(doc_id, t.text, t.lemma_, t.pos_) for t in doc]\n    ents += [(doc_id, e.text, e.label_) for e in doc.ents]\n\npos = pd.DataFrame(rows, columns=["doc", "word", "lemma", "pos"])\nprint(pos["pos"].value_counts())\nprint(pd.DataFrame(ents, columns=["doc", "entity", "type"]).value_counts(["entity", "type"]))` };
  },
};
