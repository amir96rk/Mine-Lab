// Clustering helpers used by the topic-model modules: HDBSCAN, k-means, PCA.
import { rng } from './text';

export function euclid(a: ArrayLike<number>, b: ArrayLike<number>) {
  let s = 0;
  for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s);
}

/**
 * HDBSCAN (Campello et al. 2013), following the reference `hdbscan` Python
 * library: mutual-reachability MST → single-linkage tree → condensed tree →
 * excess-of-mass cluster selection. O(n²) memory-free Prim, fine for a few
 * thousand points. Returns a label per point; -1 is noise.
 */
export function hdbscan(points: number[][], minClusterSize: number, minSamples = minClusterSize): number[] {
  const n = points.length;
  if (n === 0) return [];
  const mcs = Math.max(2, minClusterSize);
  if (n < mcs) return new Array(n).fill(-1);
  const k = Math.min(Math.max(1, minSamples), n - 1);

  // core distance = distance to k-th nearest neighbour
  const core = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const d: number[] = [];
    for (let j = 0; j < n; j++) if (j !== i) d.push(euclid(points[i], points[j]));
    d.sort((a, b) => a - b);
    core[i] = d[k - 1];
  }
  const mr = (i: number, j: number) => Math.max(core[i], core[j], euclid(points[i], points[j]));

  // Prim's MST on the mutual-reachability graph
  const inTree = new Uint8Array(n);
  const best = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const edges: [number, number, number][] = [];
  let cur = 0;
  inTree[0] = 1;
  for (let step = 1; step < n; step++) {
    let next = -1, nd = Infinity;
    for (let j = 0; j < n; j++) {
      if (inTree[j]) continue;
      const d = mr(cur, j);
      if (d < best[j]) { best[j] = d; from[j] = cur; }
      if (best[j] < nd) { nd = best[j]; next = j; }
    }
    inTree[next] = 1;
    edges.push([from[next], next, nd]);
    cur = next;
  }
  edges.sort((a, b) => a[2] - b[2]);

  // single-linkage tree with union-find; internal nodes are n..2n-2
  const parent = new Int32Array(2 * n - 1).map((_, i) => i);
  const find = (x: number) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const left = new Int32Array(2 * n - 1).fill(-1), right = new Int32Array(2 * n - 1).fill(-1);
  const size = new Int32Array(2 * n - 1).fill(1), dist = new Float64Array(2 * n - 1);
  let node = n;
  for (const [a, b, d] of edges) {
    const ra = find(a), rb = find(b);
    left[node] = ra; right[node] = rb; dist[node] = d; size[node] = size[ra] + size[rb];
    parent[ra] = node; parent[rb] = node;
    node++;
  }
  const root = node - 1;

  const leaves = (x: number): number[] => {
    const out: number[] = [], st = [x];
    while (st.length) { const y = st.pop()!; if (y < n) out.push(y); else st.push(left[y], right[y]); }
    return out;
  };

  // condense
  const cParent: number[] = [-1], birth: number[] = [0], stab: number[] = [0];
  const ptCluster = new Int32Array(n).fill(0);
  const stack: [number, number][] = [[root, 0]];
  while (stack.length) {
    const [x, cid] = stack.pop()!;
    if (x < n) { ptCluster[x] = cid; stab[cid] += 0; continue; }
    const lam = dist[x] > 0 ? 1 / dist[x] : 1e12;
    const a = left[x], b = right[x];
    if (size[a] >= mcs && size[b] >= mcs) {
      stab[cid] += (lam - birth[cid]) * size[x];
      for (const c of [a, b]) {
        const id = cParent.length;
        cParent.push(cid); birth.push(lam); stab.push(0);
        stack.push([c, id]);
      }
    } else {
      for (const c of [a, b]) {
        if (size[c] < mcs) {
          for (const p of leaves(c)) { ptCluster[p] = cid; stab[cid] += lam - birth[cid]; }
        } else stack.push([c, cid]);
      }
    }
  }

  // excess of mass selection (bottom-up; children always have larger ids)
  const m = cParent.length;
  const children: number[][] = Array.from({ length: m }, () => []);
  for (let c = 1; c < m; c++) children[cParent[c]].push(c);
  const selected = new Uint8Array(m), bestStab = new Float64Array(m);
  const deselect = (c: number) => { for (const ch of children[c]) { selected[ch] = 0; deselect(ch); } };
  for (let c = m - 1; c >= 1; c--) {
    const sum = children[c].reduce((s, ch) => s + bestStab[ch], 0);
    if (children[c].length === 0 || stab[c] >= sum) { selected[c] = 1; bestStab[c] = stab[c]; deselect(c); }
    else bestStab[c] = sum;
  }
  const sel = [...selected.keys()].filter((c) => selected[c]);
  if (sel.length === 0) return new Array(n).fill(0);
  const labelOf = new Map(sel.map((c, i) => [c, i]));
  return [...ptCluster].map((c) => {
    let x = c;
    while (x > 0 && !selected[x]) x = cParent[x];
    return x > 0 ? labelOf.get(x)! : -1;
  });
}

