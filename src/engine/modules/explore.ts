import type { Module, State, Block, Token } from '../types';
import { countBy, topEntries, splitSentences, WORD_RE, syllables, q, groupBy } from '../text';

const fmtN = (n: number) => n.toLocaleString('en-US');
const titleOf = (s: State) => (id: string) => s.docs.find((d) => d.id === id)?.title || id;
const tokCol = (s: State) => (s.unit === 'ngrams' ? (s.n === 2 ? 'bigram' : `${s.n}-gram`) : s.unit === 'sentences' ? 'sentence' : s.unit === 'characters' ? 'shingle' : 'word');

/* ------------------------------------------------------------------ */
export const count: Module = {
  id: 'count',
  title: 'Word frequency',
  category: 'explore',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Count how often each token appears, overall or per document.',
  explain: 'The most basic text-mining question: which terms appear most often? In R this is count(word, sort = TRUE).',
  params: [
    { key: 'top', label: 'Show top', type: 'number', min: 3, max: 50, default: 15 },
    { key: 'by', label: 'Count', type: 'select', default: 'all', options: [{ value: 'all', label: 'Across all documents' }, { value: 'doc', label: 'Separately for each document' }] },
  ],
  run(state, p) {
    const tokens = state.tokens || [];
    const top = Number(p.top) || 15;
    const t = titleOf(state);
    const blocks: Block[] = [];
    if (p.by === 'doc') {
      const byDoc = groupBy(tokens, (x) => x.doc);
      blocks.push({ kind: 'facets', title: `Top ${top} per document`, valueLabel: 'count', facets: [...byDoc].slice(0, 12).map(([doc, toks]) => ({ title: t(doc), rows: topEntries(countBy(toks, (x) => x.token), top).map(([label, value]) => ({ label, value })) })) });
      const rows: (string | number)[][] = [];
      for (const [doc, toks] of byDoc) for (const [w, n] of topEntries(countBy(toks, (x) => x.token))) rows.push([t(doc), w, n]);
      blocks.push({ kind: 'table', title: 'All counts', columns: ['doc', tokCol(state), 'n'], rows, numeric: [false, false, true], csvName: 'counts-by-doc' });
    } else {
      const all = topEntries(countBy(tokens, (x) => x.token));
      const total = tokens.length || 1;
      blocks.push({ kind: 'bars', title: `Top ${top} terms`, valueLabel: 'count (n)', rows: all.slice(0, top).map(([label, value]) => ({ label, value, tip: `“${label}”: ${fmtN(value)} times, ${((value / total) * 100).toFixed(2)}% of tokens` })) });
      blocks.push({ kind: 'table', title: 'All counts', columns: [tokCol(state), 'n', 'share'], rows: all.map(([w, n]) => [w, n, `${((n / total) * 100).toFixed(2)}%`]), numeric: [false, true, true], csvName: 'counts' });
    }
    return { state, blocks };
  },
  r({ p }) {
    if (p.by === 'doc') return { libs: ['dplyr', 'ggplot2', 'tidytext'], body: `tokens |>\n  count(doc, word, sort = TRUE) |>\n  group_by(doc) |>\n  slice_max(n, n = ${p.top}, with_ties = FALSE) |>\n  ungroup() |>\n  ggplot(aes(n, reorder_within(word, n, doc))) +\n  geom_col() +\n  scale_y_reordered() +\n  facet_wrap(~doc, scales = "free_y") +\n  labs(y = NULL)` };
    return { libs: ['dplyr', 'ggplot2'], body: `word_counts <- tokens |>\n  count(word, sort = TRUE)\n\nword_counts |>\n  slice_max(n, n = ${p.top}, with_ties = FALSE) |>\n  ggplot(aes(n, reorder(word, n))) +\n  geom_col() +\n  labs(y = NULL)` };
  },
  py({ p }) {
    if (p.by === 'doc') return { libs: ['pandas'], body: `counts = tokens.groupby(["doc", "word"]).size().rename("n").reset_index()\ntop = (counts.sort_values("n", ascending=False)\n          .groupby("doc").head(${p.top}))\nprint(top)` };
    return { libs: ['pandas', 'matplotlib'], body: `word_counts = tokens["word"].value_counts()\n\nword_counts.head(${p.top}).sort_values().plot.barh()\nplt.xlabel("count")\nplt.show()` };
  },
};

