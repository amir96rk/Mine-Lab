/** A document: one row of the corpus (like a row of `docs` in R or Python). */
export interface Doc {
  id: string;
  title: string;
  text: string;
  /** Where the text came from, shown as attribution. */
  source?: string;
}

/** One token row of the tidy table: doc, position, token. */
export interface Token {
  doc: string;
  /** 1-based position within the document (before filtering). */
  pos: number;
  /** Sentence index within the document (1-based). */
  sent: number;
  token: string;
}

export type Unit = 'words' | 'ngrams' | 'sentences' | 'characters';

/** The data flowing through the pipeline. */
export interface State {
  docs: Doc[];
  /** null until a Tokenize step has run. */
  tokens: Token[] | null;
  unit: Unit;
  n: number;
  /** Notes about what earlier steps did, for later steps' code (e.g. stemmed). */
  flags: Record<string, boolean | string | number>;
}

/* ---- Parameters: a module declares these and the UI builds the form. ---- */
export type ParamDef =
  | { key: string; label: string; type: 'select'; options: { value: string; label: string }[]; default: string; help?: string; when?: (p: Params) => boolean }
  | { key: string; label: string; type: 'number'; min: number; max: number; step?: number; default: number; help?: string; when?: (p: Params) => boolean }
  | { key: string; label: string; type: 'range'; min: number; max: number; step: number; default: number; help?: string; when?: (p: Params) => boolean }
  | { key: string; label: string; type: 'checkbox'; default: boolean; help?: string; when?: (p: Params) => boolean }
  | { key: string; label: string; type: 'text'; default: string; placeholder?: string; help?: string; when?: (p: Params) => boolean };

export type Params = Record<string, string | number | boolean>;

/* ---- Outputs: modules return blocks; the UI knows how to draw each kind. ---- */
export type Block =
  | { kind: 'note'; text: string; tone?: 'info' | 'warn' }
  | { kind: 'stats'; items: { label: string; value: string }[] }
  | { kind: 'bars'; title: string; rows: { label: string; value: number; tip?: string }[]; valueLabel: string; group?: string }
  | { kind: 'facets'; title: string; facets: { title: string; rows: { label: string; value: number; tip?: string }[] }[]; valueLabel: string }
  | { kind: 'diverging'; title: string; rows: { label: string; pos: number; neg: number; tip?: string }[]; valueLabel: string }
  | { kind: 'columns'; title: string; series: { name: string; values: { label: string; value: number }[] }[]; xLabel: string }
  | { kind: 'stacked'; title: string; rows: { label: string; parts: { key: string; value: number }[] }[]; keys: string[]; valueLabel: string }
  | { kind: 'loglog'; title: string; series: { name: string; points: { x: number; y: number; label: string }[] }[]; xLabel: string; yLabel: string }
  | { kind: 'scatter'; title: string; points: { x: number; y: number; label: string; group: string; tip?: string }[]; groups: string[] }
  | { kind: 'heatmap'; title: string; labels: string[]; values: number[][]; valueLabel: string }
  | { kind: 'network'; title: string; nodes: { id: string; weight: number; group?: number }[]; links: { source: string; target: string; weight: number }[] }
  | { kind: 'cloud'; title: string; words: { text: string; value: number; color?: number }[] }
  | { kind: 'kwic'; rows: { doc: string; left: string; match: string; right: string }[] }
  | { kind: 'tagged'; title: string; docs: { title: string; spans: { text: string; tag?: string }[] }[]; tags: string[] }
  | { kind: 'table'; title: string; columns: string[]; rows: (string | number)[][]; numeric?: boolean[]; csvName?: string };

export interface RunResult {
  state: State;
  blocks: Block[];
}

export interface CodeContext {
  /** Params of this step. */
  p: Params;
  /** State before this step ran (for unit, flags). */
  before: State;
  /** Index of the step, 1-based, for comments. */
  index: number;
}

export interface Code {
  /** Libraries this step needs, e.g. ['tidytext'] / ['pandas']. */
  libs?: string[];
  body: string;
}

export interface Module {
  id: string;
  title: string;
  category: 'prepare' | 'explore' | 'sentiment' | 'model';
  /** One-line description shown in the module picker. */
  summary: string;
  /** Longer teaching text shown above results. */
  explain: string;
  /** Does it change the data (transform) or only show results (analysis)? */
  kind: 'transform' | 'analysis';
  /** Needs tokens? If so and no Tokenize step came first, the pipeline adds default word tokenizing. */
  needs: 'docs' | 'tokens' | 'words';
  params: ParamDef[];
  run(state: State, p: Params, ctx: RunCtx): RunResult | Promise<RunResult>;
  r(ctx: CodeContext): Code;
  py(ctx: CodeContext): Code;
}

export interface RunCtx {
  /** Report progress for long steps (0..1). */
  progress(fraction: number, message?: string): void;
  /** True if the user changed something and this run should stop. */
  cancelled(): boolean;
}
