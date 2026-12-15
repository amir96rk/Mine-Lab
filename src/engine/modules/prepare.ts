import type { Module, State, Token, Params } from '../types';
import { wordTokens, splitSentences, NUMBER_RE, porterStem, q, countBy } from '../text';
import { loadData, type StopLists } from '../data';

const yes = (v: unknown) => v === true;
const words = (s: unknown) =>
  String(s || '')
    .toLowerCase()
    .split(/[\s,;]+/)
    .map((w) => w.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ */
export const cleanText: Module = {
  id: 'clean',
  title: 'Clean text',
  category: 'prepare',
  kind: 'transform',
  needs: 'docs',
  summary: 'Lowercase, strip links, HTML, numbers or punctuation from the raw text.',
  explain:
    'Cleaning happens on the raw text, before it is split into tokens. Each option is a regular-expression replacement; the code panel shows the exact patterns.',
  params: [
    { key: 'lower', label: 'Lowercase', type: 'checkbox', default: true },
    { key: 'urls', label: 'Remove links (URLs)', type: 'checkbox', default: true },
    { key: 'emails', label: 'Remove email addresses', type: 'checkbox', default: true },
    { key: 'html', label: 'Remove HTML tags', type: 'checkbox', default: true },
    { key: 'mentions', label: 'Remove @mentions and #hashtags', type: 'checkbox', default: false },
    { key: 'numbers', label: 'Remove numbers', type: 'checkbox', default: false },
    { key: 'punct', label: 'Remove punctuation', type: 'checkbox', default: false, help: 'Usually not needed: the word tokenizer ignores punctuation anyway. Removing it also breaks sentence splitting.' },
  ],
  run(state, p) {
    let changed = 0;
    const docs = state.docs.map((d) => {
      let t = d.text;
      if (yes(p.html)) t = t.replace(/<[^>]+>/g, ' ');
      if (yes(p.urls)) t = t.replace(/https?:\/\/\S+|www\.\S+/gi, ' ');
      if (yes(p.emails)) t = t.replace(/\S+@\S+\.\S+/g, ' ');
      if (yes(p.mentions)) t = t.replace(/[@#][\w_]+/g, ' ');
      if (yes(p.numbers)) t = t.replace(/\p{N}+/gu, ' ');
      if (yes(p.punct)) t = t.replace(/[^\p{L}\p{N}\s']/gu, ' ');
      if (yes(p.lower)) t = t.toLowerCase();
      t = t.replace(/[ \t]+/g, ' ').trim();
      if (t !== d.text) changed++;
      return { ...d, text: t };
    });
    return {
      state: { ...state, docs, flags: { ...state.flags, lowercased: yes(p.lower) || state.flags.lowercased } },
      blocks: [
        { kind: 'note', text: `Changed ${changed} of ${docs.length} documents.` },
        { kind: 'table', title: 'Cleaned text (first 300 characters)', columns: ['document', 'text'], rows: docs.map((d) => [d.title, d.text.slice(0, 300) + (d.text.length > 300 ? '…' : '')]), csvName: 'cleaned-text' },
      ],
    };
  },
  r({ p }) {
    const steps: string[] = [];
    if (yes(p.html)) steps.push('str_remove_all("<[^>]+>")');
    if (yes(p.urls)) steps.push('str_remove_all("https?://\\\\S+|www\\\\.\\\\S+")');
    if (yes(p.emails)) steps.push('str_remove_all("\\\\S+@\\\\S+\\\\.\\\\S+")');
    if (yes(p.mentions)) steps.push('str_remove_all("[@#]\\\\w+")');
    if (yes(p.numbers)) steps.push('str_remove_all("[0-9]+")');
    if (yes(p.punct)) steps.push(`str_remove_all("[^[:alnum:][:space:]']")`);
    if (yes(p.lower)) steps.push('str_to_lower()');
    steps.push('str_squish()');
    return { libs: ['stringr', 'dplyr'], body: `docs <- docs |>\n  mutate(text = text |>\n    ${steps.join(' |>\n    ')})` };
  },
  py({ p }) {
    const s: string[] = [];
    if (yes(p.html)) s.push(`.str.replace(r"<[^>]+>", " ", regex=True)`);
    if (yes(p.urls)) s.push(`.str.replace(r"https?://\\S+|www\\.\\S+", " ", regex=True)`);
    if (yes(p.emails)) s.push(`.str.replace(r"\\S+@\\S+\\.\\S+", " ", regex=True)`);
    if (yes(p.mentions)) s.push(`.str.replace(r"[@#]\\w+", " ", regex=True)`);
    if (yes(p.numbers)) s.push(`.str.replace(r"\\d+", " ", regex=True)`);
    if (yes(p.punct)) s.push(`.str.replace(r"[^\\w\\s']", " ", regex=True)`);
    if (yes(p.lower)) s.push('.str.lower()');
    s.push(`.str.replace(r"\\s+", " ", regex=True)`, '.str.strip()');
    return { libs: ['pandas'], body: `docs["text"] = (docs["text"]\n    ${s.join('\n    ')})` };
  },
};

/* ------------------------------------------------------------------ */
function ngramTokens(base: Token[], n: number): Token[] {
  const out: Token[] = [];
  const byDoc = new Map<string, Token[]>();
  for (const t of base) (byDoc.get(t.doc) || byDoc.set(t.doc, []).get(t.doc)!).push(t);
  for (const toks of byDoc.values()) {
    for (let i = 0; i + n <= toks.length; i++) {
      const parts = toks.slice(i, i + n);
      out.push({ doc: parts[0].doc, pos: i + 1, sent: parts[0].sent, token: parts.map((x) => x.token).join(' ') });
    }
  }
  return out;
}

export const tokenize: Module = {
  id: 'tokenize',
  title: 'Tokenize',
  category: 'prepare',
  kind: 'transform',
  needs: 'docs',
  summary: 'Split text into tokens: words, n-grams, sentences or character shingles.',
  explain:
    'Tokenizing turns each document into one row per token: the “tidy text” format. Almost every other step works on this table. With n-grams, each token is n words in a row (“public health” is a bigram).',
  params: [
    {
      key: 'unit', label: 'Token unit', type: 'select', default: 'words',
      options: [
        { value: 'words', label: 'Words' },
        { value: 'ngrams', label: 'N-grams (word sequences)' },
        { value: 'sentences', label: 'Sentences' },
        { value: 'characters', label: 'Character shingles' },
      ],
    },
    { key: 'n', label: 'n (words per n-gram)', type: 'number', min: 2, max: 5, default: 2, when: (p) => p.unit === 'ngrams' },
    { key: 'k', label: 'Characters per shingle', type: 'number', min: 2, max: 6, default: 3, when: (p) => p.unit === 'characters' },
    { key: 'lower', label: 'Lowercase', type: 'checkbox', default: true },
  ],
  run(state, p) {
    const lower = yes(p.lower);
    let tokens: Token[] = [];
    const unit = p.unit as State['unit'];
    for (const d of state.docs) {
      if (unit === 'sentences') {
        splitSentences(d.text).forEach((s, i) => tokens.push({ doc: d.id, pos: i + 1, sent: i + 1, token: lower ? s.toLowerCase() : s }));
      } else if (unit === 'characters') {
        const k = Number(p.k) || 3;
        const chars = [...(lower ? d.text.toLowerCase() : d.text).replace(/[^\p{L}\p{N}]/gu, '')];
        for (let i = 0; i + k <= chars.length; i++) tokens.push({ doc: d.id, pos: i + 1, sent: 1, token: chars.slice(i, i + k).join('') });
      } else {
        const w = wordTokens(d, lower);
        tokens.push(...(unit === 'ngrams' ? ngramTokens(w, Number(p.n) || 2) : w));
      }
    }
    const uniq = new Set(tokens.map((t) => t.token)).size;
    const next: State = { ...state, tokens, unit, n: unit === 'ngrams' ? Number(p.n) || 2 : unit === 'characters' ? Number(p.k) || 3 : 1 };
    return {
      state: next,
      blocks: [
        { kind: 'stats', items: [
          { label: 'documents', value: state.docs.length.toLocaleString('en-US') },
          { label: 'tokens (rows)', value: tokens.length.toLocaleString('en-US') },
          { label: 'unique tokens', value: uniq.toLocaleString('en-US') },
        ] },
        tidyTable(next),
      ],
    };
  },
  r({ p }) {
    const lower = yes(p.lower) ? '' : ', to_lower = FALSE';
    const call =
      p.unit === 'ngrams' ? `unnest_tokens(word, text, token = "ngrams", n = ${p.n}${lower}) |>\n  filter(!is.na(word))`
      : p.unit === 'sentences' ? `unnest_tokens(word, text, token = "sentences"${lower})`
      : p.unit === 'characters' ? `unnest_tokens(word, text, token = "character_shingles", n = ${p.k}${lower})`
      : `unnest_tokens(word, text${lower})`;
    return { libs: ['tidytext', 'dplyr'], body: `# one row per token ("tidy text"); the token column is called word\ntokens <- docs |>\n  ${call}` };
  },
  py({ p }) {
    const lower = yes(p.lower) ? '.str.lower()' : '';
    if (p.unit === 'sentences') {
      return { libs: ['pandas', 'nltk'], body: `from nltk.tokenize import sent_tokenize  # nltk.download("punkt_tab") once\ntokens = (docs.assign(word=docs["text"]${lower}.apply(sent_tokenize))\n          .explode("word")[["doc", "word"]].dropna())` };
    }
    if (p.unit === 'characters') {
      return { libs: ['pandas', 're'], body: `def shingles(text, k=${p.k}):\n    chars = re.sub(r"[\\W_]", "", text)\n    return [chars[i:i + k] for i in range(len(chars) - k + 1)]\n\ntokens = (docs.assign(word=docs["text"]${lower}.apply(shingles))\n          .explode("word")[["doc", "word"]].dropna())` };
    }
    const base = `tokens = (docs.assign(word=docs["text"]${lower}.str.findall(r"\\w+(?:'\\w+)*"))\n          .explode("word")[["doc", "word"]].dropna())`;
    if (p.unit === 'ngrams') {
      return { libs: ['pandas', 're'], body: `def ngrams(text, n=${p.n}):\n    words = re.findall(r"\\w+(?:'\\w+)*", text)\n    return [" ".join(words[i:i + n]) for i in range(len(words) - n + 1)]\n\ntokens = (docs.assign(word=docs["text"]${lower}.apply(ngrams))\n          .explode("word")[["doc", "word"]].dropna())` };
    }
    return { libs: ['pandas', 're'], body: `# one row per token ("tidy text")\n${base}` };
  },
};

export function tidyTable(state: State) {
  const title = (id: string) => state.docs.find((d) => d.id === id)?.title || id;
  const rows = (state.tokens || []).map((t) => [title(t.doc), t.pos, t.token] as (string | number)[]);
  return { kind: 'table' as const, title: 'Tidy table: one token per row', columns: ['doc', 'position', 'word'], rows, numeric: [false, true, false], csvName: 'tokens' };
}

/* ------------------------------------------------------------------ */
const STOP_OPTIONS = [
  { value: 'snowball', label: 'Snowball (174 words)' },
  { value: 'smart', label: 'SMART (570 words)' },
  { value: 'onix', label: 'Onix (423 words)' },
  { value: 'tidytext', label: 'tidytext stop_words: all three (728)' },
  { value: 'nltk', label: 'NLTK English (198)' },
  { value: 'spacy', label: 'spaCy English (305)' },
  { value: 'none', label: 'None: only my own words' },
];

async function stopSet(p: Params): Promise<Set<string>> {
  const lists = await loadData<StopLists>('stopwords');
  const base = p.lexicon === 'none' ? [] : lists[p.lexicon as keyof StopLists] || [];
  const keep = new Set(words(p.keep));
  return new Set([...base, ...words(p.custom)].filter((w) => !keep.has(w)));
}

export const stopwords: Module = {
  id: 'stopwords',
  title: 'Remove stop words',
  category: 'prepare',
  kind: 'transform',
  needs: 'tokens',
  summary: 'Drop very common words (the, and, of) using a stop-word lexicon of your choice.',
  explain:
    'Stop words are frequent words that carry little meaning on their own. Lists differ a lot: SMART removes far more than Snowball. Pick one, add your own, and keep words that matter for your question (for example “not” before sentiment analysis). For n-grams, a token is dropped if any of its words is a stop word.',
  params: [
    { key: 'lexicon', label: 'Stop-word lexicon', type: 'select', default: 'tidytext', options: STOP_OPTIONS },
    { key: 'custom', label: 'Add my own stop words', type: 'text', default: '', placeholder: 'e.g. app, doctor, said' },
    { key: 'keep', label: 'Keep these words', type: 'text', default: '', placeholder: 'e.g. not, no' },
  ],
  async run(state, p) {
    const stop = await stopSet(p);
    const tokens = state.tokens || [];
    let kept: Token[];
    if (state.unit === 'sentences' || state.unit === 'characters') {
      kept = tokens;
    } else {
      kept = tokens.filter((t) => !t.token.split(' ').some((w) => stop.has(w.toLowerCase())));
    }
    const removed = countBy(tokens.filter((t) => !kept.includes(t)), (t) => t.token);
    const blocks: import('../types').Block[] = [];
    if (state.unit === 'sentences' || state.unit === 'characters') {
      blocks.push({ kind: 'note', tone: 'warn', text: 'Stop words apply to words and n-grams. Your tokens are sentences or characters, so nothing was removed.' });
    }
    blocks.push(
      { kind: 'stats', items: [
        { label: 'tokens before', value: tokens.length.toLocaleString('en-US') },
        { label: 'removed', value: (tokens.length - kept.length).toLocaleString('en-US') },
        { label: 'tokens after', value: kept.length.toLocaleString('en-US') },
        { label: 'words in the list', value: stop.size.toLocaleString('en-US') },
      ] },
      { kind: 'bars', title: 'Most frequent words that were removed', valueLabel: 'times removed', rows: [...removed.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([label, value]) => ({ label, value })) },
    );
    return { state: { ...state, tokens: kept }, blocks };
  },
  r({ p, before }) {
    const lex = String(p.lexicon);
    const src: Record<string, string> = {
      snowball: 'stop_words |> filter(lexicon == "snowball")',
      smart: 'stop_words |> filter(lexicon == "SMART")',
      onix: 'stop_words |> filter(lexicon == "onix")',
      tidytext: 'stop_words |> distinct(word)',
      nltk: 'tibble(word = stopwords::stopwords("en", source = "nltk"))',
      spacy: '# spaCy\'s list is not in an R package; read it from a file\nread_csv("https://raw.githubusercontent.com/igorbrigadir/stopwords/master/en/spacy.txt", col_names = "word")',
      none: 'tibble(word = character())',
    };
    const custom = words(p.custom), keep = words(p.keep);
    let body = `my_stop_words <- ${src[lex]}`;
    if (custom.length) body += ` |>\n  bind_rows(tibble(word = c(${custom.map(q).join(', ')})))`;
    if (keep.length) body += ` |>\n  filter(!word %in% c(${keep.map(q).join(', ')}))`;
    if (before.unit === 'ngrams') {
      const ws = Array.from({ length: before.n }, (_, i) => `w${i + 1}`);
      body += `\n\ntokens <- tokens |>\n  separate(word, c(${ws.map(q).join(', ')}), sep = " ", remove = FALSE) |>\n  filter(${ws.map((w) => `!${w} %in% my_stop_words$word`).join(',\n         ')}) |>\n  select(-c(${ws.join(', ')}))`;
    } else {
      body += `\n\ntokens <- tokens |>\n  anti_join(my_stop_words, by = "word")`;
    }
    return { libs: ['tidytext', 'dplyr', ...(before.unit === 'ngrams' ? ['tidyr'] : []), ...(lex === 'spacy' ? ['readr'] : [])], body };
  },
  py({ p, before }) {
    const lex = String(p.lexicon);
    const src: Record<string, string> = {
      nltk: 'from nltk.corpus import stopwords  # nltk.download("stopwords") once\nstop = set(stopwords.words("english"))',
      spacy: 'from spacy.lang.en.stop_words import STOP_WORDS\nstop = set(STOP_WORDS)',
      none: 'stop = set()',
    };
    const url = (f: string) => `stop = set(pd.read_csv("https://raw.githubusercontent.com/igorbrigadir/stopwords/master/en/${f}.txt", header=None)[0])`;
    let body =
      src[lex] ||
      (lex === 'tidytext'
        ? `# tidytext's stop_words = SMART + Snowball + Onix\nstop = set()\nfor name in ["smart", "snowball", "onix"]:\n    ${url('" + name + "').replace('${f}', '').replace('"" + name + ""', '" + name + "')}`
        : `# the same list tidytext uses\n${url(lex === 'snowball' ? 'snowball' : lex)}`);
    if (lex === 'tidytext') {
      body = `# tidytext's stop_words = SMART + Snowball + Onix\nbase = "https://raw.githubusercontent.com/igorbrigadir/stopwords/master/en/"\nstop = set()\nfor name in ["smart", "snowball_original", "onix"]:\n    stop |= set(pd.read_csv(base + name + ".txt", header=None)[0])`;
    }
    if (lex === 'snowball') body = `# the Snowball list, as in tidytext\nstop = set(pd.read_csv("https://raw.githubusercontent.com/igorbrigadir/stopwords/master/en/snowball_original.txt", header=None)[0])`;
    const custom = words(p.custom), keep = words(p.keep);
    if (custom.length) body += `\nstop |= {${custom.map(q).join(', ')}}`;
    if (keep.length) body += `\nstop -= {${keep.map(q).join(', ')}}`;
    body +=
      before.unit === 'ngrams'
        ? `\n\n# drop an n-gram if any of its words is a stop word\ntokens = tokens[~tokens["word"].str.split().apply(lambda ws: any(w in stop for w in ws))]`
        : `\n\ntokens = tokens[~tokens["word"].isin(stop)]`;
    return { libs: ['pandas'], body };
  },
};

/* ------------------------------------------------------------------ */
export const stem: Module = {
  id: 'stem',
  title: 'Stem or lemmatize',
  category: 'prepare',
  kind: 'transform',
  needs: 'words',
  summary: 'Reduce words to a common root: stemming (studies → studi) or lemmatizing (studies → study).',
  explain:
    'Stemming chops word endings with fixed rules (Porter algorithm), which is fast but makes non-words like “studi”. Lemmatizing looks words up in a dictionary to find the real base form (“better” → “good”, “ran” → “run”).',
  params: [
    { key: 'method', label: 'Method', type: 'select', default: 'porter', options: [
      { value: 'porter', label: 'Stemming: Porter' },
      { value: 'lemma', label: 'Lemmatizing: dictionary (WordNet)' },
    ] },
  ],
  async run(state, p) {
    const tokens = state.tokens || [];
    const fn = p.method === 'lemma' ? await lemmaFn() : porterStem;
    const changes = new Map<string, Set<string>>();
    const out = tokens.map((t) => {
      const w = t.token.split(' ').map((x) => (/^[a-z]+$/.test(x) ? fn(x) : x)).join(' ');
      if (w !== t.token) (changes.get(w) || changes.set(w, new Set()).get(w)!).add(t.token);
      return w === t.token ? t : { ...t, token: w };
    });
    const groups = [...changes.entries()].map(([root, from]) => ({ root, from: [...from] })).sort((a, b) => b.from.length - a.from.length || a.root.localeCompare(b.root));
    return {
      state: { ...state, tokens: out, flags: { ...state.flags, stemmed: String(p.method) } },
      blocks: [
        { kind: 'stats', items: [
          { label: 'unique tokens before', value: new Set(tokens.map((t) => t.token)).size.toLocaleString('en-US') },
          { label: 'unique tokens after', value: new Set(out.map((t) => t.token)).size.toLocaleString('en-US') },
        ] },
        { kind: 'table', title: 'Which words were merged', columns: [p.method === 'lemma' ? 'lemma' : 'stem', 'original words'], rows: groups.map((g) => [g.root, g.from.join(', ')]), csvName: 'stems' },
      ],
    };
  },
  r({ p }) {
    return p.method === 'lemma'
      ? { libs: ['textstem', 'dplyr'], body: 'tokens <- tokens |>\n  mutate(word = textstem::lemmatize_words(word))' }
      : { libs: ['SnowballC', 'dplyr'], body: 'tokens <- tokens |>\n  mutate(word = SnowballC::wordStem(word, language = "porter"))' };
  },
  py({ p }) {
    return p.method === 'lemma'
      ? { libs: ['nltk'], body: 'from nltk.stem import WordNetLemmatizer  # nltk.download("wordnet") once\nlemmatizer = WordNetLemmatizer()\n# try the word as a verb, then as a noun\ntokens["word"] = tokens["word"].apply(lambda w: lemmatizer.lemmatize(lemmatizer.lemmatize(w, pos="v"), pos="n"))' }
      : { libs: ['nltk'], body: 'from nltk.stem import PorterStemmer\nstemmer = PorterStemmer()\ntokens["word"] = tokens["word"].apply(stemmer.stem)' };
  },
};

/** Dictionary lemma without part-of-speech tags: try verb, then noun, then adjective. */
async function lemmaFn() {
  const { default: lemmatizer } = await import('wink-lemmatizer'); // ~1 MB of word lists, loaded on demand
  return (w: string): string => {
    const v = lemmatizer.verb(w);
    if (v !== w) return v;
    const n = lemmatizer.noun(w);
    if (n !== w) return n;
    return lemmatizer.adjective(w);
  };
}

/* ------------------------------------------------------------------ */
export const filterTokens: Module = {
  id: 'filter',
  title: 'Filter tokens',
  category: 'prepare',
  kind: 'transform',
  needs: 'tokens',
  summary: 'Drop numbers, very short words, rare words, or words found in almost every document.',
  explain:
    'Trimming the vocabulary makes models faster and results cleaner. Rare words (seen once) are mostly noise; words in nearly every document cannot tell documents apart.',
  params: [
    { key: 'numbers', label: 'Remove numbers', type: 'checkbox', default: true },
    { key: 'minLen', label: 'Minimum letters', type: 'number', min: 1, max: 10, default: 3 },
    { key: 'minCount', label: 'Keep words used at least … times', type: 'number', min: 1, max: 50, default: 1 },
    { key: 'maxShare', label: 'Drop words in more than … % of documents', type: 'number', min: 10, max: 100, default: 100 },
  ],
  run(state, p) {
    const tokens = state.tokens || [];
    const minLen = Number(p.minLen) || 1, minCount = Number(p.minCount) || 1, maxShare = (Number(p.maxShare) || 100) / 100;
    const counts = countBy(tokens, (t) => t.token);
    const docFreq = new Map<string, Set<string>>();
    for (const t of tokens) (docFreq.get(t.token) || docFreq.set(t.token, new Set()).get(t.token)!).add(t.doc);
    const nDocs = new Set(tokens.map((t) => t.doc)).size || 1;
    const reasons = { number: 0, short: 0, rare: 0, common: 0 };
    const kept = tokens.filter((t) => {
      if (yes(p.numbers) && t.token.split(' ').some((w) => NUMBER_RE.test(w))) { reasons.number++; return false; }
      if (t.token.split(' ').some((w) => [...w].length < minLen)) { reasons.short++; return false; }
      if ((counts.get(t.token) || 0) < minCount) { reasons.rare++; return false; }
      if (maxShare < 1 && docFreq.get(t.token)!.size / nDocs > maxShare) { reasons.common++; return false; }
      return true;
    });
    return {
      state: { ...state, tokens: kept },
      blocks: [{ kind: 'stats', items: [
        { label: 'numbers removed', value: String(reasons.number) },
        { label: 'too short', value: String(reasons.short) },
        { label: 'too rare', value: String(reasons.rare) },
        { label: 'in too many documents', value: String(reasons.common) },
        { label: 'tokens left', value: kept.length.toLocaleString('en-US') },
      ] }],
    };
  },
  r({ p }) {
    const f: string[] = [];
    if (yes(p.numbers)) f.push('!str_detect(word, "[0-9]")');
    if (Number(p.minLen) > 1) f.push(`nchar(word) >= ${p.minLen}`);
    let body = 'tokens <- tokens';
    if (f.length) body += ` |>\n  filter(${f.join(',\n         ')})`;
    if (Number(p.minCount) > 1) body += ` |>\n  add_count(word, name = "word_n") |>\n  filter(word_n >= ${p.minCount}) |>\n  select(-word_n)`;
    if (Number(p.maxShare) < 100) body += ` |>\n  group_by(word) |>\n  filter(n_distinct(doc) / n_distinct(tokens$doc) <= ${Number(p.maxShare) / 100}) |>\n  ungroup()`;
    return { libs: ['dplyr', 'stringr'], body };
  },
  py({ p }) {
    const lines: string[] = [];
    if (yes(p.numbers)) lines.push('tokens = tokens[~tokens["word"].str.contains(r"\\d")]');
    if (Number(p.minLen) > 1) lines.push(`tokens = tokens[tokens["word"].str.len() >= ${p.minLen}]`);
    if (Number(p.minCount) > 1) lines.push(`tokens = tokens[tokens.groupby("word")["word"].transform("size") >= ${p.minCount}]`);
    if (Number(p.maxShare) < 100) lines.push(`doc_share = tokens.groupby("word")["doc"].transform("nunique") / tokens["doc"].nunique()\ntokens = tokens[doc_share <= ${Number(p.maxShare) / 100}]`);
    return { libs: ['pandas'], body: lines.join('\n') || '# nothing to filter with these settings' };
  },
};
