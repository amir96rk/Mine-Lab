<script lang="ts">
  import { app, schedule, arm, isModel, paramKey } from '../state.svelte';
  import { byId } from '../engine/registry';
  import { parseCsv } from '../engine/text';
  import { userLexicons } from '../engine/data';
  import ParamsForm from './ParamsForm.svelte';
  import Blocks from './Blocks.svelte';
  import { MODULE_REFS, REFS } from '../engine/references';

  let { uid }: { uid: string } = $props();
  let step = $derived(app.steps.find((s) => s.uid === uid)!);
  let mod = $derived(byId.get(step.module)!);
  let index = $derived(app.steps.findIndex((s) => s.uid === uid));
  let result = $derived(app.results[uid]);
  let model = $derived(isModel(step));
  let stale = $derived(model && app.armed[uid] !== undefined && app.armed[uid] !== paramKey(step));
  let lexMsg = $state('');

  async function uploadLexicon(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    const m = new Map<string, number>();
    for (const r of parseCsv(await f.text())) {
      if (r.length < 2) continue;
      const w = r[0].trim().toLowerCase(), v = r[1].trim().toLowerCase();
      if (!w || w === 'word') continue;
      const s = v === 'positive' ? 1 : v === 'negative' ? -1 : Number.isFinite(Number(v)) && v !== '' ? Number(v) : NaN;
      if (!Number.isNaN(s)) m.set(w, s);
    }
    if (!m.size) { lexMsg = `Could not read ${f.name}. Use two columns: word, then positive/negative or a number.`; return; }
    userLexicons.set(f.name, m);
    lexMsg = `Loaded ${f.name}: ${m.size.toLocaleString('en-US')} words. It stays in this browser tab only.`;
    step.params.lexicon = 'upload';
    schedule(0);
  }
</script>

<article class="step card">
  <header>
    <span class="num">{index + 1}</span>
    <div>
      <h2>{mod.title}</h2>
      <p class="muted small">{mod.summary}</p>
    </div>
  </header>

  <details class="explain" open>
    <summary>How it works</summary>
    <p>{mod.explain}</p>
    {#if MODULE_REFS[mod.id]?.length}
      <p class="keyrefs small">Key references:{' '}
        {#each MODULE_REFS[mod.id].map((id) => REFS.get(id)).filter((r) => !!r) as r, i}{#if i}<span aria-hidden="true">{' · '}</span>{/if}<a href={r!.url} target="_blank" rel="noopener" title={`${r!.title}`}>{r!.short}</a>{/each}
        <span aria-hidden="true">{' · '}</span><button class="linkish" type="button" onclick={() => { app.refsOpen = true; window.scrollTo({ top: 0, behavior: 'smooth' }); }}>All references</button>
      </p>
    {/if}
  </details>

  <ParamsForm defs={mod.params} bind:params={step.params} onchange={() => schedule()} />

  {#if mod.id === 'sentiment'}
    <div class="lex">
      <label class="btn small">Upload a lexicon CSV<input type="file" accept=".csv,text/csv" class="visually-hidden" onchange={uploadLexicon} /></label>
      <span class="muted small">Columns <code>word,sentiment</code> (positive/negative) or <code>word,value</code>. Export NRC or Loughran from R with <code>readr::write_csv(tidytext::get_sentiments("nrc"), "nrc.csv")</code>.</span>
      {#if lexMsg}<p class="note">{lexMsg}</p>{/if}
    </div>
  {/if}

  <section class="results" aria-live="polite">
    {#if model && (result?.waiting || stale || !result)}
      <div class="run">
        <p>{stale ? 'Settings changed.' : 'Models can take a few seconds, so they run when you ask.'}</p>
        <button class="btn primary" type="button" onclick={() => arm(uid)}>▶ Run {mod.title.replace('Topic model: ', '')}</button>
      </div>
    {/if}
    {#if app.progress && app.progress.uid === uid}
      <div class="progress"><div style:width="{Math.round(app.progress.fraction * 100)}%"></div></div>
      <p class="muted small">{app.progress.message || 'Working…'}</p>
    {/if}
    {#if result && !result.waiting}
      {#if result.error}
        <p class="note warn">Something went wrong: {result.error}</p>
      {/if}
      {#if result.autoTokenize}
        <p class="note small">No Tokenize step came first, so the text was split into lowercase words automatically.</p>
      {/if}
      <Blocks blocks={result.blocks} />
      {#if result.ms >= 50}<p class="muted small">Took {result.ms < 1000 ? `${Math.round(result.ms)} ms` : `${(result.ms / 1000).toFixed(1)} s`}.</p>{/if}
    {:else if !model && app.running}
      <p class="muted">Working…</p>
    {/if}
  </section>
</article>

<style>
  .keyrefs { margin-top: 0.5rem; color: var(--muted); }
  .keyrefs a { color: var(--accent); }
  .linkish { all: unset; cursor: pointer; color: var(--accent); text-decoration: underline; }
  .step { padding: 1rem 1.2rem 1.2rem; }
  header { display: flex; gap: 0.75rem; align-items: flex-start; }
  .num { flex: none; display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; }
  h2 { font-size: 1.25rem; }
  header p { margin: 0.15rem 0 0; }
  .explain { margin-top: 0.7rem; font-size: 0.9rem; background: var(--accent-soft); border-radius: var(--radius); padding: 0.45rem 0.8rem; }
  .explain summary { cursor: pointer; font-weight: 600; }
  .explain p { margin: 0.35rem 0 0.2rem; }
  .lex { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.8rem; }
  .lex .note { flex-basis: 100%; margin: 0; }
  .run { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 0.8rem; border: 1px dashed var(--accent); border-radius: var(--radius); margin-bottom: 0.8rem; }
  .run p { margin: 0; }
  .progress { height: 6px; background: var(--bg-sunk); border-radius: 3px; overflow: hidden; }
  .progress div { height: 100%; background: var(--accent); transition: width 0.2s; }
</style>
