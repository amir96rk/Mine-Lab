<script lang="ts">
  import { fmt, textW, SERIES } from './util';
  let { rows, keys, title }: { rows: { label: string; parts: { key: string; value: number }[] }[]; keys: string[]; title: string } = $props();
  const W = 640, barH = 16, gap = 6;
  let labelW = $derived(Math.min(200, Math.max(50, ...rows.map((r) => textW(r.label)))) + 10);
  let plotW = $derived(W - labelW - 10);
  let H = $derived(rows.length * (barH + gap) + 4);
  const color = (k: string) => (keys.length <= 8 ? SERIES[keys.indexOf(k)] : `hsl(${(keys.indexOf(k) * 360) / keys.length} 55% 50%)`);
  const trunc = (s: string) => (textW(s) > 200 ? s.slice(0, 29) + '…' : s);
</script>

<ul class="legend">
  {#each keys as k}<li><span class="swatch" style:background={color(k)}></span>{k}</li>{/each}
</ul>
<svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title}>
  {#each rows as r, i}
    {@const y = i * (barH + gap)}
    {@const tot = r.parts.reduce((a, p) => a + p.value, 0) || 1}
    <text x={labelW - 8} y={y + barH / 2} class="lbl" text-anchor="end" dominant-baseline="central">{trunc(r.label)}</text>
    {#each r.parts as p, j}
      {@const x0 = labelW + (r.parts.slice(0, j).reduce((a, q) => a + q.value, 0) / tot) * plotW}
      {@const w = (p.value / tot) * plotW}
      {#if w > 0.5}
        <rect x={x0 + (j ? 1 : 0)} y={y} width={Math.max(0.5, w - (j ? 1 : 0))} height={barH} fill={color(p.key)} rx="2" data-tip={`${r.label}\n${p.key}: ${fmt(p.value * 100 / tot)}%`} />
      {/if}
    {/each}
  {/each}
</svg>
