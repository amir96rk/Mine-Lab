<script lang="ts">
  import { fmt } from './util';
  import { toCsv } from '../../engine/text';
  let { title, columns, rows, numeric = [], csvName = 'table' }: { title: string; columns: string[]; rows: (string | number)[][]; numeric?: boolean[]; csvName?: string } = $props();
  let sortCol = $state(-1);
  let asc = $state(false);
  let filter = $state('');
  let limit = $state(25);
  let open = $state(false);
  let view = $derived.by(() => {
    let r = filter ? rows.filter((row) => row.some((v) => String(v).toLowerCase().includes(filter.toLowerCase()))) : rows;
    if (sortCol >= 0) r = [...r].sort((a, b) => { const x = a[sortCol], y = b[sortCol]; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return asc ? c : -c; });
    return r;
  });
  function sort(i: number) { if (sortCol === i) asc = !asc; else { sortCol = i; asc = !numeric[i]; } }
  function download() {
    const blob = new Blob([toCsv([columns, ...rows])], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `textminer-lab-${csvName}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
</script>

<details class="table-box" bind:open>
  <summary><span>{title}</span> <span class="muted small">{rows.length.toLocaleString('en-US')} rows</span></summary>
  {#if open}
    <div class="table-tools">
      <input type="search" placeholder="Filter rows…" bind:value={filter} aria-label="Filter rows" style="max-width:16rem" />
      <button class="btn small" type="button" onclick={download}>Download CSV</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr>{#each columns as c, i}<th class:num={numeric[i]} aria-sort={sortCol === i ? (asc ? 'ascending' : 'descending') : 'none'}><button type="button" onclick={() => sort(i)}>{c}{sortCol === i ? (asc ? ' ▲' : ' ▼') : ''}</button></th>{/each}</tr></thead>
        <tbody>
          {#each view.slice(0, limit) as r}
            <tr>{#each r as v, i}<td class:num={numeric[i]}>{typeof v === 'number' ? fmt(v) : v}</td>{/each}</tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if view.length > limit}
      <button class="btn small" type="button" onclick={() => (limit += 100)} style="margin-top:0.4rem">Show more ({(view.length - limit).toLocaleString('en-US')} left)</button>
    {/if}
  {/if}
</details>

<style>
  .table-box { border: 1px solid var(--line); border-radius: var(--radius); margin: 0.6rem 0; background: var(--bg); }
  summary { cursor: pointer; padding: 0.5rem 0.75rem; font-weight: 600; font-size: 0.9rem; display: flex; justify-content: space-between; gap: 1rem; }
  .table-tools { display: flex; gap: 0.5rem; padding: 0 0.75rem 0.5rem; align-items: center; }
  .table-wrap { max-height: 24rem; overflow: auto; border-top: 1px solid var(--line); }
  table { border-collapse: collapse; width: 100%; font-size: 0.85rem; font-variant-numeric: tabular-nums; }
  th, td { padding: 0.3rem 0.6rem; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
  th { position: sticky; top: 0; background: var(--bg-soft); }
  th button { all: unset; cursor: pointer; font-weight: 600; }
  .num { text-align: right; }
  details[open] { padding-bottom: 0.5rem; }
</style>
