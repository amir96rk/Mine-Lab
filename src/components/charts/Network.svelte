<script lang="ts">
  import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, type SimulationNodeDatum } from 'd3-force';
  import { onDestroy } from 'svelte';
  import { BAR } from './util';
  type N = SimulationNodeDatum & { id: string; weight: number };
  type L = { source: N | string; target: N | string; weight: number };
  let { nodes, links, title }: { nodes: { id: string; weight: number }[]; links: { source: string; target: string; weight: number }[]; title: string } = $props();
  const W = 640, H = 460;
  let ns = $state.raw<N[]>([]);
  let ls = $state.raw<L[]>([]);
  let tick = $state(0);
  let sim: ReturnType<typeof forceSimulation<N>> | undefined;
  let maxW = $derived(Math.max(1, ...links.map((l) => l.weight)));
  let maxN = $derived(Math.max(1, ...nodes.map((n) => n.weight)));

  $effect(() => {
    const nn: N[] = nodes.map((n) => ({ ...n, x: W / 2 + (Math.random() - 0.5) * 200, y: H / 2 + (Math.random() - 0.5) * 200 }));
    const ll: L[] = links.map((l) => ({ ...l }));
    sim?.stop();
    sim = forceSimulation(nn)
      .force('link', forceLink<N, L & { source: N; target: N }>(ll as never).id((d) => d.id).distance(60).strength(0.6))
      .force('charge', forceManyBody().strength(-160))
      .force('center', forceCenter(W / 2, H / 2))
      .force('collide', forceCollide(18))
      .on('tick', () => { for (const n of nn) { n.x = Math.max(20, Math.min(W - 20, n.x!)); n.y = Math.max(14, Math.min(H - 14, n.y!)); } tick++; });
    ns = nn; ls = ll;
    return () => sim?.stop();
  });
  onDestroy(() => sim?.stop());

  let svg: SVGSVGElement;
  let drag: N | null = null;
  function pt(e: PointerEvent) { const r = svg.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
  function down(e: PointerEvent, n: N) { drag = n; (e.target as Element).setPointerCapture(e.pointerId); sim?.alphaTarget(0.3).restart(); }
  function move(e: PointerEvent) { if (!drag) return; const p = pt(e); drag.fx = p.x; drag.fy = p.y; }
  function up() { if (drag) { drag.fx = null; drag.fy = null; } drag = null; sim?.alphaTarget(0); }
  // `t` is the tick counter: passing it makes Svelte re-read positions every tick
  const src = (l: L, t: number) => { void t; return l.source as N; };
  const tgt = (l: L, t: number) => { void t; return l.target as N; };
  const nx = (n: N, t: number) => { void t; return n.x ?? 0; };
  const ny = (n: N, t: number) => { void t; return n.y ?? 0; };
</script>

<svg bind:this={svg} class="chart" viewBox="0 0 {W} {H}" role="img" aria-label={title} style="background:var(--bg-soft);border-radius:8px;touch-action:none" onpointermove={move} onpointerup={up}>
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="16" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#9aa5ae" /></marker></defs>
    {#each ls as l}
      {#if typeof l.source !== 'string'}
        <line x1={src(l, tick).x} y1={src(l, tick).y} x2={tgt(l, tick).x} y2={tgt(l, tick).y} stroke="#9aa5ae" stroke-opacity="0.7" stroke-width={1 + (l.weight / maxW) * 5} marker-end="url(#arrow)" data-tip={`${src(l, 0).id} → ${tgt(l, 0).id}: ${l.weight}×`} />
      {/if}
    {/each}
    {#each ns as n}
      <g transform="translate({nx(n, tick)},{ny(n, tick)})" style="cursor:grab" onpointerdown={(e) => down(e, n)} data-tip={`“${n.id}”: ${n.weight} link${n.weight === 1 ? '' : 's'}`} role="presentation">
        <circle r={4 + (n.weight / maxN) * 8} fill={BAR} stroke="#fff" stroke-width="1.5" />
        <text x={8 + (n.weight / maxN) * 8} y="0" class="lbl" dominant-baseline="central" style="paint-order:stroke;stroke:#f4f6f7;stroke-width:3px">{n.id}</text>
      </g>
    {/each}
</svg>
