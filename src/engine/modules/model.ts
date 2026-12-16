import type { Module, Block, State, RunCtx, Token } from '../types';
import { groupBy, rng, splitSentences, WORD_RE, topEntries, countBy, q } from '../text';
import { hdbscan, kmeans, pca } from '../cluster';
import { tfidfMatrix } from './explore2';
import { loadData, type StopLists } from '../data';

const pause = () => new Promise((r) => setTimeout(r, 0));
const titleOf = (s: State) => (id: string) => s.docs.find((d) => d.id === id)?.title || id;

function vocabulary(tokens: Token[]) {
  const vocab = [...new Set(tokens.map((t) => t.token))];
  const vi = new Map(vocab.map((v, i) => [v, i]));
  const byDoc = [...groupBy(tokens, (t) => t.doc)];
  return { vocab, docs: byDoc.map(([d]) => d), ids: byDoc.map(([, ts]) => ts.map((t) => vi.get(t.token)!)) };
}

function topicBlocks(state: State, vocab: string[], topicWord: number[][], docTopic: number[][], docs: string[], top: number, label: string): Block[] {
  const t = titleOf(state);
  const K = topicWord.length;
  const keys = Array.from({ length: K }, (_, k) => `Topic ${k + 1}`);
  const facets = topicWord.map((row, k) => ({
    title: `Topic ${k + 1}`,
    rows: row.map((v, i) => [vocab[i], v] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, top).map(([w, v]) => ({ label: w, value: +v.toFixed(4) })),
  }));
  const tableRows: (string | number)[][] = [];
  topicWord.forEach((row, k) => row.map((v, i) => [vocab[i], v] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([w, v]) => tableRows.push([k + 1, w, +v.toFixed(5)])));
  return [
    { kind: 'facets', title: `Top terms per topic (${label})`, valueLabel: label, facets },
    { kind: 'stacked', title: 'Topic mix of each document', valueLabel: 'share of document', keys, rows: docs.slice(0, 40).map((d, i) => ({ label: t(d), parts: keys.map((key, k) => ({ key, value: +docTopic[i][k].toFixed(3) })) })) },
    { kind: 'table', title: 'Topic–term weights', columns: ['topic', 'term', label], rows: tableRows, numeric: [true, false, true], csvName: 'topic-terms' },
    { kind: 'table', title: 'Document–topic shares', columns: ['doc', ...keys], rows: docs.map((d, i) => [t(d), ...docTopic[i].map((x) => +x.toFixed(4))]), numeric: [false, ...keys.map(() => true)], csvName: 'doc-topics' },
  ];
}

