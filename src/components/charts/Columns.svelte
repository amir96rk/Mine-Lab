<script lang="ts">
  import { vbar, fmt, POS, NEG } from './util';
  let { series, xLabel, title }: { series: { name: string; values: { label: string; value: number }[] }[]; xLabel: string; title: string } = $props();
  let pick = $state(0);
  let cur = $derived(series[Math.min(pick, series.length - 1)]);
  const W = 640, H = 220, left = 44, right = 8, top = 10, bottom = 30;
  let maxAbs = $derived(Math.max(0.0001, ...(cur?.values || []).map((c) => Math.abs(c.value))));
  let hasNeg = $derived((cur?.values || []).some((c) => c.value < 0));
  let hi = $derived(maxAbs);
  let lo = $derived(hasNeg ? -maxAbs : 0);
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (H - top - bottom);
  let step = $derived((W - left - right) / Math.max(1, cur?.values.length || 1));
</script>

{#if series.length > 1}
  <label class="small">Document
    <select bind:value={pick} style="width:auto;margin-left:0.3rem">
      {#each series as s, i}<option value={i}>{s.name}</option>{/each}
    </select>
  </label>
{/if}
{#if cur}
  <svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={`${title}: ${cur.name}`}>
    {#each [...new Set([hi, 0, lo])] as t}
      <text x={left - 6} y={y(t)} class="val" text-anchor="end" dominant-baseline="central">{fmt(+t.toPrecision(3))}</text>
    {/each}
    {#each cur.values as c, i}
      <path d={vbar(left + i * step + 1, Math.max(1, step - 2), y(0), y(c.value))} fill={c.value >= 0 ? POS : NEG} />
      <rect x={left + i * step} y={top} width={step} height={H - top - bottom} class="hit" data-tip={`${c.label}\n${c.value > 0 ? '+' : ''}${fmt(c.value)}`} />
    {/each}
    <line x1={left} x2={W - right} y1={y(0)} y2={y(0)} class="axis" />
    <text x={left + (W - left - right) / 2} y={H - 6} class="val" text-anchor="middle">{xLabel}</text>
  </svg>
{/if}