/* ------------------------------------------------------------------ */
export function tfidfRows(tokens: Token[]) {
  const perDoc = groupBy(tokens, (t) => t.doc);
  const df = new Map<string, number>();
  const counts = new Map<string, Map<string, number>>();
  for (const [doc, toks] of perDoc) {
    const c = countBy(toks, (t) => t.token);
    counts.set(doc, c);
    for (const w of c.keys()) df.set(w, (df.get(w) || 0) + 1);
  }
  const N = perDoc.size;
  const rows: { doc: string; term: string; n: number; tf: number; idf: number; tf_idf: number }[] = [];
  for (const [doc, c] of counts) {
    let total = 0;
    for (const n of c.values()) total += n;
    for (const [term, n] of c) {
      const tf = n / total, idf = Math.log(N / df.get(term)!);
      rows.push({ doc, term, n, tf, idf, tf_idf: tf * idf });
    }
  }
  return rows.sort((a, b) => b.tf_idf - a.tf_idf || b.n - a.n || a.term.localeCompare(b.term));
}

export const tfidf: Module = {
  id: 'tfidf',
  title: 'tf-idf: distinctive words',
  category: 'explore',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Find the words that make each document different from the others.',
  explain: 'tf = how often a term appears in a document ÷ the document\'s tokens. idf = ln(number of documents ÷ documents containing the term). tf × idf is high for words that are common in one document but rare elsewhere. A word in every document gets idf = 0. Needs at least two documents.',
  params: [{ key: 'top', label: 'Top terms per document', type: 'number', min: 3, max: 25, default: 8 }],
  run(state, p) {
    const tokens = state.tokens || [];
    const t = titleOf(state);
    const docs = new Set(tokens.map((x) => x.doc));
    if (docs.size < 2) return { state, blocks: [{ kind: 'note', tone: 'warn', text: 'tf-idf compares documents, so you need at least two documents with text.' }] };
    const rows = tfidfRows(tokens);
    const top = Number(p.top) || 8;
    const facets = [...docs].slice(0, 12).map((doc) => ({ title: t(doc), rows: rows.filter((r) => r.doc === doc && r.tf_idf > 0).slice(0, top).map((r) => ({ label: r.term, value: r.tf_idf, tip: `“${r.term}”: n = ${r.n}, tf = ${r.tf.toPrecision(3)}, idf = ${r.idf.toFixed(2)}, tf-idf = ${r.tf_idf.toPrecision(3)}` })) }));
    return { state, blocks: [
      { kind: 'facets', title: 'Highest tf-idf terms per document', valueLabel: 'tf-idf', facets },
      { kind: 'table', title: 'tf-idf table', columns: ['doc', tokCol(state), 'n', 'tf', 'idf', 'tf_idf'], rows: rows.map((r) => [t(r.doc), r.term, r.n, r.tf, r.idf, r.tf_idf]), numeric: [false, false, true, true, true, true], csvName: 'tf-idf' },
    ] };
  },
  r({ p }) {
    return { libs: ['dplyr', 'tidytext', 'ggplot2'], body: `doc_tf_idf <- tokens |>\n  count(doc, word) |>\n  bind_tf_idf(word, doc, n) |>\n  arrange(desc(tf_idf))\n\ndoc_tf_idf |>\n  group_by(doc) |>\n  slice_max(tf_idf, n = ${p.top}, with_ties = FALSE) |>\n  ungroup() |>\n  ggplot(aes(tf_idf, reorder_within(word, tf_idf, doc), fill = doc)) +\n  geom_col(show.legend = FALSE) +\n  scale_y_reordered() +\n  facet_wrap(~doc, scales = "free") +\n  labs(x = "tf-idf", y = NULL)` };
  },
  py({ p }) {
    return { libs: ['pandas', 'numpy'], body: `# the same formula as tidytext::bind_tf_idf\ncounts = tokens.groupby(["doc", "word"]).size().rename("n").reset_index()\ncounts["tf"] = counts["n"] / counts.groupby("doc")["n"].transform("sum")\nn_docs = counts["doc"].nunique()\ncounts["idf"] = np.log(n_docs / counts.groupby("word")["doc"].transform("nunique"))\ncounts["tf_idf"] = counts["tf"] * counts["idf"]\n\ntop = (counts.sort_values("tf_idf", ascending=False)\n          .groupby("doc").head(${p.top}))\nprint(top)\n# (sklearn's TfidfVectorizer uses a smoothed idf, so its numbers differ slightly)` };
  },
};

