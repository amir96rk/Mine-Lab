<script lang="ts">
  import { app, setDocs } from '../state.svelte';
  import { SAMPLES } from '../engine/samples';
  import { parseCsv } from '../engine/text';
  import type { Doc } from '../engine/types';

  type Tab = 'sample' | 'paste' | 'files' | 'web' | 'youtube';
  let tab = $state<Tab>('sample');
  let sampleKey = $state(SAMPLES[0].key);
  let pasted = $state('');
  let splitBy = $state<'blank' | 'line' | 'one'>('blank');
  let msg = $state('');
  let busy = $state(false);
  let showDocs = $state(false);
  let csv = $state<{ name: string; rows: string[][] } | null>(null);
  let csvText = $state(0);
  let csvDoc = $state(-1);
  let url = $state('');
  let yt = $state('');
  let ytMax = $state(200);
  let agreed = $state(false);

  let words = $derived(app.docs.reduce((a, d) => a + (d.text.match(/\S+/g)?.length || 0), 0));
  const sample = $derived(SAMPLES.find((s) => s.key === sampleKey)!);

  function loadSample() { setDocs(sample.docs.map((d) => ({ ...d })), { kind: 'sample', label: sample.label }); msg = ''; }

  function usePasted() {
    const parts = splitBy === 'one' ? [pasted] : pasted.split(splitBy === 'blank' ? /\n\s*\n/ : /\r?\n/);
    const docs = parts.map((t) => t.trim()).filter(Boolean).map((text, i) => ({ id: `doc_${i + 1}`, title: `Text ${i + 1}`, text }));
    if (!docs.length) { msg = 'Paste some text first.'; return; }
    setDocs(docs, { kind: 'paste', label: `${docs.length} pasted text${docs.length === 1 ? '' : 's'}` });
    msg = `Loaded ${docs.length} document${docs.length === 1 ? '' : 's'}.`;
  }

  async function pdfText(f: File) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    const pdf = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
    let out = '';
    for (let i = 1; i <= Math.min(pdf.numPages, 300); i++) {
      const page = await pdf.getPage(i);
      const c = await page.getTextContent();
      out += c.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join('') + '\n\n';
    }
    return out;
  }

  async function onFiles(e: Event) {
    const files = [...((e.currentTarget as HTMLInputElement).files || [])];
    (e.currentTarget as HTMLInputElement).value = '';
    busy = true; msg = '';
    const docs: Doc[] = [];
    try {
      for (const f of files) {
        if (f.size > 25 * 1024 * 1024) { msg += `${f.name} is over 25 MB and was skipped. `; continue; }
        if (/\.csv$/i.test(f.name)) {
          const rows = parseCsv(await f.text());
          if (rows.length < 2) { msg += `${f.name} has no rows. `; continue; }
          csv = { name: f.name, rows };
          const named = rows[0].findIndex((h) => /^(text|content|body|review|comment|tweet)s?$/i.test(h.trim()));
          csvText = named >= 0 ? named : rows[0].map((_, i) => rows.slice(1, 50).reduce((a, r) => a + (r[i] || '').length, 0)).reduce((bi, v, i, arr) => (v > arr[bi] ? i : bi), 0);
          csvDoc = -1;
          continue;
        }
        const text = /\.pdf$/i.test(f.name) ? await pdfText(f) : await f.text();
        docs.push({ id: `doc_${docs.length + 1}`, title: f.name.replace(/\.(txt|md|pdf)$/i, ''), text });
      }
      if (docs.length) { setDocs(docs, { kind: 'files', label: `${docs.length} file${docs.length === 1 ? '' : 's'}` }); msg += `Loaded ${docs.length} file${docs.length === 1 ? '' : 's'}.`; }
    } catch (err) {
      msg = `Could not read the file: ${err instanceof Error ? err.message : err}`;
    } finally { busy = false; }
  }

  function applyCsv() {
    if (!csv) return;
    const [head, ...rows] = csv.rows;
    let docs: Doc[];
    if (csvDoc < 0) {
      docs = rows.slice(0, 5000).map((r, i) => ({ id: `row_${i + 1}`, title: `Row ${i + 1}`, text: r[csvText] || '' }));
    } else {
      const g = new Map<string, string[]>();
      for (const r of rows) { const k = (r[csvDoc] || '(blank)').trim(); (g.get(k) || g.set(k, []).get(k)!).push(r[csvText] || ''); }
      docs = [...g].map(([k, ts], i) => ({ id: `group_${i + 1}`, title: `${head[csvDoc]}: ${k}`, text: ts.join('\n') }));
    }
    setDocs(docs, { kind: 'csv', label: csv.name });
    msg = `Loaded ${docs.length.toLocaleString('en-US')} documents from ${csv.name}${csvDoc < 0 && rows.length > 5000 ? ' (first 5,000 rows)' : ''}.`;
    csv = null;
  }

  async function fetchWeb() {
    busy = true; msg = '';
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/fetch?url=${encodeURIComponent(url.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      setDocs([{ id: 'page_1', title: data.title || data.url, text: data.text, source: data.url }], { kind: 'web', label: data.url });
      msg = `Loaded “${data.title}” (${data.words.toLocaleString('en-US')} words) from ${new URL(data.url).hostname}.`;
    } catch (err) {
      msg = `Could not load the page: ${err instanceof Error ? err.message : err}`;
    } finally { busy = false; }
  }

  async function fetchYoutube() {
    busy = true; msg = '';
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/youtube?url=${encodeURIComponent(yt.trim())}&max=${ytMax}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      setDocs(data.comments.map((c: { id: string; author: string; text: string; likes: number }, i: number) => ({ id: c.id, title: `Comment ${i + 1} (${c.likes} likes)`, text: c.text, source: data.url })), { kind: 'youtube', label: `Comments on “${data.title}”` });
      msg = `Loaded ${data.comments.length} comments on “${data.title}”.`;
    } catch (err) {
      msg = `Could not load comments: ${err instanceof Error ? err.message : err}`;
    } finally { busy = false; }
  }
