<script lang="ts">
  import { hbar, fmt, textW, POS, NEG } from './util';
  let { rows, valueLabel, title, width = 640 }: { rows: { label: string; pos: number; neg: number; tip?: string }[]; valueLabel: string; title: string; width?: number } = $props();
  const barH = 16, gap = 6, top = 24;
  let labelW = $derived(Math.min(width / 3, Math.max(50, ...rows.map((r) => textW(r.label)))) + 10);
  let plotW = $derived(width - labelW - 10);
  let mid = $derived(labelW + plotW / 2);
  let half = $derived(plotW / 2 - 40);
  let max = $derived(Math.max(0, ...rows.map((r) => Math.max(r.pos, r.neg))) || 1);
  let H = $derived(top + rows.length * (barH + gap) + 22);
  const trunc = (s: string) => (textW(s) > width / 3 ? s.slice(0, Math.floor(width / 3 / 6.6) - 1) + '…' : s);
</script>

{#if rows.length === 0}
  <p class="muted small">No words from the lexicon were found.</p>
{:else}
  <svg class="chart" viewBox="0 0 {width} {H}" role="img" aria-label={title}>
    <text x={mid - 8} y="12" class="val" text-anchor="end">← negative</text>
    <text x={mid + 8} y="12" class="val">positive →</text>
    {#each rows as r, i}
      {@const y = top + i * (barH + gap)}
      <text x={labelW - 8} y={y + barH / 2} class="lbl" text-anchor="end" dominant-baseline="central">{trunc(r.label)}</text>
      {#if r.neg}
        {@const x1 = mid - (r.neg / max) * half}
        <path d={hbar(mid - 1, x1, y, barH)} fill={NEG} />
        <text x={x1 - 4} y={y + barH / 2} class="val" text-anchor="end" dominant-baseline="central">{fmt(r.neg)}</text>
      {/if}
      {#if r.pos}
        {@const x1 = mid + (r.pos / max) * half}
        <path d={hbar(mid + 1, x1, y, barH)} fill={POS} />
        <text x={x1 + 4} y={y + barH / 2} class="val" dominant-baseline="central">{fmt(r.pos)}</text>
      {/if}
      <rect x="0" y={y - gap / 2} width={width} height={barH + gap} class="hit" data-tip={r.tip || `${r.label}: +${fmt(r.pos)} / −${fmt(r.neg)}`} />
    {/each}
    <line x1={mid} x2={mid} y1={top - 4} y2={H - 20} class="axis" />
    <text x={mid} y={H - 4} class="val" text-anchor="middle">{valueLabel}</text>
  </svg>
{/if}
