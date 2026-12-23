import { Hono, type Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { AppConfig } from './config';
import { getStaticPage } from './content/pages';
import { STATIC_PAGES, type PageContext, type StaticPageKey } from './content/types';
import { renderBadgeSvg } from './lib/badge';
import { renderCardSvg } from './lib/card-svg';
import type { Checker } from './lib/checker';
import { parseInput, parseResultId } from './lib/ids';
import { buildRegistryIndex, searchDetected, type RegistryIndex } from './lib/index-data';
import { parseLang, type Lang } from './lib/lang';
import { buildAtomFeed } from './lib/feed';
import { INDEXNOW_KEY } from './lib/indexnow';
import { buildLlmsTxt } from './lib/llms';
import { buildRegistryCsv, buildRegistryJson, buildResultModel } from './lib/present';
import { findEntry, type SiteEntry } from './lib/registry';
import { OG_PNG_BASE64 } from './lib/og-data';
import { GOOGLE_SITE_VERIFICATION_BODY, GOOGLE_SITE_VERIFICATION_FILE } from './lib/site-verification';
import { operatorRobotsTxt } from './lib/robots';
import { buildSitemapXml } from './lib/sitemap';
import { SITE_CLAIM_CONTENT, TDMREP_CONTENT } from './lib/mitnc-files';
import type { RegistryStoreLike } from './lib/registry-store';
import { renderBlocked, renderNotFound, renderSuppressed } from './views/error';
import { renderDetected } from './views/detected';
import { renderHome } from './views/home';
import { renderResult } from './views/result';
import { renderStaticPage } from './views/static';

export interface AppDeps {
  config: AppConfig;
  store: RegistryStoreLike;
  checker: Checker;
  /** Node runtime: render share-card PNGs in-process with resvg. */
  renderPng?: (svg: string) => Uint8Array | Buffer | Promise<Uint8Array | Buffer>;
  /** Worker runtime: read pre-rendered PNGs (free-plan Workers cannot run resvg). */
  pngStore?: { get(id: string): Promise<Uint8Array | null> };
  /** Worker runtime: derived index.json in R2 for fast list/search pages. */
  indexStore?: { get(): Promise<string | null> };
}

const ANTHROPIC_UA_RE = /ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent/i;

function searchOf(c: Context): string {
  return new URL(c.req.url).search;
}

function clientKey(c: Context): string | undefined {
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  const remote = env?.incoming?.socket?.remoteAddress;
  const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  // Trust X-Forwarded-For only when the TCP peer is a local reverse proxy;
  // direct clients cannot pick their own rate-limit bucket.
  const remoteIsLocal = !remote || remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  return (remoteIsLocal ? forwarded || remote : remote) || c.req.header('cf-connecting-ip') || c.req.header('x-real-ip') || undefined;
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function jsonWithCors(c: Context, data: unknown, status: number = 200, cache = 'public, max-age=60'): Response {
  c.header('access-control-allow-origin', '*');
  c.header('cache-control', cache);
  return c.json(data as object, status as 200);
}

export function createApp(deps: AppDeps): Hono {
  const { config, store, checker } = deps;
  const origin = config.origin.replace(/\/+$/, '');
  const app = new Hono();

  const ctx = (): PageContext => ({
    origin,
    siteRepoUrl: config.siteRepoUrl,
    signingPublicKeyPem: config.signingPublicKeyPem,
  });

  function resolveLang(c: Context): Lang {
    const fromQuery = parseLang(c.req.query('lang'));
    const fromCookie = parseLang(getCookie(c, 'lang'));
    const lang = fromQuery ?? fromCookie ?? 'en';
    if (fromQuery && fromQuery !== fromCookie) {
      setCookie(c, 'lang', fromQuery, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'Lax' });
    }
    return lang;
  }

  // Security / opt-out headers on every response.
  app.use('*', async (c, next) => {
    await next();
    c.header('TDM-Reservation', '1');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  });

  // This site practises what it preaches: refuse Anthropic products, but keep
  // robots.txt and /.well-known/ readable so the opt-out can be read.
  app.use('*', async (c, next) => {
    const ua = c.req.header('user-agent') ?? '';
    if (ANTHROPIC_UA_RE.test(ua)) {
      const path = c.req.path;
      const readable = path === '/robots.txt' || path.startsWith('/.well-known/');
      if (!readable) {
        const lang = resolveLang(c);
        const body = renderBlocked({ lang, origin, path, search: searchOf(c), ctx: ctx() });
        c.header('cache-control', 'no-store');
        return c.html(body.value, 403);
      }
    }
    await next();
  });

  app.get('/', async (c) => {
    const lang = resolveLang(c);
    const reg = await store.load();
    const body = renderHome({
      lang,
      origin,
      reg,
      path: '/',
      search: searchOf(c),
      ctx: ctx(),
      errorCode: c.req.query('e') ?? null,
      prefill: (c.req.query('q') ?? '').slice(0, 300),
    });
    return c.html(body.value);
  });

  app.get('/check', (c) => {
    const raw = c.req.query('url') ?? '';
    const lang = parseLang(c.req.query('lang')) ?? parseLang(getCookie(c, 'lang')) ?? 'en';
    const langQuery = lang === 'zh' ? '?lang=zh' : '';
    const parsed = parseInput(raw);
    if (parsed.kind === 'repo' || parsed.kind === 'site') {
      return c.redirect(`/t/${parsed.id}${langQuery}`, 302);
    }
    const params = new URLSearchParams();
    params.set('e', parsed.kind === 'invalid' ? parsed.reason : 'unsupported');
    const trimmed = raw.trim();
    if (trimmed) params.set('q', trimmed.slice(0, 300));
    if (lang === 'zh') params.set('lang', 'zh');
    return c.redirect(`/?${params.toString()}#url`, 302);
  });

  app.get('/t/*', async (c) => {
    let rest = c.req.path.slice('/t/'.length);
    let wantsJson = false;
    if (rest.endsWith('.json')) {
      wantsJson = true;
      rest = rest.slice(0, -'.json'.length);
    }
    const accept = c.req.header('accept') ?? '';
    if (!wantsJson && accept.includes('application/json') && !accept.includes('text/html')) wantsJson = true;

    const parsed = parseResultId(rest);
    if (!parsed) {
      if (wantsJson) return jsonWithCors(c, { error: 'not_found', message: 'Invalid result id. Use github.com/<owner>/<repo> or a hostname.' }, 404, 'no-store');
      const lang = resolveLang(c);
      return c.html(renderNotFound({ lang, origin, path: c.req.path, search: searchOf(c), ctx: ctx() }).value, 404);
    }

    const lang = resolveLang(c);
    const outcome = await checker.check(parsed.kind, parsed.id, clientKey(c));

    if (outcome.type === 'suppressed') {
      if (wantsJson) return jsonWithCors(c, { id: parsed.id, state: 'suppressed', listed: false }, 200, 'no-store');
      return c.html(renderSuppressed({ lang, origin, path: c.req.path, search: searchOf(c), ctx: ctx() }).value, 200);
    }

    if (outcome.type === 'resolved') {
      const reg = await store.load();
      const parent = findEntry(reg, outcome.parentId);
      if (!parent) {
        if (wantsJson) return jsonWithCors(c, { error: 'not_found', resolved_to: outcome.parentId }, 404, 'no-store');
        return c.html(renderNotFound({ lang, origin, path: c.req.path, search: searchOf(c), ctx: ctx() }).value, 404);
      }
      if (wantsJson) {
        const model = buildResultModel({ entry: parent, reg, origin, lang, resolvedFrom: parsed.id });
        return jsonWithCors(c, model.json);
      }
      const params = new URLSearchParams();
      if (lang === 'zh') params.set('lang', 'zh');
      params.set('fork', '1');
      return c.redirect(`/t/${parent.id}?${params.toString()}`, 302);
    }

    const reg = await store.load();
    const entry = outcome.entry;
    const model = buildResultModel({ entry, reg, origin, lang });

    if (wantsJson) {
      const payload = { ...model.json };
      if (c.req.query('fork') === '1') payload.resolved_from_note = 'fork';
      return jsonWithCors(c, payload);
    }

    const body = renderResult({
      model,
      lang,
      origin,
      ctx: ctx(),
      path: `/t/${entry.id}`,
      search: searchOf(c),
      forkFrom: c.req.query('fork') === '1' ? '1' : undefined,
    });
    return c.html(body.value);
  });

  app.get('/badge/*', async (c) => {
    let rest = c.req.path.slice('/badge/'.length);
    if (!rest.endsWith('.svg')) return c.text('Not found', 404);
    rest = rest.slice(0, -'.svg'.length);
    const parsed = parseResultId(rest);
    if (!parsed) return c.text('Not found', 404);
    const reg = await store.load();
    const entry = findEntry(reg, parsed.id);
    const svg = entry ? renderBadgeSvg(entry) : null;
    if (!svg) return c.text('Not found', 404);
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=300');
    return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' });
  });

  const cardCache = new Map<string, Buffer>();
  app.get('/card/*', async (c) => {
    let rest = c.req.path.slice('/card/'.length);
    let ext: 'png' | 'svg' = 'png';
    if (rest.endsWith('.svg')) {
      ext = 'svg';
      rest = rest.slice(0, -4);
    } else if (rest.endsWith('.png')) {
      rest = rest.slice(0, -4);
    } else {
      return c.text('Not found', 404);
    }
    const parsed = parseResultId(rest);
    if (!parsed) return c.text('Not found', 404);
    const reg = await store.load();
    const entry = findEntry(reg, parsed.id);
    const svg = entry ? renderCardSvg(entry, origin) : null;
    if (!svg) return c.text('Not found', 404);
    c.header('cache-control', 'public, max-age=300');
    if (ext === 'svg') return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' });
    try {
      if (deps.pngStore) {
        const stored = await deps.pngStore.get(entry!.id);
        if (stored) return c.body(new Uint8Array(stored), 200, { 'content-type': 'image/png' });
        // Not pre-rendered yet (free-tier Worker): fall back to the SVG card.
        return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' });
      }
      const renderPng = deps.renderPng;
      if (!renderPng) return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' });
      const probedFlag = entry!.kind === 'site' ? ((entry as SiteEntry).hosts[0]?.probed ? 'p' : 'd') : '';
      const key = `${entry!.id}:${entry!.number}:${entry!.claimed_at ?? ''}:${probedFlag}`;
      let png = cardCache.get(key);
      if (!png) {
        png = Buffer.from(await renderPng(svg));
        if (cardCache.size > 300) cardCache.clear();
        cardCache.set(key, png);
      }
      return c.body(new Uint8Array(png), 200, { 'content-type': 'image/png' });
    } catch {
      return c.body(svg, 200, { 'content-type': 'image/svg+xml; charset=utf-8' });
    }
  });

  app.get('/registry.json', async (c) => {
    const reg = await store.load();
    return jsonWithCors(c, buildRegistryJson(reg, origin));
  });

  app.get('/registry.csv', async (c) => {
    const reg = await store.load();
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=60');
    return c.body(buildRegistryCsv(reg, origin), 200, { 'content-type': 'text/csv; charset=utf-8' });
  });

  app.get('/changes.json', async (c) => {
    const reg = await store.load();
    return jsonWithCors(c, { generated_at: reg.updated_at, origin, changes: [...reg.changes].reverse() });
  });

  app.get('/snapshots/*', async (c) => {
    const file = c.req.path.slice('/snapshots/'.length);
    const snap = await store.readSnapshot(file);
    if (!snap) return c.text('Not found', 404);
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=300');
    return c.body(snap.body, 200, { 'content-type': snap.contentType });
  });

  app.get('/robots.txt', (c) => {
    c.header('cache-control', 'public, max-age=300');
    return c.text(operatorRobotsTxt(`${origin}/sitemap.xml`), 200, { 'content-type': 'text/plain; charset=utf-8' });
  });

  app.get('/sitemap.xml', async (c) => {
    const reg = await store.load();
    c.header('cache-control', 'public, max-age=300');
    return c.body(buildSitemapXml(origin, reg), 200, { 'content-type': 'application/xml; charset=utf-8' });
  });

  app.get('/.well-known/tdmrep.json', (c) => {
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=300');
    return c.body(TDMREP_CONTENT + '\n', 200, { 'content-type': 'application/json; charset=utf-8' });
  });

  // Static proof that this host is claimed in the registry (see /t/lets.openanthropic.com).
  app.get('/.well-known/mitnc-site.json', (c) => {
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=300');
    return c.body(SITE_CLAIM_CONTENT + '\n', 200, { 'content-type': 'application/json; charset=utf-8' });
  });

  app.get('/llms.txt', async (c) => {
    const reg = await store.load();
    c.header('cache-control', 'public, max-age=60');
    return c.text(buildLlmsTxt(origin, reg), 200, { 'content-type': 'text/plain; charset=utf-8' });
  });

  app.get('/feed.xml', async (c) => {
    const reg = await store.load();
    c.header('cache-control', 'public, max-age=60');
    return c.body(buildAtomFeed(origin, reg), 200, { 'content-type': 'application/atom+xml; charset=utf-8' });
  });

  app.get(`/${INDEXNOW_KEY}.txt`, (c) => {
    c.header('cache-control', 'public, max-age=3600');
    return c.text(INDEXNOW_KEY, 200, { 'content-type': 'text/plain; charset=utf-8' });
  });

  app.get(`/${GOOGLE_SITE_VERIFICATION_FILE}.html`, (c) => {
    c.header('cache-control', 'public, max-age=300');
    return c.text(GOOGLE_SITE_VERIFICATION_BODY, 200, { 'content-type': 'text/html; charset=utf-8' });
  });

  app.get('/og.png', (c) => {
    c.header('access-control-allow-origin', '*');
    c.header('cache-control', 'public, max-age=86400');
    return c.body(base64ToBytes(OG_PNG_BASE64), 200, { 'content-type': 'image/png' });
  });

  let indexCache: { raw: string; index: RegistryIndex } | null = null;
  async function loadIndex(): Promise<RegistryIndex> {
    if (deps.indexStore) {
      try {
        const raw = await deps.indexStore.get();
        if (raw) {
          if (indexCache && indexCache.raw === raw) return indexCache.index;
          const index = JSON.parse(raw) as RegistryIndex;
          if (index && index.version === 1 && Array.isArray(index.entries)) {
            indexCache = { raw, index };
            return index;
          }
        }
      } catch {
        // fall through to building from the canonical registry
      }
    }
    return buildRegistryIndex(await store.load());
  }

  function detectedQuery(c: Context) {
    const url = new URL(c.req.url);
    return {
      q: url.searchParams.get('q'),
      page: url.searchParams.get('page'),
      per: url.searchParams.get('per'),
      sort: url.searchParams.get('sort'),
    };
  }

  app.get('/detected', async (c) => {
    const lang = resolveLang(c);
    const index = await loadIndex();
    const result = searchDetected(index, detectedQuery(c));
    const body = renderDetected({ lang, origin, path: '/detected', search: searchOf(c), ctx: ctx(), index, result });
    return c.html(body.value);
  });

  app.get('/detected.json', async (c) => {
    const index = await loadIndex();
    const result = searchDetected(index, detectedQuery(c));
    return jsonWithCors(c, {
      generated_at: index.updated_at,
      query: result.q,
      sort: result.sort,
      page: result.page,
      per_page: result.per_page,
      total: result.total,
      total_pages: result.total_pages,
      counts: index.counts,
      entries: result.entries.map((entry) => ({
        ...entry,
        claimed: entry.listing === 'claimed',
        result_page: `${origin}/t/${entry.id}`,
      })),
    });
  });

  for (const page of STATIC_PAGES) {
    app.get(page.path, (c) => {
      const lang = resolveLang(c);
      const key: StaticPageKey = page.key;
      const content = getStaticPage(lang, key, ctx());
      if (!content) return c.text('Not found', 404);
      const body = renderStaticPage({ page: content, lang, origin, path: page.path, search: searchOf(c), ctx: ctx() });
      return c.html(body.value);
    });
  }

  app.get('/healthz', (c) => c.json({ ok: true }));

  app.notFound((c) => {
    const accept = c.req.header('accept') ?? '';
    if (c.req.path.endsWith('.json') || (accept.includes('application/json') && !accept.includes('text/html'))) {
      return jsonWithCors(c, { error: 'not_found' }, 404, 'no-store');
    }
    const lang = resolveLang(c);
    const body = renderNotFound({ lang, origin, path: c.req.path, search: searchOf(c), ctx: ctx() });
    return c.html(body.value, 404);
  });

  app.onError((err, c) => {
    console.error('[error]', err);
    if (c.req.path.endsWith('.json')) {
      return jsonWithCors(c, { error: 'internal_error' }, 500, 'no-store');
    }
    return c.text('Internal error', 500);
  });

  return app;
}

