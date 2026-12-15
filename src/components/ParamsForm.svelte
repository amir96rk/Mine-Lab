<script lang="ts">
  import type { ParamDef, Params } from '../engine/types';
  let { defs, params = $bindable(), onchange }: { defs: ParamDef[]; params: Params; onchange: () => void } = $props();
  let visible = $derived(defs.filter((d) => !d.when || d.when(params)));
  function set(key: string, v: string | number | boolean) { params[key] = v; onchange(); }
</script>

{#if visible.length}
  <div class="form">
    {#each visible as d (d.key)}
      <div class="field" class:check={d.type === 'checkbox'} class:wide={d.type === 'text'}>
        {#if d.type === 'checkbox'}
          <label><input type="checkbox" checked={Boolean(params[d.key])} onchange={(e) => set(d.key, e.currentTarget.checked)} /> {d.label}</label>
        {:else}
          <label for="p-{d.key}">{d.label}{#if d.type === 'range'} <b>{params[d.key]}</b>{/if}</label>
          {#if d.type === 'select'}
            <select id="p-{d.key}" value={params[d.key]} onchange={(e) => set(d.key, e.currentTarget.value)}>
              {#each d.options as o}<option value={o.value}>{o.label}</option>{/each}
            </select>
          {:else if d.type === 'number'}
            <input id="p-{d.key}" type="number" min={d.min} max={d.max} step={d.step ?? 1} value={params[d.key]} onchange={(e) => { const v = Number(e.currentTarget.value); if (Number.isFinite(v)) set(d.key, Math.min(d.max, Math.max(d.min, v))); }} />
          {:else if d.type === 'range'}
            <input id="p-{d.key}" type="range" min={d.min} max={d.max} step={d.step} value={params[d.key]} oninput={(e) => set(d.key, Number(e.currentTarget.value))} />
          {:else if d.type === 'text'}
            <input id="p-{d.key}" type="text" placeholder={d.placeholder} value={params[d.key]} oninput={(e) => set(d.key, e.currentTarget.value)} autocomplete="off" />
          {/if}
        {/if}
        {#if d.help}<span class="help">{d.help}</span>{/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  .form { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: 0.6rem 1rem; padding: 0.8rem; background: var(--bg-soft); border-radius: var(--radius); margin: 0.6rem 0 1rem; }
  .field { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.86rem; }
  .field > label { font-weight: 600; }
  .field.check { justify-content: center; }
  .field.check label { font-weight: 500; display: flex; gap: 0.4rem; align-items: center; }
  .field.wide { grid-column: span 2; }
  @media (max-width: 600px) { .field.wide { grid-column: auto; } }
  .help { color: var(--muted); font-size: 0.78rem; }
</style>
