import { ui } from '../content/copy';
import type { PageContext } from '../content/types';
import { html, type SafeHtml } from '../lib/html';
import type { Lang } from '../lib/lang';
import { layout } from './layout';

export interface ErrorInput {
  lang: Lang;
  origin: string;
  path: string;
  search: string;
  ctx: PageContext;
}

export function renderNotFound(input: ErrorInput): SafeHtml {
  const c = ui[input.lang];
  const body = html`<div class="result">
    <div class="wrap">
      <header class="result-head">
        <div class="state-line"><span class="chip chip-ghost">404</span></div>
        <h1 class="article-title">${c.error404.title}</h1>
        <p class="fact">${c.error404.text}</p>
        <p class="action-buttons"><a class="btn btn-primary" href="/${input.lang === 'zh' ? '?lang=zh' : ''}">${c.error404.back}</a></p>
      </header>
    </div>
  </div>`;
  return layout(
    {
      lang: input.lang,
      title: `404 — ${c.meta.siteName}`,
      description: c.error404.text,
      origin: input.origin,
      path: input.path,
      search: input.search,
      noindex: true,
      ctx: input.ctx,
      bodyClass: 'page-error',
    },
    body,
  );
}

export function renderSuppressed(input: ErrorInput): SafeHtml {
  const c = ui[input.lang];
  const body = html`<div class="result">
    <div class="wrap">
      <header class="result-head">
        <div class="state-line"><span class="chip chip-ghost">${c.suppressed.title}</span></div>
        <h1 class="article-title">${c.suppressed.title}</h1>
        <p class="fact">${c.suppressed.text}</p>
        <p class="action-buttons"><a class="btn btn-primary" href="/${input.lang === 'zh' ? '?lang=zh' : ''}">${c.suppressed.back}</a></p>
      </header>
    </div>
  </div>`;
  return layout(
    {
      lang: input.lang,
      title: `${c.suppressed.title} — ${c.meta.siteName}`,
      description: c.suppressed.text,
      origin: input.origin,
      path: input.path,
      search: input.search,
      noindex: true,
      ctx: input.ctx,
      bodyClass: 'page-error',
    },
    body,
  );
}

export function renderBlocked(input: ErrorInput): SafeHtml {
  const c = ui[input.lang];
  const b = c.errorBlocked;
  const body = html`<div class="blocked">
    <div class="wrap">
      <p class="kicker">${b.kicker}</p>
      <h1 class="blocked-title">${b.title}</h1>
      <p class="blocked-text">${b.text}</p>
      <pre class="code-pre blocked-code">User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: Claude-Agent
Disallow: /

User-agent: __usage_ai-training
Disallow: /</pre>
      <p class="fineprint">${b.note}</p>
      <p class="action-buttons"><a class="btn btn-primary" href="/why${input.lang === 'zh' ? '?lang=zh' : ''}">${b.why}</a></p>
    </div>
  </div>`;
  return layout(
    {
      lang: input.lang,
      title: `403 — ${c.meta.siteName}`,
      description: b.text,
      origin: input.origin,
      path: input.path,
      search: input.search,
      noindex: true,
      ctx: input.ctx,
      bodyClass: 'page-blocked',
    },
    body,
  );
}
