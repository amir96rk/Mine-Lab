# TextMiner Lab

**An interactive text mining lab that runs in your browser.** Pick some texts,
stack up text-mining steps into a pipeline, and see every result next to the
**R** (tidytext) and **Python** (pandas, NLTK, scikit-learn, BERTopic) code that
does the same thing.

**Try it:** https://amirrezakalantari.dev/textminer/

Made by [Amirreza Kalantari](https://amirrezakalantari.dev) · [amirk@sc.edu](mailto:amirk@sc.edu) · [LinkedIn](https://www.linkedin.com/in/amirreza-kalantari/)

Built for teaching, starting from *ISCI 301: Text Mining in Big Data Analytics*.

## What it can do

| Group | Steps | Options you can change |
|---|---|---|
| **Prepare** | Clean text · Tokenize · Remove stop words · Stem or lemmatize · Filter tokens | words / n-grams / sentences / character shingles; stop-word lexicon: Snowball, SMART, Onix, tidytext (all three), NLTK, spaCy, or your own; Porter stemming or dictionary lemmas; minimum length, rare / too-common words |
| **Explore** | Word frequency · tf-idf · Word cloud · Word network · Keyword in context · Zipf's law · Readability & diversity · Keyword extraction · Document similarity · Parts of speech & entities | top N, per document; bigram vs. same-sentence networks; RAKE or TextRank; Flesch, Flesch–Kincaid, Gunning fog, type–token ratio |
| **Sentiment** | Lexicon sentiment | Bing, AFINN, VADER, or upload NRC / Loughran / your own CSV; per document, top words, trajectory |
| **Model** | LDA · NMF · BERTopic-style · k-means clusters | k, α, η, iterations, seed; embedding model, UMAP `n_neighbors` / `n_components` / `min_dist`, HDBSCAN `min_cluster_size` or k-means |

Steps run top to bottom, so you can combine them: *clean → tokenize → remove
SMART stop words → lemmatize → LDA with k = 4*. Every table downloads as CSV and
the whole pipeline downloads as an `.R` or `.py` script.

**Texts can come from:** built-in samples, pasted text, `.txt` / `.md` / `.pdf`
files, a `.csv` column, a public web page, or YouTube comments.

## Privacy and copyright

- Texts you paste or upload are processed **in your browser** and never sent anywhere.
- **Web pages** are fetched by a small helper (`worker/index.ts`) that checks the
  site's `robots.txt` and `<meta name="robots">` first, reads only one public
  page, refuses logins/paywalls and private addresses, and **stores nothing**.
- **YouTube**: comments come from the official YouTube Data API. YouTube only lets
  apps download captions of videos you own, so transcripts are pasted by hand
  (the app explains how).
- The BERTopic-style step downloads an open embedding model (~25 MB) from
  Hugging Face into your browser the first time; your texts stay local.

## References and citing

The app has a **References** panel (top right) with full citations for every
method, word list, model and library it uses, and each step lists its key
references under "How it works". The list lives in
[`src/engine/references.ts`](src/engine/references.ts).

To cite TextMiner Lab, use [`CITATION.cff`](CITATION.cff) (GitHub shows a
"Cite this repository" button) or:

> Kalantari, A. (2026). *TextMiner Lab: An interactive text mining lab with R and Python code* [Computer software]. https://amirrezakalantari.dev/textminer/

## Run it yourself

Requirements: Node.js 22.12+.

```bash
git clone https://github.com/amir96rk/Mine-Lab.git
cd Mine-Lab
npm install
npm run dev        # app at http://localhost:5173/textminer/ (no web/YouTube helper)
npm test           # engine tests
npm run build      # static files in dist/
npx wrangler dev   # full app + helper at http://localhost:8787/textminer/
```

## Deploy (Cloudflare Workers, free tier)

1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → pick this repo. Name the project `tmlab` (it must match `name` in `wrangler.jsonc`).
2. Build command `npm run build`, deploy command `npx wrangler deploy`.
3. Optional: add a secret **`YOUTUBE_API_KEY`** (Google Cloud → APIs & Services →
   enable *YouTube Data API v3* → Credentials → API key) to switch on YouTube comments.

The app is built to live at `/textminer/`. On its own address, `/` redirects
there. [amirrezakalantari.dev](https://amirrezakalantari.dev/textminer/) serves the
same Worker at `/textminer/` through a service binding (see that site's `wrangler.jsonc`).

## How the code is organised

```
src/engine/            text-mining engine (no UI; tested with Vitest)
  modules/prepare.ts   clean, tokenize, stop words, stem/lemmatize, filter
  modules/explore.ts   counts, tf-idf, cloud, network, KWIC, Zipf, readability
  modules/explore2.ts  keywords (RAKE, TextRank), similarity, POS & entities
  modules/sentiment.ts Bing, AFINN, VADER, uploaded lexicons
  modules/model.ts     LDA (Gibbs), NMF, BERTopic-style, k-means
  cluster.ts           HDBSCAN, k-means, PCA
  pipeline.ts          runs steps in order and assembles the R / Python script
src/components/        Svelte UI and SVG charts
worker/index.ts        web-page and YouTube helper (Cloudflare Worker)
public/data/           stop-word lists and sentiment lexicons
```

Adding a module = one object with `params`, `run()`, `r()` and `py()`; the form,
results and code panel are generated from it.

## Credits and licences

TextMiner Lab's code is MIT-licensed. Bundled word lists keep their own terms:

- Stop words: Snowball, SMART and Onix lists as distributed in tidytext; NLTK; spaCy (MIT).
- **Bing** opinion lexicon: Minqing Hu and Bing Liu, *Mining and Summarizing Customer Reviews*, KDD 2004.
- **AFINN**: Finn Årup Nielsen, *A new ANEW*, 2011 (Open Database License).
- **VADER**: C.J. Hutto and Eric Gilbert, ICWSM 2014 (MIT), via `vader-sentiment` (Apache-2.0).
- NRC and Loughran–McDonald lexicons are **not** bundled (their licences restrict
  redistribution); export them from R with `tidytext::get_sentiments()` and upload.
- Libraries: Svelte, d3-force, d3-cloud, umap-js, compromise, wink-lemmatizer, pdf.js, Transformers.js.

Made by [Amirreza Kalantari](https://amirrezakalantari.dev).
