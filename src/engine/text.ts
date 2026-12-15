// Low-level text helpers shared by the modules. No DOM, no dependencies,
// so they run in the page, in Web Workers, and in tests.
import type { Doc, Token } from './types';

/** Letters/digits with in-word apostrophes ("don't", "patient's"). Same idea as tidytext's word tokenizer. */
export const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
export const NUMBER_RE = /^\p{N}+([.,]\p{N}+)*$/u;

/** Split text into sentences (simple rule-based splitter, like tokenizers::tokenize_sentences). */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+(?=["“'(\[]?[\p{Lu}\p{N}])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Word tokens with sentence numbers. Lowercase is applied by the caller's options. */
export function wordTokens(doc: Doc, lowercase = true): Token[] {
  const out: Token[] = [];
  let pos = 0;
  splitSentences(doc.text).forEach((s, i) => {
    for (const m of s.matchAll(WORD_RE)) {
      const w = m[0].replace(/’/g, "'");
      pos += 1;
      out.push({ doc: doc.id, pos, sent: i + 1, token: lowercase ? w.toLowerCase() : w });
    }
  });
  return out;
}

export function groupBy<T, K>(arr: T[], key: (x: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const x of arr) {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  }
  return m;
}

export function countBy<T>(arr: T[], key: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of arr) {
    const k = key(x);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}

export function topEntries(m: Map<string, number>, n = Infinity): [string, number][] {
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

/** Rough English syllable count (used by readability formulas, like the textstat/quanteda approximations). */
export function syllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

/** Seeded random numbers (mulberry32), so model results are reproducible like set.seed(). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Quote a string for R or Python code. */
export const q = (s: string) => JSON.stringify(s);

export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = typeof v === 'number' ? String(Number.isInteger(v) ? v : +v.toPrecision(6)) : String(v);
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\n');
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/* Porter stemmer (Porter 1980), the algorithm behind SnowballC::wordStem(language = "porter") and nltk PorterStemmer. */
const STEP2: Record<string, string> = {
  ational: 'ate', tional: 'tion', enci: 'ence', anci: 'ance', izer: 'ize', bli: 'ble',
  alli: 'al', entli: 'ent', eli: 'e', ousli: 'ous', ization: 'ize', ation: 'ate',
  ator: 'ate', alism: 'al', iveness: 'ive', fulness: 'ful', ousness: 'ous', aliti: 'al',
  iviti: 'ive', biliti: 'ble', logi: 'log',
};
const STEP3: Record<string, string> = { icate: 'ic', ative: '', alize: 'al', iciti: 'ic', ical: 'ic', ful: '', ness: '' };
const STEP4 = ['al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement', 'ment', 'ent', 'ou', 'ism', 'ate', 'iti', 'ous', 'ive', 'ize'];

const C = '[^aeiou]';
const V = '[aeiouy]';
const CS = C + '[^aeiouy]*';
const VS = V + '[aeiou]*';
const MGR0 = new RegExp('^(' + CS + ')?' + VS + CS);
const MEQ1 = new RegExp('^(' + CS + ')?' + VS + CS + '(' + VS + ')?$');
const MGR1 = new RegExp('^(' + CS + ')?' + VS + CS + VS + CS);
const S_V = new RegExp('^(' + CS + ')?' + V);

export function porterStem(w: string): string {
  if (w.length < 3 || !/^[a-z]+$/.test(w)) return w;
  let word = w;
  const firstY = word[0] === 'y';
  if (firstY) word = 'Y' + word.slice(1);

  // Step 1a
  let m: RegExpExecArray | null;
  if ((m = /^(.+?)(ss|i)es$/.exec(word))) word = m[1] + m[2];
  else if ((m = /^(.+?)([^s])s$/.exec(word))) word = m[1] + m[2];

  // Step 1b
  if ((m = /^(.+?)eed$/.exec(word))) {
    if (MGR0.test(m[1])) word = word.slice(0, -1);
  } else if ((m = /^(.+?)(ed|ing)$/.exec(word))) {
    const stem = m[1];
    if (S_V.test(stem)) {
      word = stem;
      if (/(at|bl|iz)$/.test(word)) word += 'e';
      else if (/([^aeiouylsz])\1$/.test(word)) word = word.slice(0, -1);
      else if (new RegExp('^' + CS + V + '[^aeiouwxy]$').test(word)) word += 'e';
    }
  }

  // Step 1c
  if ((m = /^(.+?)y$/.exec(word)) && S_V.test(m[1])) word = m[1] + 'i';

  // Step 2
  if ((m = /^(.+?)(ational|tional|enci|anci|izer|bli|alli|entli|eli|ousli|ization|ation|ator|alism|iveness|fulness|ousness|aliti|iviti|biliti|logi)$/.exec(word))) {
    if (MGR0.test(m[1])) word = m[1] + STEP2[m[2]];
  }

  // Step 3
  if ((m = /^(.+?)(icate|ative|alize|iciti|ical|ful|ness)$/.exec(word))) {
    if (MGR0.test(m[1])) word = m[1] + STEP3[m[2]];
  }

  // Step 4
  if ((m = new RegExp('^(.+?)(' + STEP4.join('|') + ')$').exec(word))) {
    if (MGR1.test(m[1])) word = m[1];
  } else if ((m = /^(.+?)(s|t)(ion)$/.exec(word))) {
    if (MGR1.test(m[1] + m[2])) word = m[1] + m[2];
  }

  // Step 5
  if ((m = /^(.+?)e$/.exec(word))) {
    const stem = m[1];
    if (MGR1.test(stem) || (MEQ1.test(stem) && !new RegExp('^' + CS + V + '[^aeiouwxy]$').test(stem))) word = stem;
  }
  if (/ll$/.test(word) && MGR1.test(word)) word = word.slice(0, -1);

  if (firstY) word = 'y' + word.slice(1);
  return word;
}
