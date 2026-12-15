<script lang="ts">
  import type { Block } from '../engine/types';
  import Bars from './charts/Bars.svelte';
  import Diverging from './charts/Diverging.svelte';
  import Columns from './charts/Columns.svelte';
  import Stacked from './charts/Stacked.svelte';
  import LogLog from './charts/LogLog.svelte';
  import Scatter from './charts/Scatter.svelte';
  import Heatmap from './charts/Heatmap.svelte';
  import Network from './charts/Network.svelte';
  import Cloud from './charts/Cloud.svelte';
  import DataTable from './charts/DataTable.svelte';
  let { blocks }: { blocks: Block[] } = $props();
</script>

{#each blocks as b}
  {#if b.kind === 'note'}
    <p class="note" class:warn={b.tone === 'warn'}>{b.text}</p>
  {:else if b.kind === 'stats'}
    <div class="stats">{#each b.items as it}<div><b>{it.value}</b><span>{it.label}</span></div>{/each}</div>
  {:else if b.kind === 'bars'}
    <figure><figcaption>{b.title}</figcaption><Bars rows={b.rows} valueLabel={b.valueLabel} title={b.title} /></figure>
  {:else if b.kind === 'facets'}
    <figure><figcaption>{b.title}</figcaption>
      <div class="facets">{#each b.facets as f}<div><h4>{f.title}</h4><Bars rows={f.rows} valueLabel={b.valueLabel} title={f.title} width={320} /></div>{/each}</div>
    </figure>
  {:else if b.kind === 'diverging'}
    <figure><figcaption>{b.title}</figcaption><Diverging rows={b.rows} valueLabel={b.valueLabel} title={b.title} /></figure>
  {:else if b.kind === 'columns'}
    <figure><figcaption>{b.title}</figcaption><Columns series={b.series} xLabel={b.xLabel} title={b.title} /></figure>
  {:else if b.kind === 'stacked'}
    <figure><figcaption>{b.title}</figcaption><Stacked rows={b.rows} keys={b.keys} title={b.title} /></figure>
  {:else if b.kind === 'loglog'}
    <figure><figcaption>{b.title}</figcaption><LogLog series={b.series} xLabel={b.xLabel} yLabel={b.yLabel} title={b.title} /></figure>
  {:else if b.kind === 'scatter'}
    <figure><figcaption>{b.title}</figcaption><Scatter points={b.points} groups={b.groups} title={b.title} /></figure>
  {:else if b.kind === 'heatmap'}
    <figure><figcaption>{b.title}</figcaption><Heatmap labels={b.labels} values={b.values} title={b.title} valueLabel={b.valueLabel} /></figure>
  {:else if b.kind === 'network'}
    <figure><figcaption>{b.title} <span class="muted small">· drag nodes to move them</span></figcaption><Network nodes={b.nodes} links={b.links} title={b.title} /></figure>
  {:else if b.kind === 'cloud'}
    <figure><figcaption>{b.title}</figcaption><Cloud words={b.words} title={b.title} /></figure>
  {:else if b.kind === 'kwic'}
    <div class="kwic">
      <table>
        <thead><tr><th>document</th><th class="r">before</th><th>match</th><th>after</th></tr></thead>
        <tbody>{#each b.rows.slice(0, 300) as r}<tr><td class="muted">{r.doc}</td><td class="r muted">{r.left}</td><td><mark>{r.match}</mark></td><td class="muted">{r.right}</td></tr>{/each}</tbody>
      </table>
    </div>
  {:else if b.kind === 'tagged'}
    <figure><figcaption>{b.title}</figcaption>
      <ul class="legend">{#each b.tags as t, i}<li><span class="swatch tag-{i}"></span>{t}</li>{/each}</ul>
      {#each b.docs as d}
        <div class="tagged"><h4>{d.title}</h4><p>{#each d.spans as s}{#if s.tag && b.tags.includes(s.tag)}<mark class="tag-{b.tags.indexOf(s.tag)}" data-tip={s.tag}>{s.text}</mark>{:else}{s.text}{/if}{/each}</p></div>
      {/each}
    </figure>
  {:else if b.kind === 'table'}
    <DataTable title={b.title} columns={b.columns} rows={b.rows} numeric={b.numeric} csvName={b.csvName} />
  {/if}
{/each}

<style>
  figure { margin: 0.8rem 0 1.2rem; }
  figcaption { font-weight: 600; font-size: 0.95rem; margin-bottom: 0.4rem; }
  .stats { display: flex; flex-wrap: wrap; gap: 0.4rem 1.8rem; margin: 0.6rem 0 0.8rem; }
  .stats div { display: flex; flex-direction: column; }
  .stats b { font-size: 1.35rem; font-variant-numeric: tabular-nums; }
  .stats span { font-size: 0.8rem; color: var(--muted); }
  .facets { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.4rem 1.2rem; }
  .facets :global(.chart) { max-width: 400px; }
  h4 { font-size: 0.88rem; margin: 0.5rem 0 0.2rem; }
  .kwic { overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); max-height: 30rem; }
  .kwic table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
  .kwic th, .kwic td { padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
  .kwic th { position: sticky; top: 0; background: var(--bg-soft); }
  .kwic .r { text-align: right; }
  mark { background: var(--accent-soft); color: var(--ink); border-radius: 3px; padding: 0 0.15rem; }
  .tagged { border: 1px solid var(--line); border-radius: var(--radius); padding: 0.4rem 0.75rem; margin-bottom: 0.5rem; max-height: 16rem; overflow: auto; font-size: 0.9rem; }
  .tagged p { margin: 0.2rem 0; white-space: pre-wrap; }
  .tag-0 { background: #cfe3fb; } .tag-1 { background: #fde0cf; } .tag-2 { background: #c9f0e5; } .tag-3 { background: #fdecc0; }
  .tag-4 { background: #fbdbe8; } .tag-5 { background: #cfe9d3; } .tag-6 { background: #e1dbfb; } .tag-7 { background: #fbd0d0; } .tag-8 { background: #e5e7ea; }
  .swatch.tag-0, .swatch.tag-1, .swatch.tag-2, .swatch.tag-3, .swatch.tag-4, .swatch.tag-5, .swatch.tag-6, .swatch.tag-7, .swatch.tag-8 { border: 1px solid #0002; }
</style>
