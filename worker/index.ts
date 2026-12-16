/**
 * TextMiner Lab's only server code: two small read-only helpers that the browser
 * cannot do itself because of CORS.
 *
 *   GET /api/fetch?url=…    main text of one public web page
 *   GET /api/youtube?url=…  comments on a YouTube video (official Data API)
 *
 * Copyright and fairness rules built in:
 *   - robots.txt is checked before any page is fetched (for our user agent and "*")
 *   - only public http(s) pages; no private/internal addresses, no logins
 *   - one page per request, max 3 MB, 10 s timeout
 *   - nothing is stored or cached; the text goes straight back to the visitor
 *   - a simple per-visitor rate limit
 */
const BASE = '/textminer/';

export interface Env {
  ASSETS: Fetcher;
  /** Optional. Without it the YouTube helper explains how to add one. */
  YOUTUBE_API_KEY?: string;
}

const UA = 'TextMinerLabBot/1.0 (educational text analysis; one page on request; respects robots.txt)';
const BOT = 'textminerlabbot';
const MAX_BYTES = 3 * 1024 * 1024;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

/* ---- rate limit: 30 requests / 10 minutes per IP, per worker instance ---- */
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 600_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 30;
}

/* ---- address checks ---- */
function publicUrl(raw: string | null): URL | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  if (u.port && !['80', '443'].includes(u.port)) return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h.includes('.') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost') || h === 'localhost') return null;
  // IPv4 literals in private, loopback, link-local or reserved ranges
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224) return null;
  }
  if (h.includes(':')) return null; // no IPv6 literals
  return u;
}

/* ---- robots.txt (RFC 9309, longest-match rule, Allow wins ties) ---- */
async function robotsAllows(u: URL): Promise<boolean> {
  let txt = '';
  try {
    const r = await fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(5000) });
    if (r.status >= 400 && r.status < 500) return true; // no robots.txt: allowed
    if (!r.ok) return false; // server error: be careful
    txt = (await r.text()).slice(0, 500_000);
  } catch {
    return false;
  }
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const line of txt.split(/\r?\n/)) {
    const l = line.replace(/#.*/, '').trim();
    const i = l.indexOf(':');
    if (i < 0) continue;
    const key = l.slice(0, i).trim().toLowerCase(), val = l.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else if ((key === 'allow' || key === 'disallow') && cur) {
      lastWasAgent = false;
      if (val || key === 'allow') cur.rules.push({ allow: key === 'allow', path: val });
    } else lastWasAgent = false;
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && BOT.includes(a)));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const path = u.pathname + u.search;
  let best: { allow: boolean; len: number } | null = null;
  for (const r of rules) {
    if (!r.path) continue;
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(path)) {
      const len = r.path.length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
    }
  }
  return best ? best.allow : true;
}

/* ---- main-text extraction with HTMLRewriter ---- */
async function extract(res: Response): Promise<{ title: string; text: string; noai: boolean }> {
  let title = '';
  let inTitle = false;
  let noai = false;
  const blocks: { text: string; main: boolean }[] = [];
  let buf = '';
  let depthSkip = 0;
  let depthMain = 0;
  const flush = () => { const t = buf.replace(/\s+/g, ' ').trim(); if (t.length > 1) blocks.push({ text: t, main: depthMain > 0 }); buf = ''; };
  const skip = { element(el: Element) { depthSkip++; el.onEndTag(() => { depthSkip--; }); } };
  const blockEl = { element(el: Element) { flush(); el.onEndTag(flush); } };
  const rewritten = new HTMLRewriter()
    .on('title', { element(el) { inTitle = true; el.onEndTag(() => { inTitle = false; }); }, text(t) { if (inTitle) title += t.text; } })
    .on('meta[name="robots"]', { element(el) { const c = (el.getAttribute('content') || '').toLowerCase(); if (/noindex|noai|none/.test(c)) noai = true; } })
    .on('head, script, style, noscript, nav, footer, header, aside, form, svg, iframe, button, select, template, [role="navigation"], [aria-hidden="true"]', skip)
    .on('main, article, [role="main"]', { element(el) { depthMain++; el.onEndTag(() => { depthMain--; }); } })
    .on('p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th, pre, figcaption, dd, dt', blockEl)
    .on('*', { text(t) { if (depthSkip === 0) buf += t.text; } })
    .transform(res);
  await rewritten.text();
  flush();
  // drop very short fragments (menus, buttons) and exact duplicates
  // prefer the page's <main>/<article> when it has one
  const mainOnly = blocks.filter((b) => b.main);
  const use = mainOnly.reduce((a, b) => a + b.text.length, 0) > 200 ? mainOnly : blocks;
  const seen = new Set<string>();
  const text = use.map((b) => b.text).filter((b) => b.split(' ').length >= 4 && !seen.has(b) && seen.add(b)).join('\n\n');
  return { title: decode(title.trim()), text: decode(text), noai };
}
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