/* ------------------------------------------------------------------ */
export const lda: Module = {
  id: 'lda',
  title: 'Topic model: LDA',
  category: 'model',
  kind: 'analysis',
  needs: 'words',
  summary: 'Latent Dirichlet Allocation: discover k topics as mixtures of words.',
  explain: 'LDA assumes each document is a mix of k topics and each topic is a mix of words. It is fitted here with collapsed Gibbs sampling (like topicmodels::LDA(method = "Gibbs")). β (beta) = how likely a word is in a topic; γ (gamma) = how much of each document comes from each topic. α controls how many topics a document mixes (small α = fewer topics per document). Results change with the seed: try a few. Remove stop words first!',
  params: [
    { key: 'k', label: 'Number of topics (k)', type: 'range', min: 2, max: 20, step: 1, default: 3 },
    { key: 'alpha', label: 'α (document–topic prior)', type: 'number', min: 0.01, max: 10, step: 0.01, default: 0.1 },
    { key: 'beta', label: 'η / δ (topic–word prior)', type: 'number', min: 0.001, max: 1, step: 0.001, default: 0.01 },
    { key: 'iter', label: 'Gibbs iterations', type: 'number', min: 50, max: 3000, step: 50, default: 500 },
    { key: 'seed', label: 'Random seed', type: 'number', min: 1, max: 99999, default: 1234 },
    { key: 'top', label: 'Top terms to show', type: 'number', min: 5, max: 20, default: 10 },
  ],
  async run(state, p, ctx) {
    const { vocab, docs, ids } = vocabulary(state.tokens || []);
    const K = Number(p.k), alpha = Number(p.alpha), beta = Number(p.beta), iters = Number(p.iter), V = vocab.length;
    if (docs.length < 2 || V < K) return { state, blocks: [{ kind: 'note', tone: 'warn', text: 'LDA needs at least two documents and more distinct words than topics.' }] };
    const rand = rng(Number(p.seed));
    const nkw = Array.from({ length: K }, () => new Float64Array(V));
    const nk = new Float64Array(K);
    const ndk = ids.map(() => new Float64Array(K));
    const z = ids.map((ws, d) => ws.map((w) => { const k = Math.floor(rand() * K); nkw[k][w]++; nk[k]++; ndk[d][k]++; return k; }));
    const probs = new Float64Array(K);
    for (let it = 0; it < iters; it++) {
      for (let d = 0; d < ids.length; d++) {
        const ws = ids[d];
        for (let i = 0; i < ws.length; i++) {
          const w = ws[i], old = z[d][i];
          nkw[old][w]--; nk[old]--; ndk[d][old]--;
          let sum = 0;
          for (let k = 0; k < K; k++) { probs[k] = ((nkw[k][w] + beta) / (nk[k] + V * beta)) * (ndk[d][k] + alpha); sum += probs[k]; }
          let r = rand() * sum, k = 0;
          while (k < K - 1 && (r -= probs[k]) > 0) k++;
          z[d][i] = k; nkw[k][w]++; nk[k]++; ndk[d][k]++;
        }
      }
      if (it % 20 === 0) { ctx.progress(it / iters, `Gibbs sampling: iteration ${it} of ${iters}`); await pause(); if (ctx.cancelled()) throw new Error('cancelled'); }
    }
    const phi = nkw.map((row, k) => Array.from(row, (c) => (c + beta) / (nk[k] + V * beta)));
    const theta = ndk.map((row, d) => Array.from(row, (c) => (c + alpha) / (ids[d].length + K * alpha)));
    return { state, blocks: [{ kind: 'note', text: `Fitted ${K} topics on ${docs.length} documents and ${V.toLocaleString('en-US')} distinct words.` }, ...topicBlocks(state, vocab, phi, theta, docs, Number(p.top), 'β')] };
  },
  r({ p }) {
    return { libs: ['dplyr', 'tidytext', 'topicmodels', 'ggplot2'], body: `dtm <- tokens |>\n  count(doc, word) |>\n  cast_dtm(doc, word, n)\n\nlda_model <- LDA(dtm, k = ${p.k}, method = "Gibbs",\n                 control = list(alpha = ${p.alpha}, delta = ${p.beta},\n                                iter = ${p.iter}, seed = ${p.seed}))\n\n# beta: word probabilities per topic\ntidy(lda_model, matrix = "beta") |>\n  group_by(topic) |>\n  slice_max(beta, n = ${p.top}) |>\n  ungroup() |>\n  ggplot(aes(beta, reorder_within(term, beta, topic), fill = factor(topic))) +\n  geom_col(show.legend = FALSE) +\n  scale_y_reordered() +\n  facet_wrap(~topic, scales = "free") +\n  labs(y = NULL)\n\n# gamma: topic shares per document\ntidy(lda_model, matrix = "gamma")` };
  },
  py({ p }) {
    return { libs: ['pandas', 'numpy'], body: `from sklearn.feature_extraction.text import CountVectorizer\nfrom sklearn.decomposition import LatentDirichletAllocation\n\njoined = tokens.groupby("doc")["word"].apply(" ".join)\nvectorizer = CountVectorizer(token_pattern=r"\\S+")\nX = vectorizer.fit_transform(joined)\n\n# note: scikit-learn fits LDA with variational Bayes, not Gibbs sampling,\n# so the topics will be similar but not identical\nlda = LatentDirichletAllocation(n_components=${p.k}, doc_topic_prior=${p.alpha},\n                                topic_word_prior=${p.beta}, max_iter=50,\n                                random_state=${p.seed})\ngamma = lda.fit_transform(X)\nterms = vectorizer.get_feature_names_out()\nfor k, row in enumerate(lda.components_):\n    print(f"Topic {k + 1}:", ", ".join(terms[i] for i in row.argsort()[::-1][:${p.top}]))\nprint(pd.DataFrame(gamma, index=joined.index).round(3))` };
  },
};