/* ------------------------------------------------------------------ */
export const cloud: Module = {
  id: 'cloud',
  title: 'Word cloud',
  category: 'explore',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Show the most frequent terms sized by count.',
  explain: 'Word clouds are good for a first impression, but hard to read precisely: a bar chart of the same counts is more accurate. Hover a word to see its count.',
  params: [
    { key: 'max', label: 'Maximum words', type: 'number', min: 10, max: 200, default: 80 },
    { key: 'weight', label: 'Size by', type: 'select', default: 'count', options: [{ value: 'count', label: 'Count' }, { value: 'tfidf', label: 'Highest tf-idf in any document' }] },
  ],
  run(state, p) {
    const tokens = state.tokens || [];
    let words: { text: string; value: number }[];
    if (p.weight === 'tfidf' && new Set(tokens.map((t) => t.doc)).size > 1) {
      const best = new Map<string, number>();
      for (const r of tfidfRows(tokens)) if (r.tf_idf > (best.get(r.term) || 0)) best.set(r.term, r.tf_idf);
      words = topEntries(best, Number(p.max)).map(([text, value]) => ({ text, value }));
    } else {
      words = topEntries(countBy(tokens, (t) => t.token), Number(p.max)).map(([text, value]) => ({ text, value }));
    }
    return { state, blocks: [{ kind: 'cloud', title: 'Word cloud', words }] };
  },
  r({ p }) {
    return { libs: ['dplyr', 'wordcloud'], body: `tokens |>\n  count(word) |>\n  with(wordcloud(word, n, max.words = ${p.max}))` };
  },
  py({ p }) {
    return { libs: ['wordcloud', 'matplotlib'], body: `from wordcloud import WordCloud\n\nfreqs = tokens["word"].value_counts().to_dict()\nwc = WordCloud(max_words=${p.max}, background_color="white").generate_from_frequencies(freqs)\nplt.imshow(wc, interpolation="bilinear")\nplt.axis("off")\nplt.show()` };
  },
};