</script>

<section class="panel card" aria-labelledby="src-h">
  <div class="head">
    <h2 id="src-h"><span class="n">1</span> Texts</h2>
    <button type="button" class="btn ghost small" aria-expanded={showDocs} onclick={() => (showDocs = !showDocs)}>{app.docs.length} doc{app.docs.length === 1 ? '' : 's'} · {words.toLocaleString('en-US')} words {showDocs ? '▴' : '▾'}</button>
  </div>
  <p class="muted small current">Using: {app.source.label}</p>

  {#if showDocs}
    <ol class="doclist">
      {#each app.docs as d, i (d.id)}
        <li>
          <details>
            <summary><span>{d.title}</span><span class="muted small">{(d.text.match(/\S+/g)?.length || 0).toLocaleString('en-US')} words</span></summary>
            <textarea rows="5" value={d.text} oninput={(e) => { app.docs[i].text = e.currentTarget.value; }} onchange={() => setDocs(app.docs, app.source)} aria-label="Text of {d.title}"></textarea>
            {#if d.source}<p class="muted small">Source: <a href={d.source} rel="noopener noreferrer" target="_blank">{d.source}</a></p>{/if}
            <button class="btn small" type="button" onclick={() => setDocs(app.docs.filter((x) => x.id !== d.id), app.source)}>Remove</button>
          </details>
        </li>
      {/each}
    </ol>
  {/if}

  <div class="tabs" role="tablist" aria-label="Where the text comes from">
    {#each [['sample', 'Samples'], ['paste', 'Paste'], ['files', 'Files'], ['web', 'Website'], ['youtube', 'YouTube']] as [k, l]}
      <button type="button" role="tab" aria-selected={tab === k} onclick={() => (tab = k as Tab)}>{l}</button>
    {/each}
  </div>

  <div class="tabpanel" role="tabpanel">
    {#if tab === 'sample'}
      <select bind:value={sampleKey} aria-label="Sample corpus">{#each SAMPLES as s}<option value={s.key}>{s.label}</option>{/each}</select>
      <p class="muted small">{sample.note}</p>
      <button class="btn primary small" type="button" onclick={loadSample}>Use this sample</button>
    {:else if tab === 'paste'}
      <textarea rows="6" bind:value={pasted} placeholder="Paste any text: articles, reviews, survey answers, a transcript…" aria-label="Text to analyse"></textarea>
      <div class="row">
        <label class="small">Split into documents at
          <select bind:value={splitBy} style="width:auto"><option value="blank">blank lines</option><option value="line">every line</option><option value="one">nowhere (one document)</option></select>
        </label>
        <button class="btn primary small" type="button" onclick={usePasted}>Use this text</button>
      </div>
    {:else if tab === 'files'}
      <label class="btn">Choose .txt, .md, .pdf or .csv files<input type="file" multiple accept=".txt,.md,.pdf,.csv,text/plain,text/csv,application/pdf" class="visually-hidden" onchange={onFiles} /></label>
      <p class="muted small">Each text or PDF file becomes one document. For a CSV you choose the text column. Files are read in your browser and never uploaded.</p>
      {#if csv}
        <div class="csv">
          <p class="small"><b>{csv.name}</b>: {(csv.rows.length - 1).toLocaleString('en-US')} rows</p>
          <label class="small">Text column <select bind:value={csvText}>{#each csv.rows[0] as h, i}<option value={i}>{h || `column ${i + 1}`}</option>{/each}</select></label>
          <label class="small">One document per <select bind:value={csvDoc}><option value={-1}>row</option>{#each csv.rows[0] as h, i}<option value={i}>value of “{h || `column ${i + 1}`}”</option>{/each}</select></label>
          <button class="btn primary small" type="button" onclick={applyCsv}>Load</button>
        </div>
      {/if}
    {:else if tab === 'web'}
      <input type="url" bind:value={url} placeholder="https://…" aria-label="Web page address" />
      <label class="small agree"><input type="checkbox" bind:checked={agreed} /> I will use this page's text only for my own analysis and learning.</label>
      <button class="btn primary small" type="button" disabled={!agreed || !/^https?:\/\//.test(url.trim()) || busy} onclick={fetchWeb}>{busy ? 'Loading…' : 'Get the text'}</button>
      <details class="small policy"><summary>How TextMiner Lab respects copyright</summary>
        <ul>
          <li>It reads only the main text of one public page, and only if the site's <code>robots.txt</code> allows it.</li>
          <li>Nothing is stored. The text lives in your browser tab until you close it, and the analysis runs there.</li>
          <li>Pages behind logins or paywalls are not fetched. Results show the source link.</li>
          <li>Text and data mining for research and teaching is allowed in many countries, but republishing the text is not. Check the site's terms.</li>
        </ul>
      </details>
    {:else if tab === 'youtube'}
      <input type="url" bind:value={yt} placeholder="https://www.youtube.com/watch?v=…" aria-label="YouTube video address" />
      <div class="row">
        <label class="small">Up to <input type="number" bind:value={ytMax} min="20" max="1000" step="20" style="width:5rem" /> comments</label>
        <button class="btn primary small" type="button" disabled={!/youtu\.?be/.test(yt) || busy} onclick={fetchYoutube}>{busy ? 'Loading…' : 'Get comments'}</button>
      </div>
      <p class="muted small">Comments come from YouTube's official Data API, the way YouTube allows apps to read them.</p>
      <details class="small policy"><summary>Want the video's transcript instead?</summary>
        <p>YouTube only lets apps download captions of videos you own, so TextMiner Lab cannot fetch other people's transcripts. You can copy one yourself: under the video, open <b>…more</b> → <b>Show transcript</b>, click the ⋮ menu → <b>Toggle timestamps</b>, select the text, and paste it in the <b>Paste</b> tab.</p>
      </details>
    {/if}
    {#if msg}<p class="note small" role="status">{msg}</p>{/if}
  </div>
</section>

<style>
  .panel { padding: 0.9rem 1rem 1rem; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
  h2 { font-size: 1.05rem; display: flex; align-items: center; gap: 0.5rem; }
  .n { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--ink); color: #fff; font-size: 0.8rem; }
  .current { margin: 0.2rem 0 0.6rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tabs { display: flex; gap: 0.15rem; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .tabs button { all: unset; cursor: pointer; padding: 0.35rem 0.6rem; font-size: 0.85rem; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; }
  .tabs button[aria-selected='true'] { color: var(--ink); font-weight: 600; border-color: var(--accent); }
  .tabs button:focus-visible { outline: 3px solid var(--gold); }
  .tabpanel { padding-top: 0.6rem; display: grid; gap: 0.5rem; }
  .row { display: flex; gap: 0.5rem; align-items: center; justify-content: space-between; flex-wrap: wrap; }
  .csv { display: grid; gap: 0.4rem; padding: 0.5rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--bg-soft); }
  .agree { display: flex; gap: 0.4rem; align-items: flex-start; }
  .policy summary { cursor: pointer; color: var(--accent); }
  .policy ul { padding-left: 1.1rem; margin: 0.3rem 0; }
  .doclist { list-style: none; padding: 0; margin: 0 0 0.6rem; max-height: 18rem; overflow: auto; display: grid; gap: 0.25rem; }
  .doclist summary { cursor: pointer; display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.85rem; padding: 0.25rem 0.4rem; background: var(--bg-soft); border-radius: 6px; }
  .doclist details[open] { display: grid; gap: 0.3rem; }
  .btn.primary.small { justify-self: start; }
</style>
