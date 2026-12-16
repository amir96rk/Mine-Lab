<script lang="ts">
  import { app, loadRecipe } from './state.svelte';
  import SourcePanel from './components/SourcePanel.svelte';
  import PipelinePanel from './components/PipelinePanel.svelte';
  import StepView from './components/StepView.svelte';
  import CodePanel from './components/CodePanel.svelte';
  import References from './components/References.svelte';
  import { onMount } from 'svelte';

  const AUTHOR = {
    name: 'Amirreza Kalantari',
    site: 'https://amirrezakalantari.dev',
    email: 'amirk@sc.edu',
    linkedin: 'https://www.linkedin.com/in/amirreza-kalantari/',
    github: 'https://github.com/amir96rk/Mine-Lab',
  };

  onMount(() => loadRecipe([['clean'], ['tokenize'], ['stopwords'], ['count'], ['cloud']]));

  let tip = $state<{ text: string; x: number; y: number } | null>(null);
  let tipEl: HTMLDivElement | undefined = $state();
  function onMove(e: PointerEvent) {
    const t = (e.target as Element)?.closest?.('[data-tip]');
    if (!t) { tip = null; return; }
    const w = tipEl?.offsetWidth || 200, h = tipEl?.offsetHeight || 30;
    tip = { text: t.getAttribute('data-tip') || '', x: Math.min(e.clientX + 14, innerWidth - w - 8), y: e.clientY - h - 12 < 0 ? e.clientY + 14 : e.clientY - h - 12 };
  }
  let showAbout = $state(false);
</script>

<svelte:window onpointermove={onMove} />

<header class="top">
  <a class="brand" href={import.meta.env.BASE_URL} aria-label="TextMiner Lab home">
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0f5f6b"/><path d="M7 22l5-9 4 6 3-4 6 7z" fill="#f4b740"/><circle cx="22" cy="10" r="3" fill="#fff"/></svg>
    <span><b>TextMiner Lab</b><small>learn text mining, with the R and Python code</small></span>
  </a>
  <nav>
    <a class="byline" href={AUTHOR.site} rel="author">by {AUTHOR.name}</a>
    <button class="btn ghost small light" type="button" onclick={() => { showAbout = !showAbout; app.refsOpen = false; }} aria-expanded={showAbout}>About</button>
    <button class="btn ghost small light" type="button" onclick={() => { app.refsOpen = !app.refsOpen; showAbout = false; }} aria-expanded={app.refsOpen}>References</button>
    <a class="btn ghost small light" href={AUTHOR.github} rel="noopener">GitHub</a>
  </nav>
</header>

