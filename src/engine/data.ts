// Loads the larger word lists on demand (they live in public/data/ so the app
// starts fast). Tests swap the loader for one that reads from disk.
type Loader = (name: string) => Promise<unknown>;

let loader: Loader = async (name) => {
  const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}data/${name}.json`);
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`);
  return res.json();
};
const cache = new Map<string, Promise<unknown>>();

export function setDataLoader(fn: Loader) {
  loader = fn;
  cache.clear();
}

export function loadData<T>(name: string): Promise<T> {
  if (!cache.has(name)) cache.set(name, loader(name));
  return cache.get(name) as Promise<T>;
}

export type StopLists = Record<'snowball' | 'smart' | 'onix' | 'tidytext' | 'nltk' | 'spacy', string[]>;

/** Uploaded lexicons (word -> score), kept in memory for this visit only. */
export const userLexicons = new Map<string, Map<string, number>>();
