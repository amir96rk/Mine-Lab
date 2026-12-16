/**
 * References for every method, word list, model and library TextMiner Lab uses.
 * Shown in the References panel and, per step, under "Key references".
 */
export interface Ref {
  id: string;
  /** Short in-text form, e.g. "Blei, Ng & Jordan (2003)". */
  short: string;
  authors: string;
  year: string;
  title: string;
  /** Journal, proceedings, publisher or site (shown in italics). */
  venue?: string;
  /** Volume, issue, pages. */
  details?: string;
  url?: string;
}

export interface RefGroup { title: string; refs: Ref[] }

const doi = (d: string) => `https://doi.org/${d}`;

export const REF_GROUPS: RefGroup[] = [
  {
    title: 'Text mining with tidy data',
    refs: [
      { id: 'silge2017', short: 'Silge & Robinson (2017)', authors: 'Silge, J., & Robinson, D.', year: '2017', title: 'Text mining with R: A tidy approach', venue: "O'Reilly Media", url: 'https://www.tidytextmining.com/' },
      { id: 'tidytext', short: 'Silge & Robinson (2016)', authors: 'Silge, J., & Robinson, D.', year: '2016', title: 'tidytext: Text mining and analysis using tidy data principles in R', venue: 'Journal of Open Source Software', details: '1(3), 37', url: doi('10.21105/joss.00037') },
      { id: 'bird2009', short: 'Bird, Klein & Loper (2009)', authors: 'Bird, S., Klein, E., & Loper, E.', year: '2009', title: 'Natural language processing with Python', venue: "O'Reilly Media", url: 'https://www.nltk.org/book/' },
    ],
  },
  {
    title: 'Preparing text',
    refs: [
      { id: 'nothman2018', short: 'Nothman, Qin & Yurchak (2018)', authors: 'Nothman, J., Qin, H., & Yurchak, R.', year: '2018', title: 'Stop word lists in free open-source software packages', venue: 'Proceedings of Workshop for NLP Open Source Software (NLP-OSS)', details: 'pp. 7–12', url: doi('10.18653/v1/W18-2502') },
      { id: 'brigadir', short: 'Brigadir (stop word collection)', authors: 'Brigadir, I.', year: 'n.d.', title: 'stopwords: Default English stop word lists from many different sources', venue: 'GitHub', url: 'https://github.com/igorbrigadir/stopwords' },
      { id: 'snowball', short: 'Porter (2001)', authors: 'Porter, M. F.', year: '2001', title: 'Snowball: A language for stemming algorithms', venue: 'snowballstem.org', url: 'https://snowballstem.org/texts/introduction.html' },
      { id: 'lewis2004', short: 'Lewis et al. (2004)', authors: 'Lewis, D. D., Yang, Y., Rose, T. G., & Li, F.', year: '2004', title: 'RCV1: A new benchmark collection for text categorization research (source of the SMART stop word list)', venue: 'Journal of Machine Learning Research', details: '5, 361–397', url: 'https://www.jmlr.org/papers/v5/lewis04a.html' },
      { id: 'onix', short: 'Onix stop word list', authors: 'Lextek International', year: 'n.d.', title: 'Onix Text Retrieval Toolkit: Stop word list 1', venue: 'lextek.com', url: 'http://www.lextek.com/manuals/onix/stopwords1.html' },
      { id: 'spacy', short: 'Honnibal et al. (2020)', authors: 'Honnibal, M., Montani, I., Van Landeghem, S., & Boyd, A.', year: '2020', title: 'spaCy: Industrial-strength natural language processing in Python', venue: 'Zenodo', url: doi('10.5281/zenodo.1212303') },
      { id: 'porter1980', short: 'Porter (1980)', authors: 'Porter, M. F.', year: '1980', title: 'An algorithm for suffix stripping', venue: 'Program', details: '14(3), 130–137', url: doi('10.1108/eb046814') },
      { id: 'miller1995', short: 'Miller (1995)', authors: 'Miller, G. A.', year: '1995', title: 'WordNet: A lexical database for English', venue: 'Communications of the ACM', details: '38(11), 39–41', url: doi('10.1145/219717.219748') },
    ],
  },
  {
    title: 'Counting, weighting and exploring',
    refs: [
      { id: 'sparckjones1972', short: 'Spärck Jones (1972)', authors: 'Spärck Jones, K.', year: '1972', title: 'A statistical interpretation of term specificity and its application in retrieval', venue: 'Journal of Documentation', details: '28(1), 11–21', url: doi('10.1108/eb026526') },
      { id: 'salton1975', short: 'Salton, Wong & Yang (1975)', authors: 'Salton, G., Wong, A., & Yang, C. S.', year: '1975', title: 'A vector space model for automatic indexing', venue: 'Communications of the ACM', details: '18(11), 613–620', url: doi('10.1145/361219.361220') },
      { id: 'zipf1949', short: 'Zipf (1949)', authors: 'Zipf, G. K.', year: '1949', title: 'Human behavior and the principle of least effort', venue: 'Addison-Wesley' },
      { id: 'luhn1960', short: 'Luhn (1960)', authors: 'Luhn, H. P.', year: '1960', title: 'Keyword-in-context index for technical literature (KWIC index)', venue: 'American Documentation', details: '11(4), 288–295', url: doi('10.1002/asi.5090110403') },
      { id: 'flesch1948', short: 'Flesch (1948)', authors: 'Flesch, R.', year: '1948', title: 'A new readability yardstick', venue: 'Journal of Applied Psychology', details: '32(3), 221–233', url: doi('10.1037/h0057532') },
      { id: 'kincaid1975', short: 'Kincaid et al. (1975)', authors: 'Kincaid, J. P., Fishburne, R. P., Rogers, R. L., & Chissom, B. S.', year: '1975', title: 'Derivation of new readability formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula) for Navy enlisted personnel', venue: 'Naval Technical Training Command', details: 'Research Branch Report 8-75', url: 'https://stars.library.ucf.edu/istlibrary/56/' },
      { id: 'gunning1952', short: 'Gunning (1952)', authors: 'Gunning, R.', year: '1952', title: 'The technique of clear writing', venue: 'McGraw-Hill' },
      { id: 'rose2010', short: 'Rose et al. (2010)', authors: 'Rose, S., Engel, D., Cramer, N., & Cowley, W.', year: '2010', title: 'Automatic keyword extraction from individual documents', venue: 'Text Mining: Applications and Theory (M. W. Berry & J. Kogan, Eds.)', details: 'pp. 1–20, Wiley', url: doi('10.1002/9780470689646.ch1') },
      { id: 'mihalcea2004', short: 'Mihalcea & Tarau (2004)', authors: 'Mihalcea, R., & Tarau, P.', year: '2004', title: 'TextRank: Bringing order into text', venue: 'Proceedings of EMNLP 2004', details: 'pp. 404–411', url: 'https://aclanthology.org/W04-3252/' },
      { id: 'straka2017', short: 'Straka & Straková (2017)', authors: 'Straka, M., & Straková, J.', year: '2017', title: 'Tokenizing, POS tagging, lemmatizing and parsing UD 2.0 with UDPipe', venue: 'Proceedings of the CoNLL 2017 Shared Task', details: 'pp. 88–99', url: doi('10.18653/v1/K17-3009') },
    ],
  },
  {
    title: 'Sentiment lexicons',
    refs: [
      { id: 'hu2004', short: 'Hu & Liu (2004)', authors: 'Hu, M., & Liu, B.', year: '2004', title: 'Mining and summarizing customer reviews (the Bing lexicon)', venue: 'Proceedings of the 10th ACM SIGKDD International Conference on Knowledge Discovery and Data Mining', details: 'pp. 168–177', url: doi('10.1145/1014052.1014073') },
      { id: 'nielsen2011', short: 'Nielsen (2011)', authors: 'Nielsen, F. Å.', year: '2011', title: 'A new ANEW: Evaluation of a word list for sentiment analysis in microblogs (AFINN)', venue: "Proceedings of the ESWC2011 Workshop on 'Making Sense of Microposts'", details: 'CEUR Workshop Proceedings 718, pp. 93–98', url: 'https://arxiv.org/abs/1103.2903' },
      { id: 'hutto2014', short: 'Hutto & Gilbert (2014)', authors: 'Hutto, C. J., & Gilbert, E.', year: '2014', title: 'VADER: A parsimonious rule-based model for sentiment analysis of social media text', venue: 'Proceedings of the International AAAI Conference on Web and Social Media', details: '8(1), 216–225', url: doi('10.1609/icwsm.v8i1.14550') },
      { id: 'mohammad2013', short: 'Mohammad & Turney (2013)', authors: 'Mohammad, S. M., & Turney, P. D.', year: '2013', title: 'Crowdsourcing a word–emotion association lexicon (NRC)', venue: 'Computational Intelligence', details: '29(3), 436–465', url: doi('10.1111/j.1467-8640.2012.00460.x') },
      { id: 'loughran2011', short: 'Loughran & McDonald (2011)', authors: 'Loughran, T., & McDonald, B.', year: '2011', title: 'When is a liability not a liability? Textual analysis, dictionaries, and 10-Ks', venue: 'The Journal of Finance', details: '66(1), 35–65', url: doi('10.1111/j.1540-6261.2010.01625.x') },
    ],
  },
  {
    title: 'Topic models and clustering',
    refs: [
      { id: 'blei2003', short: 'Blei, Ng & Jordan (2003)', authors: 'Blei, D. M., Ng, A. Y., & Jordan, M. I.', year: '2003', title: 'Latent Dirichlet allocation', venue: 'Journal of Machine Learning Research', details: '3, 993–1022', url: 'https://www.jmlr.org/papers/v3/blei03a.html' },
      { id: 'griffiths2004', short: 'Griffiths & Steyvers (2004)', authors: 'Griffiths, T. L., & Steyvers, M.', year: '2004', title: 'Finding scientific topics (collapsed Gibbs sampling for LDA)', venue: 'Proceedings of the National Academy of Sciences', details: '101(suppl. 1), 5228–5235', url: doi('10.1073/pnas.0307752101') },
      { id: 'grun2011', short: 'Grün & Hornik (2011)', authors: 'Grün, B., & Hornik, K.', year: '2011', title: 'topicmodels: An R package for fitting topic models', venue: 'Journal of Statistical Software', details: '40(13), 1–30', url: doi('10.18637/jss.v040.i13') },
      { id: 'lee1999', short: 'Lee & Seung (1999)', authors: 'Lee, D. D., & Seung, H. S.', year: '1999', title: 'Learning the parts of objects by non-negative matrix factorization', venue: 'Nature', details: '401, 788–791', url: doi('10.1038/44565') },
      { id: 'lee2001', short: 'Lee & Seung (2001)', authors: 'Lee, D. D., & Seung, H. S.', year: '2001', title: 'Algorithms for non-negative matrix factorization', venue: 'Advances in Neural Information Processing Systems 13', details: 'pp. 556–562', url: 'https://papers.nips.cc/paper/1861-algorithms-for-non-negative-matrix-factorization' },
      { id: 'deerwester1990', short: 'Deerwester et al. (1990)', authors: 'Deerwester, S., Dumais, S. T., Furnas, G. W., Landauer, T. K., & Harshman, R.', year: '1990', title: 'Indexing by latent semantic analysis', venue: 'Journal of the American Society for Information Science', details: '41(6), 391–407', url: 'https://doi.org/10.1002/(SICI)1097-4571(199009)41:6%3C391::AID-ASI1%3E3.0.CO;2-9' },
      { id: 'lloyd1982', short: 'Lloyd (1982)', authors: 'Lloyd, S. P.', year: '1982', title: 'Least squares quantization in PCM (k-means)', venue: 'IEEE Transactions on Information Theory', details: '28(2), 129–137', url: doi('10.1109/TIT.1982.1056489') },
      { id: 'arthur2007', short: 'Arthur & Vassilvitskii (2007)', authors: 'Arthur, D., & Vassilvitskii, S.', year: '2007', title: 'k-means++: The advantages of careful seeding', venue: 'Proceedings of the 18th Annual ACM-SIAM Symposium on Discrete Algorithms', details: 'pp. 1027–1035', url: 'https://dl.acm.org/doi/10.5555/1283383.1283494' },
      { id: 'jolliffe2016', short: 'Jolliffe & Cadima (2016)', authors: 'Jolliffe, I. T., & Cadima, J.', year: '2016', title: 'Principal component analysis: A review and recent developments', venue: 'Philosophical Transactions of the Royal Society A', details: '374(2065), 20150202', url: doi('10.1098/rsta.2015.0202') },
    ],
  },
  {
    title: 'BERTopic, BERT and embeddings',
    refs: [
      { id: 'grootendorst2022', short: 'Grootendorst (2022)', authors: 'Grootendorst, M.', year: '2022', title: 'BERTopic: Neural topic modeling with a class-based TF-IDF procedure', venue: 'arXiv', details: 'arXiv:2203.05794', url: 'https://arxiv.org/abs/2203.05794' },
      { id: 'devlin2019', short: 'Devlin et al. (2019)', authors: 'Devlin, J., Chang, M.-W., Lee, K., & Toutanova, K.', year: '2019', title: 'BERT: Pre-training of deep bidirectional transformers for language understanding', venue: 'Proceedings of NAACL-HLT 2019', details: 'pp. 4171–4186', url: doi('10.18653/v1/N19-1423') },
      { id: 'reimers2019', short: 'Reimers & Gurevych (2019)', authors: 'Reimers, N., & Gurevych, I.', year: '2019', title: 'Sentence-BERT: Sentence embeddings using Siamese BERT-networks', venue: 'Proceedings of EMNLP-IJCNLP 2019', details: 'pp. 3982–3992', url: doi('10.18653/v1/D19-1410') },
      { id: 'reimers2020', short: 'Reimers & Gurevych (2020)', authors: 'Reimers, N., & Gurevych, I.', year: '2020', title: 'Making monolingual sentence embeddings multilingual using knowledge distillation', venue: 'Proceedings of EMNLP 2020', details: 'pp. 4512–4525', url: doi('10.18653/v1/2020.emnlp-main.365') },
      { id: 'wang2020', short: 'Wang et al. (2020)', authors: 'Wang, W., Wei, F., Dong, L., Bao, H., Yang, N., & Zhou, M.', year: '2020', title: 'MiniLM: Deep self-attention distillation for task-agnostic compression of pre-trained transformers', venue: 'Advances in Neural Information Processing Systems 33', details: 'pp. 5776–5788', url: 'https://arxiv.org/abs/2002.10957' },
      { id: 'xiao2023', short: 'Xiao et al. (2023)', authors: 'Xiao, S., Liu, Z., Zhang, P., & Muennighoff, N.', year: '2023', title: 'C-Pack: Packaged resources to advance general Chinese embedding (BGE models)', venue: 'arXiv', details: 'arXiv:2309.07597', url: 'https://arxiv.org/abs/2309.07597' },
      { id: 'mcinnes2018', short: 'McInnes, Healy & Melville (2018)', authors: 'McInnes, L., Healy, J., & Melville, J.', year: '2018', title: 'UMAP: Uniform manifold approximation and projection for dimension reduction', venue: 'arXiv', details: 'arXiv:1802.03426', url: 'https://arxiv.org/abs/1802.03426' },
      { id: 'campello2013', short: 'Campello, Moulavi & Sander (2013)', authors: 'Campello, R. J. G. B., Moulavi, D., & Sander, J.', year: '2013', title: 'Density-based clustering based on hierarchical density estimates (HDBSCAN)', venue: 'Advances in Knowledge Discovery and Data Mining (PAKDD 2013)', details: 'LNCS 7819, pp. 160–172', url: doi('10.1007/978-3-642-37456-2_14') },
      { id: 'mcinnes2017', short: 'McInnes, Healy & Astels (2017)', authors: 'McInnes, L., Healy, J., & Astels, S.', year: '2017', title: 'hdbscan: Hierarchical density based clustering', venue: 'Journal of Open Source Software', details: '2(11), 205', url: doi('10.21105/joss.00205') },
      { id: 'wolf2020', short: 'Wolf et al. (2020)', authors: 'Wolf, T., Debut, L., Sanh, V., Chaumond, J., Delangue, C., Moi, A., et al.', year: '2020', title: 'Transformers: State-of-the-art natural language processing', venue: 'Proceedings of EMNLP 2020: System Demonstrations', details: 'pp. 38–45', url: doi('10.18653/v1/2020.emnlp-demos.6') },
    ],
  },
  {
    title: 'Software used in the generated R and Python code',
    refs: [
      { id: 'tidyverse', short: 'Wickham et al. (2019)', authors: 'Wickham, H., Averick, M., Bryan, J., Chang, W., McGowan, L. D., François, R., et al.', year: '2019', title: 'Welcome to the tidyverse', venue: 'Journal of Open Source Software', details: '4(43), 1686', url: doi('10.21105/joss.01686') },
      { id: 'ggplot2', short: 'Wickham (2016)', authors: 'Wickham, H.', year: '2016', title: 'ggplot2: Elegant graphics for data analysis', venue: 'Springer', url: 'https://ggplot2.tidyverse.org/' },
      { id: 'quanteda', short: 'Benoit et al. (2018)', authors: 'Benoit, K., Watanabe, K., Wang, H., Nulty, P., Obeng, A., Müller, S., & Matsuo, A.', year: '2018', title: 'quanteda: An R package for the quantitative analysis of textual data', venue: 'Journal of Open Source Software', details: '3(30), 774', url: doi('10.21105/joss.00774') },
      { id: 'igraph', short: 'Csárdi & Nepusz (2006)', authors: 'Csárdi, G., & Nepusz, T.', year: '2006', title: 'The igraph software package for complex network research', venue: 'InterJournal, Complex Systems', details: '1695', url: 'https://igraph.org/' },
      { id: 'rcppml', short: 'DeBruine, Melcher & Triche (2021)', authors: 'DeBruine, Z. J., Melcher, K., & Triche, T. J.', year: '2021', title: 'Fast and robust non-negative matrix factorization for single-cell experiments (RcppML)', venue: 'bioRxiv', url: doi('10.1101/2021.09.01.458620') },
      { id: 'rpkgs', short: 'R packages on CRAN', authors: 'CRAN package authors', year: 'n.d.', title: 'stopwords, SnowballC, textstem, widyr, ggraph, wordcloud, textrank, udpipe, spacyr and reticulate', venue: 'The Comprehensive R Archive Network', url: 'https://cran.r-project.org/' },
      { id: 'sklearn', short: 'Pedregosa et al. (2011)', authors: 'Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., et al.', year: '2011', title: 'Scikit-learn: Machine learning in Python', venue: 'Journal of Machine Learning Research', details: '12, 2825–2830', url: 'https://www.jmlr.org/papers/v12/pedregosa11a.html' },
      { id: 'pandas', short: 'McKinney (2010)', authors: 'McKinney, W.', year: '2010', title: 'Data structures for statistical computing in Python', venue: 'Proceedings of the 9th Python in Science Conference', details: 'pp. 56–61', url: doi('10.25080/Majora-92bf1922-00a') },
      { id: 'numpy', short: 'Harris et al. (2020)', authors: 'Harris, C. R., Millman, K. J., van der Walt, S. J., et al.', year: '2020', title: 'Array programming with NumPy', venue: 'Nature', details: '585, 357–362', url: doi('10.1038/s41586-020-2649-2') },
      { id: 'networkx', short: 'Hagberg, Schult & Swart (2008)', authors: 'Hagberg, A. A., Schult, D. A., & Swart, P. J.', year: '2008', title: 'Exploring network structure, dynamics, and function using NetworkX', venue: 'Proceedings of the 7th Python in Science Conference', details: 'pp. 11–15', url: 'https://networkx.org/' },
      { id: 'pypkgs', short: 'Python packages on PyPI', authors: 'PyPI package authors', year: 'n.d.', title: 'bertopic, sentence-transformers, umap-learn, hdbscan, vaderSentiment, afinn, rake-nltk, pytextrank, textstat, wordcloud and matplotlib', venue: 'The Python Package Index', url: 'https://pypi.org/' },
    ],
  },
  {
    title: 'Software that runs this website',
    refs: [
      { id: 'd3', short: 'Bostock, Ogievetsky & Heer (2011)', authors: 'Bostock, M., Ogievetsky, V., & Heer, J.', year: '2011', title: 'D³: Data-driven documents (d3-force for networks; d3-cloud by J. Davies for word clouds)', venue: 'IEEE Transactions on Visualization and Computer Graphics', details: '17(12), 2301–2309', url: doi('10.1109/TVCG.2011.185') },
      { id: 'jslibs', short: 'Open-source JavaScript libraries', authors: 'Their authors', year: 'n.d.', title: 'Transformers.js (Hugging Face), umap-js (Google PAIR), compromise (S. Kelly), wink-lemmatizer (winkjs), vader-sentiment (JavaScript port of VADER), PDF.js (Mozilla), Svelte and Vite', venue: 'npm', url: 'https://www.npmjs.com/' },
    ],
  },
];