{#if app.refsOpen}
  <References onclose={() => (app.refsOpen = false)} />
{/if}

{#if showAbout}
  <section class="about card">
    <h2>About TextMiner Lab</h2>
    <p>TextMiner Lab is a teaching tool for text mining. Pick your texts, stack up steps (cleaning, stop words, counting, sentiment, topic models), and see every result next to the R and Python code that does the same thing. It started from the course <i>ISCI 301: Text Mining in Big Data Analytics</i>.</p>
    <p><b>Privacy:</b> everything runs in your browser. Texts you paste or upload never leave your device. Website and YouTube text is fetched through a small helper that stores nothing.</p>
    <p class="small muted">Full citations for every method, word list and model are under <button class="linkish" type="button" onclick={() => { showAbout = false; app.refsOpen = true; }}>References</button>.</p>
    <p class="small muted"><b>Word lists and credits:</b> stop words from Snowball, SMART, Onix (as in tidytext), NLTK and spaCy; Bing opinion lexicon by Minqing Hu and Bing Liu (KDD 2004); AFINN by Finn Årup Nielsen (ODbL); VADER by C.J. Hutto and Eric Gilbert (ICWSM 2014); embeddings via Transformers.js and sentence-transformers; UMAP, d3, compromise and wink-lemmatizer (MIT/BSD).</p>
    <p><b>Made by <a href={AUTHOR.site} rel="author">{AUTHOR.name}</a>.</b> Questions, ideas or bugs: <a href={`mailto:${AUTHOR.email}`}>{AUTHOR.email}</a> · <a href={AUTHOR.linkedin} rel="noopener">LinkedIn</a> · <a href={`${AUTHOR.github}/issues`} rel="noopener">open an issue on GitHub</a>.</p>
    <button class="btn small" type="button" onclick={() => (showAbout = false)}>Close</button>
  </section>
{/if}

<main class="layout">
  <aside class="left">
    <SourcePanel />
    <PipelinePanel />
  </aside>

  <section class="center" aria-label="Selected step">
    {#if app.selected && app.steps.some((s) => s.uid === app.selected)}
      {#key app.selected}
        <StepView uid={app.selected} />
      {/key}
    {:else}
      <div class="card empty">
        <h2>Start by adding a step</h2>
        <p>Choose texts on the left, then add steps to your pipeline. Click a step to see its settings and results here, and its code on the right.</p>
      </div>
    {/if}
  </section>

  <aside class="right">
    <CodePanel />
  </aside>
</main>

<footer class="foot">
  <span>TextMiner Lab, made by <a href={AUTHOR.site} rel="author">{AUTHOR.name}</a></span>
  <span class="links">
    <a href={AUTHOR.site}>Website</a>
    <a href={`mailto:${AUTHOR.email}`}>{AUTHOR.email}</a>
    <a href={AUTHOR.linkedin} rel="noopener">LinkedIn</a>
    <a href={AUTHOR.github} rel="noopener">Code on GitHub</a>
  </span>
</footer>

{#if tip}
  <div class="tip" bind:this={tipEl} style:left="{tip.x}px" style:top="{tip.y}px" role="tooltip">{tip.text}</div>
{/if}

<style>
  .top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.6rem 1.2rem; background: var(--ink); color: #fff; }
  .brand { display: flex; align-items: center; gap: 0.6rem; color: #fff; text-decoration: none; }
  .brand span { display: flex; flex-direction: column; line-height: 1.15; }
  .brand b { font-size: 1.15rem; letter-spacing: 0.01em; }
  .brand small { color: #b9c7d2; font-size: 0.78rem; }
  nav { display: flex; gap: 0.3rem; align-items: center; }
  .byline { color: #b9c7d2; font-size: 0.85rem; margin-right: 0.5rem; text-decoration: none; }
  .byline:hover { color: #fff; text-decoration: underline; }
  .foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem 1.5rem; max-width: 110rem; margin: 0 auto; padding: 1rem 1.2rem 1.5rem; border-top: 1px solid var(--line, #dde3e8); color: var(--muted, #5b6b78); font-size: 0.9rem; }
  .foot .links { display: flex; flex-wrap: wrap; gap: 0.4rem 1.1rem; }
  .foot a { color: inherit; }
  .linkish { all: unset; cursor: pointer; color: var(--accent); text-decoration: underline; }
  .btn.light { color: #e8eef3; }
  .btn.light:hover { background: #ffffff1a; }
  .about { margin: 1rem auto 0; max-width: 60rem; padding: 1rem 1.2rem; }
  .about h2 { font-size: 1.1rem; margin-bottom: 0.4rem; }
  .layout { display: grid; grid-template-columns: minmax(16rem, 20rem) minmax(0, 1fr) minmax(20rem, 27rem); gap: 1rem; padding: 1rem 1.2rem 2rem; align-items: start; max-width: 110rem; margin: 0 auto; }
  .left { display: grid; gap: 1rem; min-width: 0; }
  .left > :global(*) { min-width: 0; }
  .center { min-width: 0; }
  .right { position: sticky; top: 1rem; height: calc(100vh - 2rem); }
  .empty { padding: 1.5rem; }
  .empty h2 { margin-bottom: 0.4rem; }
  @media (max-width: 1200px) {
    .layout { grid-template-columns: minmax(15rem, 19rem) minmax(0, 1fr); }
    .right { grid-column: 1 / -1; position: static; height: 34rem; }
  }
  @media (max-width: 760px) {
    .layout { grid-template-columns: minmax(0, 1fr); padding: 0.7rem; }
    .top { padding: 0.5rem 0.8rem; }
    .byline { display: none; }
  }
</style>
