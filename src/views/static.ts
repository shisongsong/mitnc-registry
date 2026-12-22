import { ui } from '../content/copy';
import type { Block, PageContext, StaticPage } from '../content/types';
import { html, raw, type SafeHtml } from '../lib/html';
import type { Lang } from '../lib/lang';
import { staticPageJsonLd } from '../lib/seo';
import { layout } from './layout';
import { switchLangHref } from './layout';

export interface StaticInput {
  page: StaticPage;
  lang: Lang;
  origin: string;
  path: string;
  search: string;
  ctx: PageContext;
}

function renderBlock(block: Block): SafeHtml {
  switch (block.t) {
    case 'h2':
      return html`<h2>${block.text}</h2>`;
    case 'p':
      return html`<p>${raw(block.html)}</p>`;
    case 'ul':
      return html`<ul>${block.items.map((item) => html`<li>${raw(item)}</li>`)}</ul>`;
    case 'ol':
      return html`<ol>${block.items.map((item) => html`<li>${raw(item)}</li>`)}</ol>`;
    case 'code':
      return html`<pre class="code-pre">${block.text}</pre>`;
    case 'note':
      return html`<div class="note">${raw(block.html)}</div>`;
    case 'table':
      return html`<div class="table-wrap"><table class="tbl">
        <thead><tr>${block.head.map((cell) => html`<th>${raw(cell)}</th>`)}</tr></thead>
        <tbody>${block.rows.map((row) => html`<tr>${row.map((cell) => html`<td>${raw(cell)}</td>`)}</tr>`)}</tbody>
      </table></div>`;
  }
}

export function renderStaticPage(input: StaticInput): SafeHtml {
  const c = ui[input.lang];
  const { page, lang } = input;
  const body = html`<article class="article">
    <div class="wrap">
      <nav class="crumb" aria-label="Breadcrumb">
        <a href="/${lang === 'zh' ? '?lang=zh' : ''}">${c.content.backHome}</a>
        <span class="crumb-sep">/</span>
        <span class="mono">${page.path}</span>
      </nav>
      <div class="notice">
        <p class="notice-tag mono"><span class="notice-mark">MITNC</span><span class="notice-path">${page.path}</span></p>
        <h1 class="article-title">${page.title}</h1>
        <p class="article-lede">${page.lede}</p>
        ${page.key === 'why' ? html`<p class="article-meta mono">${c.content.updated}: 2026-12-21</p>` : ''}
        <div class="prose">${page.blocks.map(renderBlock)}</div>
      </div>
    </div>
  </article>`;

  return layout(
    {
      lang,
      title: `${page.title} — ${c.meta.siteName}`,
      description: page.lede.slice(0, 180),
      origin: input.origin,
      path: input.path,
      search: input.search,
      ctx: input.ctx,
      bodyClass: 'page-article',
      jsonLd: staticPageJsonLd(input.origin, page, input.path, lang),
    },
    body,
  );
}

export { switchLangHref };
