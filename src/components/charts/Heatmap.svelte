<script lang="ts">
  import { textW, fmt } from './util';
  let { labels, values, title, valueLabel }: { labels: string[]; values: number[][]; title: string; valueLabel: string } = $props();
  let n = $derived(labels.length);
  let lab = $derived(Math.min(170, Math.max(40, ...labels.map(textW))) + 8);
  let cell = $derived(Math.max(14, Math.min(44, (640 - lab) / Math.max(1, n))));
  let W = $derived(lab + n * cell + 4);
  let H = $derived(lab + n * cell + 4);
  // sequential blue: light -> dark
  const col = (v: number) => `color-mix(in oklab, #0e3d7e ${Math.round(Math.max(0, Math.min(1, v)) * 100)}%, #eef4fb)`;
  const short = (s: string) => (textW(s) > 170 ? s.slice(0, 24) + '…' : s);
</script>

<svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title} style="max-width:{W}px">
  {#each labels as l, i}
    <text x={lab - 6} y={lab + i * cell + cell / 2} class="lbl" text-anchor="end" dominant-baseline="central">{short(l)}</text>
    <text x={lab + i * cell + cell / 2} y={lab - 6} class="lbl" text-anchor="start" transform="rotate(-50 {lab + i * cell + cell / 2} {lab - 6})">{short(l)}</text>
  {/each}
  {#each values as row, i}
    {#each row as v, j}
      <rect x={lab + j * cell + 1} y={lab + i * cell + 1} width={cell - 2} height={cell - 2} rx="2" fill={col(v)} data-tip={`${labels[i]} × ${labels[j]}\n${valueLabel}: ${fmt(v)}`} />
      {#if cell >= 30}
        <text x={lab + j * cell + cell / 2} y={lab + i * cell + cell / 2} text-anchor="middle" dominant-baseline="central" style="font-size:10px;pointer-events:none" fill={v > 0.55 ? '#fff' : '#17212b'}>{v.toFixed(2)}</text>
      {/if}
    {/each}
  {/each}
</svg>
