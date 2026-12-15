<script lang="ts">
  import { app } from '../state.svelte';
  import { pipelineCode } from '../engine/pipeline';
  import { tick } from 'svelte';

  let out = $derived(pipelineCode(app.codeLang, app.steps, app.source));
  let lines = $derived(out.code.replace(/\n+$/, '').split('\n'));
  let range = $derived(out.ranges.find((r) => r.uid === app.selected));
  let copied = $state(false);
  let box: HTMLElement;

  $effect(() => {
    void range; void app.codeLang;
    tick().then(() => {
      const el = box?.querySelector('.hl');
      if (el && box) box.scrollTo({ top: (el as HTMLElement).offsetTop - 40, behavior: 'smooth' });
    });
  });

  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const KW_R = /\b(library|function|if|else|for|in|TRUE|FALSE|NULL|NA)\b/g;
  const KW_PY = /\b(import|from|as|def|return|for|in|if|else|lambda|True|False|None|print)\b/g;
  function highlight(line: string, lang: 'r' | 'py') {
    // split off a trailing comment (not inside a string)
    let inStr: string | null = null, cut = -1;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inStr) { if (c === '\\') i++; else if (c === inStr) inStr = null; }
      else if (c === '"' || c === "'") inStr = c;
      else if (c === '#') { cut = i; break; }
    }
    const code = cut >= 0 ? line.slice(0, cut) : line;
    const comment = cut >= 0 ? line.slice(cut) : '';
    const parts = code.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g);
    const html = parts.map((p, i) => (i % 2 ? `<span class="s">${esc(p)}</span>` : esc(p).replace(lang === 'r' ? KW_R : KW_PY, '<span class="k">$1</span>').replace(/(\|&gt;|&lt;-|\+$)/g, '<span class="o">$1</span>'))).join('');
    return html + (comment ? `<span class="c">${esc(comment)}</span>` : '');
  }

  async function copy() {
    try { await navigator.clipboard.writeText(out.code); copied = true; setTimeout(() => (copied = false), 1500); } catch { /* ignore */ }
  }
  function download() {
    const blob = new Blob([out.code], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = app.codeLang === 'r' ? 'textminer-lab-pipeline.R' : 'textminer_lab_pipeline.py';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
</script>

<section class="code" aria-labelledby="code-h">
  <div class="bar">
    <h2 id="code-h">Code</h2>
    <div class="seg" role="tablist" aria-label="Language">
      <button type="button" role="tab" aria-selected={app.codeLang === 'r'} onclick={() => (app.codeLang = 'r')}>R</button>
      <button type="button" role="tab" aria-selected={app.codeLang === 'py'} onclick={() => (app.codeLang = 'py')}>Python</button>
    </div>
    <span class="grow"></span>
    <button class="btn small dark" type="button" onclick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
    <button class="btn small dark" type="button" onclick={download}>Download {app.codeLang === 'r' ? '.R' : '.py'}</button>
  </div>
  <p class="hint">The whole pipeline as one script. The highlighted lines belong to the step you are looking at.</p>
  <pre bind:this={box}><code>{#each lines as l, i}<span class="line" class:hl={range && i + 1 >= range.start && i + 1 <= range.end}><span class="ln">{i + 1}</span>{@html highlight(l, app.codeLang) || ' '}
</span>{/each}</code></pre>
</section>

<style>
  .code { background: var(--code-bg); color: var(--code-ink); border-radius: 12px; display: flex; flex-direction: column; min-height: 0; height: 100%; overflow: hidden; }
  .bar { display: flex; align-items: center; gap: 0.5rem; padding: 0.6rem 0.8rem 0.3rem; flex-wrap: wrap; }
  h2 { font-size: 1rem; color: #fff; }
  .grow { flex: 1; }
  .seg { display: inline-flex; background: #ffffff14; border-radius: 7px; padding: 2px; }
  .seg button { all: unset; cursor: pointer; padding: 0.2rem 0.7rem; border-radius: 5px; font-size: 0.85rem; color: #b9c7d2; }
  .seg button[aria-selected='true'] { background: var(--gold); color: #1d1600; font-weight: 700; }
  .seg button:focus-visible { outline: 2px solid var(--gold); }
  .btn.dark { background: #ffffff10; color: #e8eef3; border-color: #ffffff25; }
  .btn.dark:hover { background: #ffffff22; }
  .hint { margin: 0 0.8rem 0.4rem; font-size: 0.78rem; color: #93a4b2; }
  pre { margin: 0; overflow: auto; flex: 1; font-family: var(--mono); font-size: 0.78rem; line-height: 1.55; padding: 0.4rem 0 1rem; tab-size: 2; }
  .line { display: block; padding: 0 0.8rem 0 0; white-space: pre; border-left: 3px solid transparent; }
  .line.hl { background: #f4b74018; border-left-color: var(--gold); }
  .ln { display: inline-block; width: 2.6rem; padding-right: 0.8rem; text-align: right; color: #536776; user-select: none; }
  :global(.code .s) { color: #a5d6a7; }
  :global(.code .k) { color: #f4b740; }
  :global(.code .c) { color: #7f93a3; font-style: italic; }
  :global(.code .o) { color: #81d4fa; }
</style>
