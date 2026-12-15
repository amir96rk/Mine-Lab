import type { Module, Block } from '../types';
import { groupBy, splitSentences } from '../text';
import { loadData, userLexicons } from '../data';

const LEXICONS = [
  { value: 'bing', label: 'Bing (Hu & Liu): positive / negative, 6,786 words' },
  { value: 'afinn', label: 'AFINN: scores from −5 to +5, 3,382 words' },
  { value: 'vader', label: 'VADER: rule-based, handles “not good” and “VERY good!!”' },
  { value: 'upload', label: 'My uploaded lexicon (NRC, Loughran, your own…)' },
];

export const sentiment: Module = {
  id: 'sentiment',
  title: 'Sentiment analysis',
  category: 'sentiment',
  kind: 'analysis',
  needs: 'docs',
  summary: 'Score positive and negative language with Bing, AFINN, VADER or your own lexicon.',
  explain: 'Lexicon-based sentiment looks each word up in a dictionary and adds up the scores (inner_join in tidytext). It ignores context, so “not happy” counts as positive, except with VADER, which applies rules for negation, intensifiers (“very”), capitals and “!”. Results depend heavily on the lexicon: compare them!',
  params: [
    { key: 'lexicon', label: 'Lexicon', type: 'select', default: 'bing', options: LEXICONS },
    { key: 'chunk', label: 'Section size for the trajectory (tokens)', type: 'number', min: 5, max: 1000, default: 40, when: (p) => p.lexicon !== 'vader' },
  ],
  async run(state, p) {
    const t = (id: string) => state.docs.find((d) => d.id === id)?.title || id;
    const blocks: Block[] = [];
    if (p.lexicon === 'vader') {
      const { default: vader } = await import('vader-sentiment');
      const rows: { doc: string; i: number; compound: number; sentence: string }[] = [];
      for (const d of state.docs) splitSentences(d.text).forEach((s, i) => rows.push({ doc: d.id, i, sentence: s, compound: vader.SentimentIntensityAnalyzer.polarity_scores(s).compound }));
      const byDoc = groupBy(rows, (r) => r.doc);
      blocks.push({ kind: 'diverging', title: 'Average VADER compound score per document', valueLabel: 'mean compound score (−1 to +1)', rows: [...byDoc].map(([doc, rs]) => { const m = rs.reduce((a, r) => a + r.compound, 0) / rs.length; return { label: t(doc), pos: m > 0 ? +m.toFixed(3) : 0, neg: m < 0 ? +(-m).toFixed(3) : 0, tip: `${t(doc)}: mean ${m.toFixed(3)} over ${rs.length} sentences` }; }) });
      const first = [...byDoc][0];
      if (first) blocks.push({ kind: 'columns', title: 'Sentence by sentence', xLabel: 'sentences in reading order', series: [...byDoc].slice(0, 6).map(([doc, rs]) => ({ name: t(doc), values: rs.map((r) => ({ label: r.sentence.slice(0, 80), value: r.compound })) })) });
      blocks.push({ kind: 'table', title: 'VADER scores per sentence', columns: ['doc', 'sentence', 'compound'], rows: rows.map((r) => [t(r.doc), r.sentence, +r.compound.toFixed(3)]), numeric: [false, false, true], csvName: 'vader' });
      return { state, blocks };
    }

    let lex: Map<string, number>;
    if (p.lexicon === 'upload') {
      const u = [...userLexicons.values()].at(-1);
      if (!u) return { state, blocks: [{ kind: 'note', tone: 'warn', text: 'Upload a lexicon CSV first (button above the pipeline).' }] };
      lex = u;
    } else {
      lex = new Map(Object.entries(await loadData<Record<string, number>>(p.lexicon as string)));
    }
    // Work on tokens if the pipeline has word tokens, otherwise tokenize simply.
    const tokens = state.tokens && state.unit === 'words' ? state.tokens : state.docs.flatMap((d) => [...d.text.toLowerCase().matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu)].map((m, i) => ({ doc: d.id, pos: i + 1, sent: 0, token: m[0] })));
    const matched = tokens.filter((x) => lex.has(x.token.toLowerCase()));
    const perDoc = [...groupBy(tokens, (x) => x.doc)].map(([doc, toks]) => {
      let pos = 0, neg = 0;
      for (const x of toks) { const s = lex.get(x.token.toLowerCase()); if (s === undefined) continue; if (s > 0) pos += s; else neg -= s; }
      return { doc, pos, neg, n: toks.length };
    });
    const scale = p.lexicon === 'afinn' || [...lex.values()].some((v) => Math.abs(v) !== 1) ? 'sum of scores' : 'number of words';
    if (state.flags.stemmed) blocks.push({ kind: 'note', tone: 'warn', text: 'An earlier step stemmed or lemmatized the words. Lexicons list full words, so stems like “happi” will not match. Put sentiment before stemming for better coverage.' });
    blocks.push({ kind: 'stats', items: [
      { label: 'tokens', value: tokens.length.toLocaleString('en-US') },
      { label: 'found in lexicon', value: `${matched.length.toLocaleString('en-US')} (${((matched.length / (tokens.length || 1)) * 100).toFixed(1)}%)` },
    ] });
    blocks.push({ kind: 'diverging', title: 'Positive and negative per document', valueLabel: scale, rows: perDoc.map((d) => ({ label: t(d.doc), pos: d.pos, neg: d.neg, tip: `${t(d.doc)}: +${d.pos} / −${d.neg}, net ${d.pos - d.neg}` })) });
    const contrib = new Map<string, number>();
    for (const x of matched) contrib.set(x.token.toLowerCase(), (contrib.get(x.token.toLowerCase()) || 0) + lex.get(x.token.toLowerCase())!);
    const top = [...contrib].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0])).slice(0, 20);
    blocks.push({ kind: 'diverging', title: 'Words that contribute most', valueLabel: 'count × score', rows: top.map(([w, v]) => ({ label: w, pos: v > 0 ? v : 0, neg: v < 0 ? -v : 0 })) });
    const size = Number(p.chunk) || 40;
    blocks.push({ kind: 'columns', title: `Net sentiment in sections of ${size} tokens`, xLabel: `sections of ${size} tokens, in reading order`, series: [...groupBy(tokens, (x) => x.doc)].slice(0, 6).map(([doc, toks]) => {
      const nets = new Array(Math.ceil(toks.length / size)).fill(0);
      toks.forEach((x, i) => { const s = lex.get(x.token.toLowerCase()); if (s) nets[Math.floor(i / size)] += s; });
      return { name: t(doc), values: nets.map((v, i) => ({ label: `tokens ${i * size + 1}–${(i + 1) * size}`, value: v })) };
    }) });
    blocks.push({ kind: 'table', title: 'Sentiment per document', columns: ['doc', 'positive', 'negative', 'net', 'tokens'], rows: perDoc.map((d) => [t(d.doc), d.pos, d.neg, d.pos - d.neg, d.n]), numeric: [false, true, true, true, true], csvName: 'sentiment' });
    return { state, blocks };
  },
  r({ p, before }) {
    const tok = before.tokens && before.unit === 'words' ? 'tokens' : 'docs |>\n  unnest_tokens(word, text)';
    if (p.lexicon === 'vader') return { libs: ['vader', 'tidytext', 'dplyr'], body: `sentences <- docs |>\n  unnest_tokens(sentence, text, token = "sentences", to_lower = FALSE)\nsentences$compound <- vader_df(sentences$sentence)$compound\n\nsentences |>\n  group_by(doc) |>\n  summarise(mean_compound = mean(compound))` };
    const lex = p.lexicon === 'afinn' ? 'get_sentiments("afinn")   # needs the textdata package' : p.lexicon === 'upload' ? 'read_csv("my_lexicon.csv")   # columns: word, sentiment (or value)' : 'get_sentiments("bing")';
    const score = p.lexicon === 'afinn' ? 'value' : 'if_else(sentiment == "positive", 1, -1)';
    return { libs: ['tidytext', 'dplyr', 'tidyr', 'ggplot2'], body: `lexicon <- ${lex}\n\nsentiment_words <- ${tok} |>\n  inner_join(lexicon, by = "word") |>\n  mutate(score = ${score})\n\n# per document\nsentiment_words |>\n  group_by(doc) |>\n  summarise(positive = sum(score[score > 0]),\n            negative = -sum(score[score < 0]),\n            net = sum(score))\n\n# which words contribute most\nsentiment_words |>\n  count(word, score, sort = TRUE) |>\n  mutate(contribution = n * score) |>\n  slice_max(abs(contribution), n = 20)\n\n# trajectory: net sentiment per section of ${p.chunk} tokens\n${tok} |>\n  group_by(doc) |>\n  mutate(index = (row_number() - 1) %/% ${p.chunk}) |>\n  inner_join(lexicon, by = "word") |>\n  mutate(score = ${score}) |>\n  count(doc, index, wt = score, name = "net") |>\n  ggplot(aes(index, net, fill = net > 0)) +\n  geom_col(show.legend = FALSE) +\n  facet_wrap(~doc, scales = "free_x")` };
  },
  py({ p, before }) {
    if (p.lexicon === 'vader') return { libs: ['pandas', 'nltk'], body: `from nltk.sentiment import SentimentIntensityAnalyzer  # nltk.download("vader_lexicon") once\nfrom nltk.tokenize import sent_tokenize\nsia = SentimentIntensityAnalyzer()\n\nsentences = docs.assign(sentence=docs["text"].apply(sent_tokenize)).explode("sentence")\nsentences["compound"] = sentences["sentence"].apply(lambda s: sia.polarity_scores(s)["compound"])\nprint(sentences.groupby("doc")["compound"].mean())` };
    const load = p.lexicon === 'afinn'
      ? `from afinn import Afinn\nlexicon = Afinn()._dict   # word -> score from -5 to 5`
      : p.lexicon === 'upload'
        ? `lex = pd.read_csv("my_lexicon.csv")   # columns: word, sentiment\nlexicon = dict(zip(lex["word"], lex["sentiment"].map({"positive": 1, "negative": -1})))`
        : `# Bing (Hu & Liu) opinion lexicon\nfrom nltk.corpus import opinion_lexicon  # nltk.download("opinion_lexicon") once\nlexicon = {w: 1 for w in opinion_lexicon.positive()} | {w: -1 for w in opinion_lexicon.negative()}`;
    const tok = before.tokens && before.unit === 'words' ? '' : `tokens = (docs.assign(word=docs["text"].str.lower().str.findall(r"\\w+(?:'\\w+)*"))\n          .explode("word")[["doc", "word"]].dropna())\n`;
    return { libs: ['pandas'], body: `${load}\n${tok}\nscored = tokens.assign(score=tokens["word"].map(lexicon)).dropna(subset=["score"])\nper_doc = scored.groupby("doc")["score"].agg(\n    positive=lambda s: s[s > 0].sum(),\n    negative=lambda s: -s[s < 0].sum(),\n    net="sum")\nprint(per_doc)\n\ncontrib = scored.groupby("word")["score"].sum().sort_values(key=abs, ascending=False)\nprint(contrib.head(20))\n\n# trajectory\ntokens["index"] = tokens.groupby("doc").cumcount() // ${p.chunk}\ntrajectory = (tokens.assign(score=tokens["word"].map(lexicon).fillna(0))\n                    .groupby(["doc", "index"])["score"].sum())` };
  },
};