/* ------------------------------------------------------------------ */
export const nmf: Module = {
  id: 'nmf',
  title: 'Topic model: NMF',
  category: 'model',
  kind: 'analysis',
  needs: 'words',
  summary: 'Non-negative matrix factorization of the tf-idf matrix into k topics.',
  explain: 'NMF splits the document × word tf-idf matrix V into two smaller non-negative matrices, W (document × topic) and H (topic × word), so that V ≈ W·H. It often gives sharper topics than LDA on short texts. Fitted with multiplicative updates (Lee & Seung).',
  params: [
    { key: 'k', label: 'Number of topics (k)', type: 'range', min: 2, max: 20, step: 1, default: 3 },
    { key: 'iter', label: 'Iterations', type: 'number', min: 50, max: 2000, step: 50, default: 300 },
    { key: 'seed', label: 'Random seed', type: 'number', min: 1, max: 99999, default: 1234 },
    { key: 'top', label: 'Top terms to show', type: 'number', min: 5, max: 20, default: 10 },
  ],
  async run(state, p, ctx) {
    const { docs, vocab, X } = tfidfMatrix(state.tokens || []);
    const K = Number(p.k), n = docs.length, V = vocab.length;
    if (n < 2 || V < K) return { state, blocks: [{ kind: 'note', tone: 'warn', text: 'NMF needs at least two documents and more distinct words than topics.' }] };
    const rand = rng(Number(p.seed));
    const W = Array.from({ length: n }, () => Float64Array.from({ length: K }, () => rand()));
    const H = Array.from({ length: K }, () => Float64Array.from({ length: V }, () => rand()));
    const eps = 1e-10;
    for (let it = 0; it < Number(p.iter); it++) {
      // H <- H * (Wt V) / (Wt W H)
      const WH = W.map((w) => Float64Array.from({ length: V }, (_, j) => { let s = 0; for (let k = 0; k < K; k++) s += w[k] * H[k][j]; return s; }));
      for (let k = 0; k < K; k++) for (let j = 0; j < V; j++) {
        let num = 0, den = 0;
        for (let i = 0; i < n; i++) { num += W[i][k] * X[i][j]; den += W[i][k] * WH[i][j]; }
        H[k][j] *= num / (den + eps);
      }
      const WH2 = W.map((w) => Float64Array.from({ length: V }, (_, j) => { let s = 0; for (let k = 0; k < K; k++) s += w[k] * H[k][j]; return s; }));
      for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
        let num = 0, den = 0;
        for (let j = 0; j < V; j++) { num += X[i][j] * H[k][j]; den += WH2[i][j] * H[k][j]; }
        W[i][k] *= num / (den + eps);
      }
      if (it % 10 === 0) { ctx.progress(it / Number(p.iter), `NMF: iteration ${it}`); await pause(); if (ctx.cancelled()) throw new Error('cancelled'); }
    }
    const share = W.map((w) => { const s = w.reduce((a, b) => a + b, 0) || 1; return Array.from(w, (x) => x / s); });
    return { state, blocks: topicBlocks(state, vocab, H.map((h) => Array.from(h)), share, docs, Number(p.top), 'weight') };
  },
  r({ p }) {
    return { libs: ['dplyr', 'tidytext', 'RcppML'], body: `dtm <- tokens |>\n  count(doc, word) |>\n  bind_tf_idf(word, doc, n) |>\n  cast_sparse(doc, word, tf_idf)\n\nset.seed(${p.seed})\nmodel <- RcppML::nmf(dtm, k = ${p.k}, maxit = ${p.iter})\n# model$h: topics x words; model$w: documents x topics\nterms <- colnames(dtm)\napply(model$h, 1, function(row) head(terms[order(row, decreasing = TRUE)], ${p.top}))` };
  },
  py({ p }) {
    return { libs: ['pandas'], body: `from sklearn.feature_extraction.text import TfidfVectorizer\nfrom sklearn.decomposition import NMF\n\njoined = tokens.groupby("doc")["word"].apply(" ".join)\nvectorizer = TfidfVectorizer(token_pattern=r"\\S+")\nX = vectorizer.fit_transform(joined)\n\nnmf = NMF(n_components=${p.k}, max_iter=${p.iter}, random_state=${p.seed})\nW = nmf.fit_transform(X)\nterms = vectorizer.get_feature_names_out()\nfor k, row in enumerate(nmf.components_):\n    print(f"Topic {k + 1}:", ", ".join(terms[i] for i in row.argsort()[::-1][:${p.top}]))` };
  },
};