async function handleFetch(req: Request): Promise<Response> {
  const target = publicUrl(new URL(req.url).searchParams.get('url'));
  if (!target) return json({ error: 'Please enter a full public web address starting with http:// or https://.' }, 400);
  if (!(await robotsAllows(target))) return json({ error: `${target.hostname} does not allow automated access to this page (robots.txt), so TextMiner Lab will not fetch it. You can copy the text yourself if the site's terms allow it.` }, 403);
  let res: Response;
  try {
    res = await fetch(target.toString(), { headers: { 'user-agent': UA, accept: 'text/html,text/plain;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(10_000) });
  } catch {
    return json({ error: 'The page did not respond in time.' }, 502);
  }
  const finalUrl = publicUrl(res.url) || target;
  if (res.status === 401 || res.status === 403 || res.status === 402) return json({ error: 'That page needs a login or subscription, so TextMiner Lab cannot read it.' }, 403);
  if (!res.ok) return json({ error: `The site answered with an error (${res.status}).` }, 502);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_BYTES) return json({ error: 'That page is too large (over 3 MB).' }, 413);
  const type = res.headers.get('content-type') || '';
  if (type.includes('text/plain')) {
    const text = (await res.text()).slice(0, MAX_BYTES);
    return json({ url: finalUrl.toString(), title: finalUrl.pathname.split('/').pop() || finalUrl.hostname, text, words: text.split(/\s+/).filter(Boolean).length });
  }
  if (!type.includes('html')) return json({ error: `TextMiner Lab reads web pages and plain text only (this is ${type.split(';')[0] || 'an unknown type'}). For PDFs, download the file and use the Files tab.` }, 415);
  const out = await extract(res);
  if (out.noai) return json({ error: 'This page asks not to be indexed or mined (robots meta tag), so TextMiner Lab will not use it.' }, 403);
  if (!out.text) return json({ error: 'No readable text was found on that page (it may be built with JavaScript).' }, 422);
  return json({ url: finalUrl.toString(), title: out.title || finalUrl.hostname, text: out.text, words: out.text.split(/\s+/).length });
}

/* ---- YouTube comments via the official Data API ---- */
function videoId(raw: string | null) {
  if (!raw) return null;
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12);
    if (/(^|\.)youtube\.com$/.test(u.hostname)) return u.searchParams.get('v') || u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1] || null;
  } catch { /* fallthrough */ }
  return null;
}

async function handleYoutube(req: Request, env: Env): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const id = videoId(params.get('url'));
  if (!id) return json({ error: 'That does not look like a YouTube video link.' }, 400);
  if (!env.YOUTUBE_API_KEY) return json({ error: 'YouTube comments are not switched on yet on this site (the site owner needs to add a free YouTube Data API key).' }, 501);
  const max = Math.min(1000, Math.max(20, Number(params.get('max')) || 200));
  const key = encodeURIComponent(env.YOUTUBE_API_KEY);
  const v = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${key}`).then((r) => r.json() as Promise<{ items?: { snippet: { title: string } }[] }>);
  const title = v.items?.[0]?.snippet.title;
  if (!title) return json({ error: 'Video not found, or it is private.' }, 404);
  const comments: { id: string; author: string; text: string; likes: number }[] = [];
  let page = '';
  while (comments.length < max) {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${id}&maxResults=100&order=relevance&textFormat=plainText&key=${key}${page ? `&pageToken=${page}` : ''}`);
    const d = (await r.json()) as { items?: { id: string; snippet: { topLevelComment: { snippet: { authorDisplayName: string; textOriginal: string; likeCount: number } } } }[]; nextPageToken?: string; error?: { message: string } };
    if (!r.ok) return json({ error: d.error?.message?.includes('disabled comments') ? 'Comments are turned off for this video.' : `YouTube API error: ${d.error?.message || r.status}` }, 502);
    for (const it of d.items || []) { const s = it.snippet.topLevelComment.snippet; comments.push({ id: it.id, author: s.authorDisplayName, text: s.textOriginal, likes: s.likeCount }); }
    if (!d.nextPageToken) break;
    page = d.nextPageToken;
  }
  return json({ url: `https://www.youtube.com/watch?v=${id}`, title, comments: comments.slice(0, max) });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // The app lives under /textminer/ so it can also be served from
    // amirrezakalantari.dev/textminer/ (that site forwards those requests here).
    if (url.pathname === '/' || url.pathname === BASE.slice(0, -1)) {
      return Response.redirect(new URL(BASE + url.search, url).toString(), 301);
    }
    const path = url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length - 1) : url.pathname;
    if (path.startsWith('/api/')) {
      if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
      if (limited(req.headers.get('cf-connecting-ip') || 'anon')) return json({ error: 'Too many requests. Please wait a few minutes.' }, 429);
      if (path === '/api/fetch') return handleFetch(req);
      if (path === '/api/youtube') return handleYoutube(req, env);
      return json({ error: 'Not found' }, 404);
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