/** k-means++ with a fixed seed. */
export function kmeans(points: ArrayLike<number>[], k: number, seed = 42, iters = 100): number[] {
  const n = points.length;
  const rand = rng(seed);
  const dim = points[0]?.length || 0;
  const cents: number[][] = [Array.from(points[Math.floor(rand() * n)])];
  while (cents.length < Math.min(k, n)) {
    const d = points.map((p) => Math.min(...cents.map((c) => euclid(p, c) ** 2)));
    const tot = d.reduce((a, b) => a + b, 0);
    let r = rand() * tot, i = 0;
    while (i < n - 1 && (r -= d[i]) > 0) i++;
    cents.push(Array.from(points[i]));
  }
  let labels = new Array(n).fill(0);
  for (let it = 0; it < iters; it++) {
    const next = points.map((p) => { let bi = 0, bd = Infinity; cents.forEach((c, j) => { const dd = euclid(p, c); if (dd < bd) { bd = dd; bi = j; } }); return bi; });
    const changed = next.some((l, i) => l !== labels[i]);
    labels = next;
    for (let j = 0; j < cents.length; j++) {
      const mem = points.filter((_, i) => labels[i] === j);
      if (!mem.length) continue;
      for (let d = 0; d < dim; d++) cents[j][d] = mem.reduce((a, p) => a + p[d], 0) / mem.length;
    }
    if (!changed && it > 0) break;
  }
  return labels;
}

/** First `k` principal components by power iteration (for 2-D scatter plots). */
export function pca(X: ArrayLike<number>[], k = 2, seed = 1): number[][] {
  const n = X.length, d = X[0]?.length || 0;
  const mean = new Float64Array(d);
  for (const x of X) for (let j = 0; j < d; j++) mean[j] += x[j] / n;
  const C = X.map((x) => Float64Array.from({ length: d }, (_, j) => x[j] - mean[j]));
  const rand = rng(seed);
  const comps: Float64Array[] = [];
  for (let c = 0; c < k; c++) {
    let v = Float64Array.from({ length: d }, () => rand() - 0.5);
    for (let it = 0; it < 100; it++) {
      const s = C.map((x) => x.reduce((a, xi, j) => a + xi * v[j], 0));
      const w = new Float64Array(d);
      C.forEach((x, i) => { for (let j = 0; j < d; j++) w[j] += x[j] * s[i]; });
      for (const u of comps) { const dot = w.reduce((a, wi, j) => a + wi * u[j], 0); for (let j = 0; j < d; j++) w[j] -= dot * u[j]; }
      const nn = Math.sqrt(w.reduce((a, b) => a + b * b, 0)) || 1;
      v = w.map((x) => x / nn);
    }
    comps.push(v);
  }
  return C.map((x) => comps.map((u) => x.reduce((a, xi, j) => a + xi * u[j], 0)));
}