/* ------------------------------------------------------------------ */
export const clusterDocs: Module = {
  id: 'cluster',
  title: 'Cluster documents (k-means)',
  category: 'model',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Group similar documents with k-means on tf-idf, shown on a 2-D map.',
  explain: 'Each document is a tf-idf vector. k-means puts documents into k groups so that each is close to its group\'s centre. The map uses principal component analysis (PCA) to squeeze the vectors into 2 dimensions, so distances on the map are only approximate.',
  params: [
    { key: 'k', label: 'Number of clusters (k)', type: 'range', min: 2, max: 12, step: 1, default: 3 },
    { key: 'seed', label: 'Random seed', type: 'number', min: 1, max: 99999, default: 42 },
  ],
  run(state, p) {
    const t = titleOf(state);
    const { docs, vocab, X } = tfidfMatrix(state.tokens || []);
    const K = Number(p.k);
    if (docs.length <= K) return { state, blocks: [{ kind: 'note', tone: 'warn', text: `You need more documents than clusters (you have ${docs.length}).` }] };
    const unit = X.map((x) => { const n = Math.sqrt(x.reduce((a, b) => a + b * b, 0)) || 1; return Float64Array.from(x, (v) => v / n); });
    const labels = kmeans(unit, K, Number(p.seed));
    const xy = pca(unit, 2);
    const groups = Array.from({ length: K }, (_, k) => `Cluster ${k + 1}`);
    const facets = groups.map((g, k) => {
      const mem = unit.filter((_, i) => labels[i] === k);
      const c = vocab.map((w, j) => [w, mem.reduce((a, x) => a + x[j], 0) / (mem.length || 1)] as [string, number]);
      return { title: `${g} (${mem.length} docs)`, rows: c.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value: +value.toFixed(3) })) };
    });
    return { state, blocks: [
      { kind: 'scatter', title: 'Documents on a 2-D map (PCA)', groups, points: docs.map((d, i) => ({ x: xy[i][0], y: xy[i][1], label: t(d), group: groups[labels[i]] })) },
      { kind: 'facets', title: 'Words that define each cluster (mean tf-idf)', valueLabel: 'mean tf-idf', facets },
      { kind: 'table', title: 'Cluster of each document', columns: ['doc', 'cluster'], rows: docs.map((d, i) => [t(d), labels[i] + 1]), numeric: [false, true], csvName: 'clusters' },
    ] };
  },
  r({ p }) {
    return { libs: ['dplyr', 'tidytext'], body: `m <- tokens |>\n  count(doc, word) |>\n  bind_tf_idf(word, doc, n) |>\n  cast_dtm(doc, word, tf_idf) |>\n  as.matrix()\nm <- m / sqrt(rowSums(m^2))\n\nset.seed(${p.seed})\nkm <- kmeans(m, centers = ${p.k}, nstart = 10)\npc <- prcomp(m)\nplot(pc$x[, 1:2], col = km$cluster, pch = 19)\ntext(pc$x[, 1:2], labels = rownames(m), pos = 3, cex = 0.7)` };
  },
  py({ p }) {
    return { libs: ['matplotlib'], body: `from sklearn.feature_extraction.text import TfidfVectorizer\nfrom sklearn.cluster import KMeans\nfrom sklearn.decomposition import PCA\n\njoined = tokens.groupby("doc")["word"].apply(" ".join)\nX = TfidfVectorizer(token_pattern=r"\\S+").fit_transform(joined)  # rows are L2-normalised\nlabels = KMeans(n_clusters=${p.k}, random_state=${p.seed}, n_init=10).fit_predict(X)\nxy = PCA(n_components=2).fit_transform(X.toarray())\nplt.scatter(xy[:, 0], xy[:, 1], c=labels)\nfor (x, y), name in zip(xy, joined.index):\n    plt.annotate(name, (x, y))\nplt.show()` };
  },
};

/* ------------------------------------------------------------------ */
type Embedder = (texts: string[], model: string, progress: (f: number, m?: string) => void) => Promise<number[][]>;

