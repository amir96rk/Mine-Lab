import type { Doc, Params } from './engine/types';
import type { Step, StepResult } from './engine/pipeline';
import { runPipeline } from './engine/pipeline';
import { byId, defaults } from './engine/registry';
import { SAMPLES } from './engine/samples';

let nextUid = 1;
export const newUid = () => `step${nextUid++}`;

export interface Source { kind: 'sample' | 'paste' | 'files' | 'csv' | 'web' | 'youtube'; label: string }

export const app = $state({
  docs: SAMPLES[0].docs.map((d) => ({ ...d })) as Doc[],
  source: { kind: 'sample', label: SAMPLES[0].label } as Source,
  steps: [] as Step[],
  selected: null as string | null,
  results: {} as Record<string, StepResult>,
  running: false,
  progress: null as null | { fraction: number; message?: string; uid: string },
  /** Model steps only run after the user presses Run (they can be slow). */
  armed: {} as Record<string, string>,
  codeLang: 'r' as 'r' | 'py',
  /** The References panel under the header. */
  refsOpen: false,
});

export const isModel = (s: Step) => byId.get(s.module)?.category === 'model';
export const paramKey = (s: Step) => JSON.stringify(s.params);

export function addStep(module: string, params: Params = {}, select = true) {
  const m = byId.get(module)!;
  const s: Step = { uid: newUid(), module, params: { ...defaults(m), ...params } };
  app.steps.push(s);
  if (select) app.selected = s.uid;
  schedule();
  return s;
}

export function removeStep(uid: string) {
  const i = app.steps.findIndex((s) => s.uid === uid);
  if (i < 0) return;
  app.steps.splice(i, 1);
  delete app.results[uid];
  if (app.selected === uid) app.selected = app.steps[Math.min(i, app.steps.length - 1)]?.uid ?? null;
  schedule();
}

export function moveStep(uid: string, dir: -1 | 1) {
  const i = app.steps.findIndex((s) => s.uid === uid);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= app.steps.length) return;
  const [s] = app.steps.splice(i, 1);
  app.steps.splice(j, 0, s);
  schedule();
}

export function loadRecipe(modules: [string, Params?][]) {
  app.steps = [];
  app.results = {};
  app.armed = {};
  let last: Step | undefined;
  for (const [m, p] of modules) last = addStep(m, p, false);
  app.selected = last?.uid ?? null;
  schedule();
}

export function setDocs(docs: Doc[], source: Source) {
  app.docs = docs;
  app.source = source;
  schedule();
}

export function arm(uid: string) {
  const s = app.steps.find((x) => x.uid === uid);
  if (!s) return;
  app.armed[uid] = paramKey(s);
  schedule(0);
}

/* ---------------- running ---------------- */
let timer: ReturnType<typeof setTimeout> | undefined;
let runId = 0;

export function schedule(delay = 250) {
  clearTimeout(timer);
  timer = setTimeout(run, delay);
}

async function run() {
  const id = ++runId;
  const docs = $state.snapshot(app.docs).filter((d) => d.text.trim());
  const all = $state.snapshot(app.steps) as Step[];
  // Stop before the first model step that has not been run with its current settings.
  const steps: Step[] = [];
  for (const s of all) {
    if (isModel(s) && app.armed[s.uid] !== paramKey(s)) break;
    steps.push(s);
  }
  const pending = all.slice(steps.length);
  app.running = true;
  currentUid = steps[0]?.uid ?? '';
  try {
    await runPipeline(docs, steps, {
      progress: (fraction, message) => { if (id === runId) app.progress = { fraction, message, uid: currentUid }; },
      cancelled: () => id !== runId,
    }, (r) => { if (id === runId) app.results[r.uid] = r; currentUid = steps[steps.findIndex((s) => s.uid === r.uid) + 1]?.uid ?? ''; });
    if (id !== runId) return;
    for (const s of pending) {
      app.results[s.uid] = { uid: s.uid, blocks: [], ms: 0, error: undefined, waiting: true } as StepResult;
    }
  } catch {
    /* cancelled by a newer run */
  } finally {
    if (id === runId) { app.running = false; app.progress = null; }
  }
}
let currentUid = '';