/* ------------------------------------------------------------------ */
export const network: Module = {
  id: 'network',
  title: 'Word network',
  category: 'explore',
  kind: 'analysis',
  needs: 'words',
  summary: 'Link words that appear next to each other (bigrams) or in the same sentence.',
  explain: 'A network shows how words connect. With “next to each other”, each link is a bigram (word1 → word2). With “same sentence”, words are linked when they occur in the same sentence, like widyr::pairwise_count. Thicker links happen more often. Drag the nodes to rearrange.',
  params: [
    { key: 'mode', label: 'Link words that are', type: 'select', default: 'adjacent', options: [{ value: 'adjacent', label: 'Next to each other (bigrams)' }, { value: 'sentence', label: 'In the same sentence' }] },
    { key: 'minLink', label: 'Show links seen at least … times', type: 'number', min: 1, max: 50, default: 2 },
    { key: 'maxLinks', label: 'Maximum links', type: 'number', min: 10, max: 150, default: 60 },
  ],
  run(state, p) {
    const tokens = state.tokens || [];
    const pairs = new Map<string, number>();
    if (p.mode === 'sentence') {
      for (const toks of groupBy(tokens, (t) => `${t.doc}\u0000${t.sent}`).values()) {
        const ws = [...new Set(toks.map((t) => t.token))].sort();
        for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const k = `${ws[i]}\u0000${ws[j]}`; pairs.set(k, (pairs.get(k) || 0) + 1); }
      }
    } else {
      for (const toks of groupBy(tokens, (t) => t.doc).values()) {
        for (let i = 0; i + 1 < toks.length; i++) {
          // only words that were next to each other in the original text
          if (toks[i + 1].pos !== toks[i].pos + 1) continue;
          const k = `${toks[i].token}\u0000${toks[i + 1].token}`;
          pairs.set(k, (pairs.get(k) || 0) + 1);
        }
      }
    }
    let minLink = Number(p.minLink) || 1;
    let lowered = false;
    if (minLink > 1 && !topEntries(pairs).some(([, n]) => n >= minLink)) { minLink = 1; lowered = true; }
    const links = topEntries(pairs).filter(([, n]) => n >= minLink).slice(0, Number(p.maxLinks) || 60).map(([k, n]) => { const [a, b] = k.split('\u0000'); return { source: a, target: b, weight: n }; });
    const deg = new Map<string, number>();
    for (const l of links) { deg.set(l.source, (deg.get(l.source) || 0) + l.weight); deg.set(l.target, (deg.get(l.target) || 0) + l.weight); }
    const blocks: Block[] = links.length
      ? [{ kind: 'network', title: p.mode === 'sentence' ? 'Words in the same sentence' : 'Bigram network', nodes: [...deg].map(([id, weight]) => ({ id, weight })), links }]
      : [{ kind: 'note', tone: 'warn', text: `No pair of words appears ${minLink} or more times. Lower the minimum, or add more text.` }];
    if (lowered && links.length) blocks.unshift({ kind: 'note', tone: 'warn', text: `No pair appears ${p.minLink} or more times in this text, so pairs seen once are shown. With more text, raise the minimum to see only strong links.` });
    blocks.push({ kind: 'table', title: 'Word pairs', columns: ['item1', 'item2', 'n'], rows: topEntries(pairs).map(([k, n]) => [...k.split('\u0000'), n]), numeric: [false, false, true], csvName: 'word-pairs' });
    return { state, blocks };
  },
  r({ p }) {
    if (p.mode === 'sentence') return { libs: ['dplyr', 'widyr', 'igraph', 'ggraph'], body: `# needs a sentence id: tokenize sentences first, then words\npairs <- docs |>\n  unnest_tokens(sentence, text, token = "sentences") |>\n  mutate(sentence_id = row_number()) |>\n  unnest_tokens(word, sentence) |>\n  semi_join(tokens, by = "word") |>\n  pairwise_count(word, sentence_id, sort = TRUE)\n\npairs |>\n  filter(n >= ${p.minLink}) |>\n  slice_head(n = ${p.maxLinks}) |>\n  graph_from_data_frame() |>\n  ggraph(layout = "fr") +\n  geom_edge_link(aes(edge_width = n), alpha = 0.4) +\n  geom_node_point() +\n  geom_node_text(aes(label = name), repel = TRUE)` };
    return { libs: ['dplyr', 'tidyr', 'igraph', 'ggraph'], body: `bigrams <- docs |>\n  unnest_tokens(bigram, text, token = "ngrams", n = 2) |>\n  separate(bigram, c("word1", "word2"), sep = " ") |>\n  filter(word1 %in% tokens$word, word2 %in% tokens$word) |>\n  count(word1, word2, sort = TRUE)\n\nbigrams |>\n  filter(n >= ${p.minLink}) |>\n  slice_head(n = ${p.maxLinks}) |>\n  graph_from_data_frame() |>\n  ggraph(layout = "fr") +\n  geom_edge_link(aes(edge_width = n), alpha = 0.4,\n                 arrow = grid::arrow(length = unit(2, "mm"))) +\n  geom_node_point() +\n  geom_node_text(aes(label = name), repel = TRUE)` };
  },
  py({ p }) {
    if (p.mode === 'sentence') return { libs: ['networkx', 'itertools', 'collections', 'nltk'], body: `from nltk.tokenize import sent_tokenize\nkeep = set(tokens["word"])\npairs = Counter()\nfor text in docs["text"]:\n    for sentence in sent_tokenize(text.lower()):\n        words = sorted(set(w for w in re.findall(r"\\w+(?:'\\w+)*", sentence) if w in keep))\n        pairs.update(itertools.combinations(words, 2))\n\nG = nx.Graph()\nfor (a, b), n in pairs.most_common(${p.maxLinks}):\n    if n >= ${p.minLink}:\n        G.add_edge(a, b, weight=n)\nnx.draw_networkx(G, width=[G[u][v]["weight"] for u, v in G.edges])\nplt.show()` };
    return { libs: ['networkx', 'collections'], body: `pairs = Counter()\nfor doc, words in tokens.groupby("doc")["word"]:\n    words = list(words)\n    pairs.update(zip(words, words[1:]))\n\nG = nx.DiGraph()\nfor (a, b), n in pairs.most_common(${p.maxLinks}):\n    if n >= ${p.minLink}:\n        G.add_edge(a, b, weight=n)\nnx.draw_networkx(G, width=[G[u][v]["weight"] for u, v in G.edges])\nplt.show()` };
  },
};

