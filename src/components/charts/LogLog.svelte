<script lang="ts">
  import { fmt, SERIES } from './util';
  let { series, xLabel, yLabel, title }: { series: { name: string; points: { x: number; y: number; label: string }[] }[]; xLabel: string; yLabel: string; title: string } = $props();
  const W = 640, H = 300, left = 56, right = 12, top = 10, bottom = 40;
  let pts = $derived(series.flatMap((s) => s.points).filter((p) => p.x > 0 && p.y > 0));
  let lx1 = $derived(Math.log10(Math.max(10, ...pts.map((p) => p.x))));
  let ly0 = $derived(Math.floor(Math.log10(Math.min(...pts.map((p) => p.y)))));
  let ly1 = $derived(Math.ceil(Math.log10(Math.max(...pts.map((p) => p.y)))));
  const X = (v: number) => left + (Math.log10(v) / lx1) * (W - left - right);
  const Y = (v: number) => top + ((ly1 - Math.log10(v)) / (ly1 - ly0 || 1)) * (H - top - bottom);
</script>

{#if pts.length}
  <svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title}>
    {#each Array.from({ length: Math.floor(lx1) + 1 }, (_, e) => 10 ** e) as v}
      <line x1={X(v)} x2={X(v)} y1={top} y2={H - bottom} class="grid" /><text x={X(v)} y={H - bottom + 14} class="val" text-anchor="middle">{fmt(v)}</text>
    {/each}
    {#each Array.from({ length: ly1 - ly0 + 1 }, (_, i) => 10 ** (ly0 + i)) as v}
      <line x1={left} x2={W - right} y1={Y(v)} y2={Y(v)} class="grid" /><text x={left - 6} y={Y(v)} class="val" text-anchor="end" dominant-baseline="central">{fmt(v)}</text>
    {/each}
    {#each series as s, i}
      <path d={s.points.map((p, j) => `${j ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('')} fill="none" stroke={SERIES[i % 8]} stroke-width="2" stroke-linejoin="round" />
      {#each s.points.slice(0, 15) as p}
        <circle cx={X(p.x)} cy={Y(p.y)} r="7" class="hit" data-tip={`${s.name}: #${p.x} “${p.label}”\n${fmt(p.y * 100)}% of tokens`} />
      {/each}
    {/each}
    <text x={left + (W - left - right) / 2} y={H - 6} class="val" text-anchor="middle">{xLabel} (log scale)</text>
    <text x="12" y={top + (H - top - bottom) / 2} class="val" text-anchor="middle" transform="rotate(-90 12 {top + (H - top - bottom) / 2})">{yLabel} (log)</text>
  </svg>
  {#if series.length > 1}
    <ul class="legend">{#each series as s, i}<li><span class="swatch" style:background={SERIES[i % 8]}></span>{s.name}</li>{/each}</ul>
  {/if}
{/if}