let embedder: Embedder = async (texts, model, progress) => {
  // Loaded from a CDN on first use, so the app itself stays small (the ONNX
  // runtime alone is ~25 MB). Same library and version as `npm i @huggingface/transformers`.
  const url = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
  const { pipeline } = (await import(/* @vite-ignore */ url)) as { pipeline: (task: string, model: string, opts: object) => Promise<(t: string[], o: object) => Promise<{ tolist(): unknown }>> };
  progress(0, 'Downloading the embedding model (once, then cached by your browser)…');
  const extractor = await pipeline('feature-extraction', model, { dtype: 'q8', progress_callback: (e: { status: string; progress?: number }) => { if (e.status === 'progress' && e.progress) progress(e.progress / 400, 'Downloading the embedding model…'); } });
  const out: number[][] = [];
  const B = 16;
  for (let i = 0; i < texts.length; i += B) {
    const t = await extractor(texts.slice(i, i + B), { pooling: 'mean', normalize: true });
    out.push(...(t.tolist() as number[][]));
    progress(0.25 + 0.45 * ((i + B) / texts.length), `Embedding ${Math.min(i + B, texts.length)} of ${texts.length} texts…`);
  }
  return out;
};
/** Tests replace the neural embedder. */
export function setEmbedder(fn: Embedder) { embedder = fn; }

function lsaEmbed(texts: string[], dims: number): number[][] {
  const toks = texts.flatMap((t, i) => [...t.toLowerCase().matchAll(WORD_RE)].map((m) => ({ doc: String(i), token: m[0] })));
  const { docs, X } = tfidfMatrix(toks);
  const full = texts.map((_, i) => X[docs.indexOf(String(i))] || new Float64Array(X[0]?.length || 1));
  return pca(full, Math.min(dims, texts.length - 1));
}