/* ------------------------------------------------------------------ */
export const kwic: Module = {
  id: 'kwic',
  title: 'Keyword in context',
  category: 'explore',
  kind: 'analysis',
  needs: 'docs',
  summary: 'See every place a word or phrase is used, with the words around it.',
  explain: 'A concordance (KWIC) lets you read how a word is actually used, which counts alone cannot show. It searches the text as it is at this point in the pipeline.',
  params: [
    { key: 'query', label: 'Word or phrase', type: 'text', default: '', placeholder: 'e.g. doctor' },
    { key: 'window', label: 'Words on each side', type: 'number', min: 1, max: 20, default: 6 },
  ],
  run(state, p) {
    const query = String(p.query || '').toLowerCase().match(WORD_RE);
    if (!query) return { state, blocks: [{ kind: 'note', text: 'Type a word or phrase in the step settings.' }] };
    const w = Number(p.window) || 6;
    const rows: { doc: string; left: string; match: string; right: string }[] = [];
    for (const d of state.docs) {
      const ws = [...d.text.matchAll(WORD_RE)].map((m) => m[0]);
      const low = ws.map((x) => x.toLowerCase());
      for (let i = 0; i + query.length <= low.length; i++) {
        if (query.every((qw, j) => low[i + j] === qw)) rows.push({ doc: d.title, left: ws.slice(Math.max(0, i - w), i).join(' '), match: ws.slice(i, i + query.length).join(' '), right: ws.slice(i + query.length, i + query.length + w).join(' ') });
      }
    }
    return { state, blocks: rows.length ? [{ kind: 'note', text: `${rows.length} match${rows.length === 1 ? '' : 'es'}.` }, { kind: 'kwic', rows }] : [{ kind: 'note', tone: 'warn', text: `“${p.query}” was not found.` }] };
  },
  r({ p }) {
    return { libs: ['quanteda'], body: `corp <- corpus(docs, text_field = "text", docid_field = "doc")\nkwic(tokens(corp), pattern = phrase(${q(String(p.query || 'your word'))}), window = ${p.window})` };
  },
  py({ p }) {
    return { libs: ['re'], body: `def kwic(text, query, window=${p.window}):\n    words = re.findall(r"\\w+(?:'\\w+)*", text)\n    target = query.lower().split()\n    for i in range(len(words) - len(target) + 1):\n        if [w.lower() for w in words[i:i + len(target)]] == target:\n            left = " ".join(words[max(0, i - window):i])\n            right = " ".join(words[i + len(target):i + len(target) + window])\n            print(f"{left:>50} [{' '.join(words[i:i + len(target)])}] {right}")\n\nfor text in docs["text"]:\n    kwic(text, ${q(String(p.query || 'your word'))})` };
  },
};

/* ------------------------------------------------------------------ */
export const zipf: Module = {
  id: 'zipf',
  title: "Zipf's law",
  category: 'explore',
  kind: 'analysis',
  needs: 'tokens',
  summary: 'Plot term rank against frequency on log scales.',
  explain: "Zipf's law: a word's frequency is roughly inversely proportional to its rank, so on log–log axes the points fall on a straight line with slope near −1. It is clearest on long texts (thousands of words) before stop words are removed.",
  params: [],
  run(state) {
    const t = titleOf(state);
    const series = [...groupBy(state.tokens || [], (x) => x.doc)].slice(0, 8).map(([doc, toks]) => {
      const total = toks.length;
      return { name: t(doc), points: topEntries(countBy(toks, (x) => x.token)).map(([w, n], i) => ({ x: i + 1, y: n / total, label: w })) };
    });
    return { state, blocks: [{ kind: 'loglog', title: "Zipf's law", series, xLabel: 'rank', yLabel: 'term frequency' }] };
  },
  r() {
    return { libs: ['dplyr', 'ggplot2'], body: `tokens |>\n  count(doc, word, sort = TRUE) |>\n  group_by(doc) |>\n  mutate(rank = row_number(), term_frequency = n / sum(n)) |>\n  ggplot(aes(rank, term_frequency, color = doc)) +\n  geom_line() +\n  scale_x_log10() +\n  scale_y_log10()` };
  },
  py() {
    return { libs: ['pandas', 'matplotlib'], body: `for doc, words in tokens.groupby("doc")["word"]:\n    freq = words.value_counts(normalize=True).reset_index(drop=True)\n    plt.loglog(freq.index + 1, freq.values, label=doc)\nplt.xlabel("rank")\nplt.ylabel("term frequency")\nplt.legend()\nplt.show()` };
  },
};

