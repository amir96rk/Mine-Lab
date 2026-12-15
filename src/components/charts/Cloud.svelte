<script lang="ts">
  import CloudLayout from 'd3-cloud';
  import { SERIES, fmt } from './util';
  import { rng } from '../../engine/text';
  let { words, title }: { words: { text: string; value: number }[]; title: string } = $props();
  const W = 640, H = 380;
  type P = { text: string; size: number; x: number; y: number; rotate: number; value: number };
  let rotate = $state(false);
  const COLORS = [SERIES[0], SERIES[2], SERIES[6], SERIES[1]];

  // d3-cloud 2: build a sprite per word, then place them largest first.
  let placed = $derived.by(() => {
    const max = Math.max(...words.map((w) => w.value), 1), min = Math.min(...words.map((w) => w.value), max);
    const size = (v: number) => Math.round(12 + (max === min ? 20 : ((Math.sqrt(v) - Math.sqrt(min)) / (Math.sqrt(max) - Math.sqrt(min))) * 44));
    const rand = rng(7);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const layout: any = new (CloudLayout as any)().size([W, H]).overflow(false).random(rand);
    const out: P[] = [];
    for (const w of [...words].sort((a, b) => b.value - a.value)) {
      const r = rotate && rand() < 0.3 ? 90 : 0;
      const sprite = layout.getSprite(w.text, { size: size(w.value), font: 'system-ui, sans-serif', weight: '600', padding: 2, rotate: r, datum: w });
      if (!sprite) continue;
      const p = layout.place(sprite);
      if (p) out.push({ text: w.text, value: w.value, size: size(w.value), x: p.x, y: p.y, rotate: r });
    }
    return out;
  });
</script>

<label class="small"><input type="checkbox" bind:checked={rotate} /> Rotate some words</label>
<svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title}>
  <g transform="translate({W / 2},{H / 2})">
    {#each placed as w, i}
      <text text-anchor="middle" transform="translate({w.x},{w.y}) rotate({w.rotate})" style="font-size:{w.size}px;font-family:system-ui,sans-serif;font-weight:600" fill={COLORS[i % 4]} data-tip={`“${w.text}”: ${fmt(w.value)}`}>{w.text}</text>
    {/each}
  </g>
</svg>
{#if placed.length < words.length}
  <p class="muted small">{words.length - placed.length} smaller words did not fit.</p>
{/if}