export const bertopic: Module = {
  id: 'bertopic',
  title: 'Topic model: BERTopic-style',
  category: 'model',
  kind: 'analysis',
  needs: 'docs',
  summary: 'Embed texts with a sentence-transformer, reduce with UMAP, cluster with HDBSCAN, label topics with c-TF-IDF.',
  explain: 'BERTopic finds topics from meaning, not just word counts: (1) a transformer model turns each text into a vector (embedding), (2) UMAP reduces the vectors to a few dimensions, (3) HDBSCAN finds dense clusters (texts that fit no cluster become “outliers”), (4) c-TF-IDF finds the words that make each cluster distinctive. This runs the same four steps in your browser; the first run downloads a ~25 MB model. Works best with 50+ texts: split long documents into sentences or paragraphs.',
  params: [
    { key: 'split', label: 'Texts to cluster', type: 'select', default: 'sentences', options: [{ value: 'docs', label: 'Each document' }, { value: 'paragraphs', label: 'Paragraphs' }, { value: 'sentences', label: 'Sentences' }] },
    { key: 'model', label: 'Embedding model', type: 'select', default: 'Xenova/all-MiniLM-L6-v2', options: [
      { value: 'Xenova/all-MiniLM-L6-v2', label: 'all-MiniLM-L6-v2 (English, fast; BERTopic default)' },
      { value: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', label: 'paraphrase-multilingual-MiniLM-L12-v2 (50+ languages)' },
      { value: 'Xenova/bge-small-en-v1.5', label: 'bge-small-en-v1.5 (English, higher quality)' },
      { value: 'lsa', label: 'No download: tf-idf + SVD (classic LSA)' },
    ] },
    { key: 'neighbors', label: 'UMAP n_neighbors', type: 'number', min: 2, max: 100, default: 15, help: 'Smaller = more local detail, more small topics.' },
    { key: 'components', label: 'UMAP n_components', type: 'number', min: 2, max: 20, default: 5 },
    { key: 'minDist', label: 'UMAP min_dist', type: 'number', min: 0, max: 0.99, step: 0.01, default: 0 },
    { key: 'clusterer', label: 'Clustering', type: 'select', default: 'hdbscan', options: [{ value: 'hdbscan', label: 'HDBSCAN (finds the number of topics)' }, { value: 'kmeans', label: 'k-means (you choose the number)' }] },
    { key: 'minCluster', label: 'HDBSCAN min_cluster_size', type: 'number', min: 2, max: 200, default: 5, when: (p) => p.clusterer === 'hdbscan' },
    { key: 'k', label: 'Number of topics (k)', type: 'range', min: 2, max: 20, step: 1, default: 4, when: (p) => p.clusterer === 'kmeans' },
    { key: 'top', label: 'Words per topic (top_n_words)', type: 'number', min: 3, max: 20, default: 8 },
    { key: 'seed', label: 'Random seed', type: 'number', min: 1, max: 99999, default: 42 },
  ],
  async run(state, p, ctx: RunCtx) {
    const units: { doc: string; text: string }[] = [];
    for (const d of state.docs) {
      const parts = p.split === 'sentences' ? splitSentences(d.text) : p.split === 'paragraphs' ? d.text.split(/\n\s*\n|\r?\n/).map((s) => s.trim()).filter(Boolean) : [d.text];
      for (const s of parts) if (s.length > 2) units.push({ doc: d.id, text: s.slice(0, 2000) });
    }
    const n = units.length;
    if (n < 6) return { state, blocks: [{ kind: 'note', tone: 'warn', text: `Only ${n} texts to cluster. Split into sentences or add more text (50+ works best).` }] };
    if (n > 3000) return { state, blocks: [{ kind: 'note', tone: 'warn', text: `${n} texts is too many to run in the browser; use at most 3,000 (try paragraphs instead of sentences).` }] };

    const emb = p.model === 'lsa' ? lsaEmbed(units.map((u) => u.text), 50) : await embedder(units.map((u) => u.text), String(p.model), ctx.progress);
    if (ctx.cancelled()) throw new Error('cancelled');
    const { UMAP } = await import('umap-js');
    const nn = Math.max(2, Math.min(Number(p.neighbors), n - 1));
    ctx.progress(0.72, 'Reducing dimensions with UMAP…');
    await pause();
    const reduced = new UMAP({ nComponents: Math.min(Number(p.components), n - 2), nNeighbors: nn, minDist: Number(p.minDist), random: rng(Number(p.seed)) }).fit(emb);
    ctx.progress(0.85, 'Clustering…');
    await pause();
    const labels = p.clusterer === 'kmeans' ? kmeans(reduced, Number(p.k), Number(p.seed)) : hdbscan(reduced, Number(p.minCluster));
    const map2d = new UMAP({ nComponents: 2, nNeighbors: nn, minDist: 0.1, random: rng(Number(p.seed)) }).fit(emb);

    // c-TF-IDF over the cluster "classes"
    const stop = new Set((await loadData<StopLists>('stopwords')).tidytext);
    const classes = [...new Set(labels)].sort((a, b) => a - b);
    const classCounts = new Map<number, Map<string, number>>();
    for (const c of classes) classCounts.set(c, countBy(units.filter((_, i) => labels[i] === c).flatMap((u) => [...u.text.toLowerCase().matchAll(WORD_RE)].map((m) => m[0]).filter((w) => !stop.has(w) && w.length > 2 && !/^\d+$/.test(w))), (w) => w));
    const f = new Map<string, number>();
    let totalWords = 0;
    for (const m of classCounts.values()) for (const [w, c] of m) { f.set(w, (f.get(w) || 0) + c); totalWords += c; }
    const A = totalWords / (classes.length || 1);
    const topicWords = new Map<number, [string, number][]>();
    for (const [c, m] of classCounts) {
      const tot = [...m.values()].reduce((a, b) => a + b, 0) || 1;
      topicWords.set(c, [...m].map(([w, cnt]) => [w, (cnt / tot) * Math.log(1 + A / f.get(w)!)] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, Number(p.top)));
    }
    const name = (c: number) => (c === -1 ? 'Outliers (−1)' : `Topic ${c}: ${topicWords.get(c)!.slice(0, 3).map(([w]) => w).join('_')}`);
    const groups = classes.map(name);
    const t = titleOf(state);
    const sizes = countBy(labels.map((l) => String(l)), (x) => x);
    const blocks: Block[] = [
      { kind: 'stats', items: [
        { label: 'texts clustered', value: n.toLocaleString('en-US') },
        { label: 'topics found', value: String(classes.filter((c) => c !== -1).length) },
        { label: 'outliers', value: String(sizes.get('-1') || 0) },
      ] },
      { kind: 'scatter', title: 'Texts on a 2-D UMAP map, coloured by topic', groups, points: units.map((u, i) => ({ x: map2d[i][0], y: map2d[i][1], label: u.text.slice(0, 120), group: name(labels[i]), tip: `${name(labels[i])}\n${t(u.doc)}: ${u.text.slice(0, 160)}` })) },
      { kind: 'facets', title: 'Topic words (c-TF-IDF)', valueLabel: 'c-TF-IDF', facets: classes.filter((c) => c !== -1).slice(0, 12).map((c) => ({ title: `${name(c)} (${sizes.get(String(c))} texts)`, rows: topicWords.get(c)!.map(([label, value]) => ({ label, value: +value.toFixed(4) })) })) },
      { kind: 'table', title: 'Topic of each text', columns: ['doc', 'text', 'topic'], rows: units.map((u, i) => [t(u.doc), u.text, labels[i]]), numeric: [false, false, true], csvName: 'bertopic-assignments' },
    ];
    if (p.model === 'lsa') blocks.unshift({ kind: 'note', text: 'Using tf-idf + SVD vectors instead of a neural model, so texts group by shared words, not meaning.' });
    return { state, blocks };
  },
  r({ p }) {
    const texts = p.split === 'sentences' ? 'unnest_tokens(docs, sentence, text, token = "sentences", to_lower = FALSE)$sentence' : p.split === 'paragraphs' ? 'unnest_tokens(docs, paragraph, text, token = "paragraphs", to_lower = FALSE)$paragraph' : 'docs$text';
    const emb = p.model === 'lsa'
      ? `sk <- import("sklearn")\nembedding_model <- sk$pipeline$make_pipeline(\n  sk$feature_extraction$text$TfidfVectorizer(),\n  sk$decomposition$TruncatedSVD(50L))`
      : `st <- import("sentence_transformers")\nembedding_model <- st$SentenceTransformer(${q(String(p.model).replace('Xenova/', p.model === 'Xenova/bge-small-en-v1.5' ? 'BAAI/' : 'sentence-transformers/'))})`;
    const cluster = p.clusterer === 'kmeans'
      ? `cluster_model <- import("sklearn.cluster")$KMeans(n_clusters = ${p.k}L, random_state = ${p.seed}L)`
      : `cluster_model <- import("hdbscan")$HDBSCAN(min_cluster_size = ${p.minCluster ?? 5}L, prediction_data = TRUE)`;
    return { libs: [], body: `# BERTopic is a Python library. From R you can call it through reticulate:\nlibrary(reticulate)\nbertopic <- import("bertopic")\numap <- import("umap")\n\ntexts <- ${texts}\n${emb}\n${cluster}\n\nmodel <- bertopic$BERTopic(\n  embedding_model = embedding_model,\n  umap_model = umap$UMAP(n_neighbors = ${p.neighbors}L, n_components = ${p.components}L,\n                         min_dist = ${p.minDist}, metric = "cosine", random_state = ${p.seed}L),\n  hdbscan_model = cluster_model,\n  top_n_words = ${p.top}L)\nout <- model$fit_transform(texts)\nmodel$get_topic_info()` };
  },
  py({ p }) {
    const split = p.split === 'sentences' ? `from nltk.tokenize import sent_tokenize\ntexts = [s for t in docs["text"] for s in sent_tokenize(t)]` : p.split === 'paragraphs' ? `texts = [s.strip() for t in docs["text"] for s in t.split("\\n") if s.strip()]` : `texts = docs["text"].tolist()`;
    const clusterer = p.clusterer === 'kmeans' ? `from sklearn.cluster import KMeans\ncluster_model = KMeans(n_clusters=${p.k}, random_state=${p.seed})` : `from hdbscan import HDBSCAN\ncluster_model = HDBSCAN(min_cluster_size=${p.minCluster}, prediction_data=True)`;
    const emb = p.model === 'lsa' ? `from sklearn.pipeline import make_pipeline\nfrom sklearn.decomposition import TruncatedSVD\nfrom sklearn.feature_extraction.text import TfidfVectorizer\nembedding_model = make_pipeline(TfidfVectorizer(), TruncatedSVD(50))` : `from sentence_transformers import SentenceTransformer\nembedding_model = SentenceTransformer(${q(String(p.model).replace('Xenova/', p.model === 'Xenova/bge-small-en-v1.5' ? 'BAAI/' : 'sentence-transformers/'))})`;
    return { libs: [], body: `from bertopic import BERTopic  # pip install bertopic\nfrom umap import UMAP\nfrom sklearn.feature_extraction.text import CountVectorizer\n\n${split}\n\n${emb}\numap_model = UMAP(n_neighbors=${p.neighbors}, n_components=${p.components},\n                  min_dist=${p.minDist}, metric="cosine", random_state=${p.seed})\n${clusterer}\n\ntopic_model = BERTopic(embedding_model=embedding_model,\n                       umap_model=umap_model,\n                       hdbscan_model=cluster_model,\n                       vectorizer_model=CountVectorizer(stop_words="english"),\n                       top_n_words=${p.top})\ntopics, probs = topic_model.fit_transform(texts)\nprint(topic_model.get_topic_info())\ntopic_model.visualize_documents(texts).show()` };
  },
};