/* ------------------------------------------------------------------ */
export const textStats: Module = {
  id: 'stats',
  title: 'Readability & diversity',
  category: 'explore',
  kind: 'analysis',
  needs: 'docs',
  summary: 'Sentence length, Flesch reading ease, grade level, and vocabulary diversity per document.',
  explain: 'Readability formulas estimate how hard a text is from sentence length and syllables per word. Flesch Reading Ease: higher is easier (60–70 ≈ plain English). Flesch–Kincaid grade ≈ US school grade. Type–token ratio (unique words ÷ words) measures vocabulary diversity but drops as texts get longer, so compare texts of similar length. Use the raw text (put this before cleaning) for accurate sentence counts.',
  params: [],
  run(state) {
    const rows = state.docs.map((d) => {
      const sents = splitSentences(d.text);
      const words = [...d.text.matchAll(WORD_RE)].map((m) => m[0]);
      const nW = words.length || 1, nS = sents.length || 1;
      const syl = words.reduce((a, w) => a + syllables(w), 0);
      const poly = words.filter((w) => syllables(w) >= 3).length;
      const fre = 206.835 - 1.015 * (nW / nS) - 84.6 * (syl / nW);
      const fk = 0.39 * (nW / nS) + 11.8 * (syl / nW) - 15.59;
      const fog = 0.4 * (nW / nS + 100 * (poly / nW));
      const ttr = new Set(words.map((w) => w.toLowerCase())).size / nW;
      return { doc: d.title, sentences: sents.length, words: words.length, wps: nW / nS, fre, fk, fog, ttr };
    });
    return { state, blocks: [
      { kind: 'bars', title: 'Flesch Reading Ease (higher = easier)', valueLabel: 'reading ease', rows: rows.map((r) => ({ label: r.doc, value: Math.max(0, +r.fre.toFixed(1)), tip: `${r.doc}: reading ease ${r.fre.toFixed(1)}, grade ${r.fk.toFixed(1)}` })) },
      { kind: 'table', title: 'Text statistics', columns: ['doc', 'sentences', 'words', 'words/sentence', 'Flesch ease', 'FK grade', 'Gunning fog', 'type-token ratio'], rows: rows.map((r) => [r.doc, r.sentences, r.words, +r.wps.toFixed(1), +r.fre.toFixed(1), +r.fk.toFixed(1), +r.fog.toFixed(1), +r.ttr.toFixed(3)]), numeric: [false, true, true, true, true, true, true, true], csvName: 'readability' },
    ] };
  },
  r() {
    return { libs: ['quanteda', 'quanteda.textstats'], body: `corp <- corpus(docs, text_field = "text", docid_field = "doc")\ntextstat_readability(corp, measure = c("Flesch", "Flesch.Kincaid", "FOG"))\ntextstat_lexdiv(tokens(corp, remove_punct = TRUE), measure = "TTR")` };
  },
  py() {
    return { libs: ['textstat'], body: `docs["flesch"] = docs["text"].apply(textstat.flesch_reading_ease)\ndocs["fk_grade"] = docs["text"].apply(textstat.flesch_kincaid_grade)\ndocs["fog"] = docs["text"].apply(textstat.gunning_fog)\ndocs["ttr"] = docs["text"].apply(lambda t: len(set(re.findall(r"\\w+", t.lower()))) / max(1, len(re.findall(r"\\w+", t))))\nprint(docs.drop(columns="text"))` };
  },
};
