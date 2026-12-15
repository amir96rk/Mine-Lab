import type { Module } from './types';
import { cleanText, tokenize, stopwords, stem, filterTokens } from './modules/prepare';
import { count, tfidf, cloud, network, kwic, zipf, textStats } from './modules/explore';
import { keywords, similarity, posNer } from './modules/explore2';
import { sentiment } from './modules/sentiment';
import { lda, nmf, clusterDocs, bertopic } from './modules/model';

export const MODULES: Module[] = [
  cleanText, tokenize, stopwords, stem, filterTokens,
  count, tfidf, cloud, network, kwic, zipf, textStats, keywords, similarity, posNer,
  sentiment,
  lda, nmf, bertopic, clusterDocs,
];

export const CATEGORIES: { id: Module['category']; label: string; blurb: string }[] = [
  { id: 'prepare', label: 'Prepare', blurb: 'Clean and tokenize text' },
  { id: 'explore', label: 'Explore', blurb: 'Count, compare and visualize' },
  { id: 'sentiment', label: 'Sentiment', blurb: 'Positive and negative language' },
  { id: 'model', label: 'Model', blurb: 'Topics and clusters' },
];

export const byId = new Map(MODULES.map((m) => [m.id, m]));

export function defaults(m: Module) {
  return Object.fromEntries(m.params.map((p) => [p.key, p.default]));
}
