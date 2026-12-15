<script lang="ts">
  import { hbar, fmt, textW, BAR } from './util';
  let { rows, valueLabel, title, width = 640, color = BAR }: { rows: { label: string; value: number; tip?: string }[]; valueLabel: string; title: string; width?: number; color?: string } = $props();
  const barH = 16, gap = 6, top = 4;
  let labelW = $derived(Math.min(width / 3, Math.max(50, ...rows.map((r) => textW(r.label)))) + 10);
  let plotW = $derived(width - labelW - 56);
  let max = $derived(Math.max(0, ...rows.map((r) => r.value)) || 1);
  let H = $derived(top + rows.length * (barH + gap) + 22);
  const x = (v: number) => labelW + (Math.max(0, v) / max) * plotW;
  const trunc = (s: string) => (textW(s) > width / 3 ? s.slice(0, Math.floor(width / 3 / 6.6) - 1) + '…' : s);
</script>

{#if rows.length === 0}
  <p class="muted small">Nothing to show.</p>
{:else}
  <svg class="chart" viewBox="0 0 {width} {H}" role="img" aria-label={title}>
    {#each rows as r, i}
      {@const y = top + i * (barH + gap)}
      <text x={labelW - 8} y={y + barH / 2} class="lbl" text-anchor="end" dominant-baseline="central">{trunc(r.label)}</text>
      <path d={hbar(labelW, x(r.value), y, barH)} fill={color} />
      <text x={x(r.value) + 5} y={y + barH / 2} class="val" dominant-baseline="central">{fmt(r.value)}</text>
      <rect x="0" y={y - gap / 2} width={width} height={barH + gap} class="hit" data-tip={r.tip || `${r.label}: ${fmt(r.value)} ${valueLabel}`} />
    {/each}
    <line x1={labelW} x2={labelW} y1={top - 2} y2={H - 20} class="axis" />
    <text x={labelW + plotW / 2} y={H - 4} class="val" text-anchor="middle">{valueLabel}</text>
  </svg>
{/if}
