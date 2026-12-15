<script lang="ts">
  import { app, addStep, removeStep, moveStep, loadRecipe } from '../state.svelte';
  import { MODULES, CATEGORIES, byId } from '../engine/registry';
  import type { Params } from '../engine/types';

  let picking = $state(false);
  let recipesOpen = $state(true);
  const RECIPES: { name: string; desc: string; steps: [string, Params?][] }[] = [
    { name: 'Word counts', desc: 'clean → stop words → frequency → cloud', steps: [['clean'], ['tokenize'], ['stopwords'], ['count'], ['cloud']] },
    { name: 'Distinctive words', desc: 'stop words → tf-idf → similarity', steps: [['tokenize'], ['stopwords'], ['tfidf'], ['similarity']] },
    { name: 'Sentiment', desc: 'Bing vs. VADER, word network', steps: [['sentiment', { lexicon: 'bing' }], ['sentiment', { lexicon: 'vader' }], ['tokenize'], ['stopwords'], ['network']] },
    { name: 'Bigrams', desc: 'n-grams → stop words → counts', steps: [['tokenize', { unit: 'ngrams', n: 2 }], ['stopwords'], ['count']] },
    { name: 'LDA topics', desc: 'clean → stop words → filter → LDA', steps: [['tokenize'], ['stopwords'], ['filter', { minLen: 3 }], ['stem', { method: 'lemma' }], ['lda', { k: 4 }]] },
    { name: 'BERTopic', desc: 'embeddings → UMAP → HDBSCAN', steps: [['bertopic', { split: 'docs', minCluster: 3 }]] },
    { name: 'Read closely', desc: 'readability, keywords, entities, KWIC', steps: [['stats'], ['keywords'], ['pos'], ['kwic', { query: 'sleep' }]] },
  ];
  function add(id: string) { addStep(id); picking = false; scrollToStep(); }
  function select(uid: string) { app.selected = uid; scrollToStep(); }
  // on narrow screens the step view is below the panels: bring it into view
  function scrollToStep() { if (innerWidth < 760) setTimeout(() => document.querySelector('.center')?.scrollIntoView({ behavior: 'smooth' }), 50); }
</script>

<section class="panel card" aria-labelledby="pl-h">
  <div class="head">
    <h2 id="pl-h"><span class="n">2</span> Pipeline</h2>
    <span class="muted small">steps run top to bottom</span>
  </div>

  {#if app.steps.length === 0}
    <p class="muted small">Add a step, or start from a recipe:</p>
  {/if}

  <ol class="steps">
    {#each app.steps as s, i (s.uid)}
      {@const m = byId.get(s.module)!}
      {@const r = app.results[s.uid]}
      <li class:sel={app.selected === s.uid} class="cat-{m.category}">
        <button type="button" class="pick" onclick={() => select(s.uid)} aria-current={app.selected === s.uid ? 'step' : undefined}>
          <span class="i">{i + 1}</span>
          <span class="t">{m.title}<span class="status">{r?.error ? '⚠ error' : r?.waiting ? '▶ ready to run' : m.kind === 'transform' ? 'transforms' : ''}</span></span>
        </button>
        <span class="ops">
          <button type="button" class="btn ghost small" title="Move up" aria-label="Move {m.title} up" disabled={i === 0} onclick={() => moveStep(s.uid, -1)}>↑</button>
          <button type="button" class="btn ghost small" title="Move down" aria-label="Move {m.title} down" disabled={i === app.steps.length - 1} onclick={() => moveStep(s.uid, 1)}>↓</button>
          <button type="button" class="btn ghost small" title="Remove" aria-label="Remove {m.title}" onclick={() => removeStep(s.uid)}>✕</button>
        </span>
      </li>
    {/each}
  </ol>

  <button type="button" class="btn primary add" aria-expanded={picking} onclick={() => (picking = !picking)}>{picking ? 'Close' : '+ Add a step'}</button>

  {#if picking}
    <div class="picker">
      {#each CATEGORIES as c}
        <h3>{c.label} <span class="muted small">{c.blurb}</span></h3>
        <ul>
          {#each MODULES.filter((m) => m.category === c.id) as m}
            <li><button type="button" class="mod cat-{m.category}" onclick={() => add(m.id)}><b>{m.title}</b><span>{m.summary}</span></button></li>
          {/each}
        </ul>
      {/each}
    </div>
  {/if}

  <details class="recipes" bind:open={recipesOpen}>
    <summary>Recipes</summary>
    <ul>
      {#each RECIPES as r}
        <li><button type="button" class="btn small" onclick={() => loadRecipe(r.steps)} title={r.desc}><b>{r.name}</b></button> <span class="muted small">{r.desc}</span></li>
      {/each}
    </ul>
    <p class="muted small">A recipe replaces your current steps.</p>
  </details>
</section>

<style>
  .panel { padding: 0.9rem 1rem 1rem; }
  .head { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; }
  h2 { font-size: 1.05rem; display: flex; align-items: center; gap: 0.5rem; }
  .n { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--ink); color: #fff; font-size: 0.8rem; }
  .steps { list-style: none; padding: 0; margin: 0.6rem 0; display: grid; gap: 0.35rem; }
  .steps li { display: flex; align-items: center; border: 1px solid var(--line); border-left: 4px solid var(--c); border-radius: var(--radius); background: var(--bg); }
  .steps li.sel { border-color: var(--accent); border-left-color: var(--c); box-shadow: 0 0 0 2px var(--accent-soft); }
  .pick { all: unset; flex: 1; display: flex; gap: 0.55rem; align-items: center; padding: 0.45rem 0.6rem; cursor: pointer; min-width: 0; }
  .pick:focus-visible { outline: 3px solid var(--gold); }
  .i { font-weight: 700; color: var(--muted); font-size: 0.85rem; width: 1.1rem; text-align: right; }
  .t { display: flex; flex-direction: column; font-size: 0.9rem; font-weight: 600; min-width: 0; }
  .status { font-weight: 400; font-size: 0.75rem; color: var(--muted); }
  .ops { display: flex; padding-right: 0.2rem; }
  .ops .btn { padding: 0.15rem 0.4rem; }
  .add { width: 100%; justify-content: center; }
  .picker { margin-top: 0.6rem; max-height: 60vh; overflow: auto; border: 1px solid var(--line); border-radius: var(--radius); padding: 0.3rem 0.6rem 0.6rem; background: var(--bg-soft); }
  .picker h3 { font-size: 0.9rem; margin: 0.6rem 0 0.3rem; }
  .picker ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.3rem; }
  .mod { all: unset; box-sizing: border-box; width: 100%; display: flex; flex-direction: column; gap: 0.1rem; padding: 0.45rem 0.6rem; background: var(--bg); border: 1px solid var(--line); border-left: 4px solid var(--c); border-radius: 6px; cursor: pointer; font-size: 0.85rem; }
  .mod:hover { border-color: var(--accent); }
  .mod:focus-visible { outline: 3px solid var(--gold); }
  .mod span { color: var(--muted); font-size: 0.8rem; }
  .recipes { margin-top: 0.8rem; font-size: 0.9rem; }
  .recipes summary { cursor: pointer; font-weight: 600; }
  .recipes ul { list-style: none; padding: 0; margin: 0.4rem 0; display: grid; gap: 0.3rem; }
  .cat-prepare { --c: #9aa5ae; } .cat-explore { --c: #0f5f6b; } .cat-sentiment { --c: #257de0; } .cat-model { --c: #f2a600; }
</style>
