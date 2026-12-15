<script lang="ts">
  import { SERIES } from './util';
  let { points, groups, title }: { points: { x: number; y: number; label: string; group: string; tip?: string }[]; groups: string[]; title: string } = $props();
  const W = 640, H = 420, pad = 20;
  let showLabels = $derived(points.length <= 25);
  let padR = $derived(showLabels ? 130 : 20);
  let xs = $derived(points.map((p) => p.x));
  let ys = $derived(points.map((p) => p.y));
  let x0 = $derived(Math.min(...xs)), x1 = $derived(Math.max(...xs));
  let y0 = $derived(Math.min(...ys)), y1 = $derived(Math.max(...ys));
  const X = (v: number) => pad + ((v - x0) / (x1 - x0 || 1)) * (W - pad - padR);
  const Y = (v: number) => H - pad - ((v - y0) / (y1 - y0 || 1)) * (H - 2 * pad);
  const color = (g: string) => (g.startsWith('Outliers') ? '#a7b0b8' : groups.filter((x) => !x.startsWith('Outliers')).length <= 8 ? SERIES[groups.filter((x) => !x.startsWith('Outliers')).indexOf(g)] : `hsl(${(groups.indexOf(g) * 360) / groups.length} 55% 48%)`);
  let focus = $state<string | null>(null);
</script>

<ul class="legend">
  {#each groups as g}
    <li><button type="button" class="btn ghost small" style="padding:0.1rem 0.3rem" aria-pressed={focus === g} onclick={() => (focus = focus === g ? null : g)}><span class="swatch" style:background={color(g)}></span>{g}</button></li>
  {/each}
</ul>
<svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title} style="background:var(--bg-soft);border-radius:8px">
  {#each points as p}
    <circle cx={X(p.x)} cy={Y(p.y)} r={points.length > 500 ? 3.5 : 5.5} fill={color(p.group)} stroke="#fff" stroke-width="1.5" opacity={focus && focus !== p.group ? 0.12 : 0.9} data-tip={p.tip || `${p.group}\n${p.label}`} />
    {#if showLabels}
      <text x={X(p.x) + 7} y={Y(p.y)} class="val" dominant-baseline="central" opacity={focus && focus !== p.group ? 0.2 : 1}>{p.label.length > 20 ? p.label.slice(0, 19) + '…' : p.label}</text>
    {/if}
  {/each}
</svg>
<p class="muted small">Click a group in the legend to highlight it. Positions are a 2-D projection: only closeness matters, the axes have no units.</p>