export const REFS = new Map(REF_GROUPS.flatMap((g) => g.refs).map((r) => [r.id, r]));

/** Key references for each step, shown under the step's explanation. */
export const MODULE_REFS: Record<string, string[]> = {
  clean: ['silge2017'],
  tokenize: ['silge2017', 'tidytext'],
  stopwords: ['nothman2018', 'snowball', 'lewis2004', 'onix', 'spacy'],
  stem: ['porter1980', 'snowball', 'miller1995'],
  filter: ['silge2017'],
  count: ['silge2017', 'luhn1960'],
  tfidf: ['sparckjones1972', 'silge2017'],
  cloud: ['silge2017'],
  network: ['silge2017', 'd3'],
  kwic: ['luhn1960'],
  zipf: ['zipf1949', 'silge2017'],
  stats: ['flesch1948', 'kincaid1975', 'gunning1952'],
  keywords: ['rose2010', 'mihalcea2004'],
  similarity: ['salton1975', 'sparckjones1972'],
  pos: ['straka2017', 'spacy'],
  sentiment: ['hu2004', 'nielsen2011', 'hutto2014', 'mohammad2013', 'loughran2011'],
  lda: ['blei2003', 'griffiths2004', 'grun2011'],
  nmf: ['lee1999', 'lee2001'],
  cluster: ['lloyd1982', 'arthur2007', 'jolliffe2016'],
  bertopic: ['grootendorst2022', 'reimers2019', 'devlin2019', 'mcinnes2018', 'campello2013', 'deerwester1990'],
};

export const CITE_TOOL = {
  apa: 'Kalantari, A. (2026). TextMiner Lab: An interactive text mining lab with R and Python code [Computer software]. https://amirrezakalantari.dev/textminer/',
  bibtex: `@software{kalantari_textminer_lab_2026,
  author = {Kalantari, Amirreza},
  title  = {TextMiner Lab: An interactive text mining lab with R and Python code},
  year   = {2026},
  url    = {https://amirrezakalantari.dev/textminer/},
  note   = {Source code: https://github.com/amir96rk/Mine-Lab}
}`,
};
