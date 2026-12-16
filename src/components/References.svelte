<script lang="ts">
  import { REF_GROUPS, CITE_TOOL, type Ref } from '../engine/references';
  let { onclose }: { onclose: () => void } = $props();
  let copied = $state('');
  async function copy(kind: 'apa' | 'bibtex') {
    try { await navigator.clipboard.writeText(CITE_TOOL[kind]); copied = kind; setTimeout(() => (copied = ''), 1500); } catch { /* clipboard blocked */ }
  }
  const linkText = (r: Ref) => (r.url ?? '').replace(/^https?:\/\//, '').replace(/^doi\.org\//, 'doi:');
</script>

<section class="refs card" id="references" aria-labelledby="refs-h">
  <div class="head">
    <h2 id="refs-h">References</h2>
    <button class="btn small" type="button" onclick={onclose}>Close</button>
  </div>
  <p class="muted">The methods, word lists, models and software behind each step. Each step's "How it works" box also lists its key references.</p>

  <div class="cite">
    <h3>Cite TextMiner Lab</h3>
    <p class="apa">{CITE_TOOL.apa}</p>
    <div class="row">
      <button class="btn small" type="button" onclick={() => copy('apa')}>{copied === 'apa' ? 'Copied' : 'Copy APA'}</button>
      <button class="btn small" type="button" onclick={() => copy('bibtex')}>{copied === 'bibtex' ? 'Copied' : 'Copy BibTeX'}</button>
    </div>
  </div>

  {#each REF_GROUPS as g}
    <h3>{g.title}</h3>
    <ol class="list">
      {#each g.refs as r (r.id)}
        <li id="ref-{r.id}">
          {r.authors} ({r.year}). {r.title}.{#if r.venue}{' '}<i>{r.venue}</i>{#if r.details}{`, ${r.details}`}{/if}.{/if}{#if r.url}{' '}<a href={r.url} target="_blank" rel="noopener">{linkText(r)}</a>{/if}
        </li>
      {/each}
    </ol>
  {/each}
</section>

<style>
  .refs { margin: 1rem auto 0; max-width: 60rem; padding: 1rem 1.2rem 1.2rem; }
  .head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
  .refs h2 { font-size: 1.1rem; }
  .refs h3 { font-size: 0.95rem; margin: 1.1rem 0 0.3rem; }
  .list { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.35rem; font-size: 0.88rem; line-height: 1.45; }
  .list li { padding-left: 0.2rem; }
  .list li:target { background: #fff6dd; border-radius: 4px; }
  .list a { word-break: break-all; }
  .cite { background: var(--soft, #f3f6f8); border-radius: var(--radius, 8px); padding: 0.6rem 0.8rem; margin-top: 0.8rem; }
  .cite h3 { margin-top: 0; }
  .apa { font-size: 0.88rem; margin: 0.2rem 0 0.5rem; }
  .row { display: flex; gap: 0.4rem; }
</style>
