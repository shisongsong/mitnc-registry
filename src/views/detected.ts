import { ui } from '../content/copy';
import type { PageContext } from '../content/types';
import { html, type SafeHtml } from '../lib/html';
import type { DetectedResult, IndexEntry, RegistryIndex } from '../lib/index-data';
import type { Lang } from '../lib/lang';
import { detectedJsonLd } from '../lib/seo';
import { layout } from './layout';

export interface DetectedInput {
  lang: Lang;
  origin: string;
  path: string;
  search: string;
  ctx: PageContext;
  index: RegistryIndex;
  result: DetectedResult;
}

function starLabel(value: number): string {
  if (value >= 100_000) return '100k+';
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
}

function detectedHref(lang: Lang, q: string, page: number): string {
  const params = new URLSearchParams();
  if (lang === 'zh') params.set('lang', 'zh');
  if (q) params.set('q', q);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/detected?${query}` : '/detected';
}

export function renderDetected(input: DetectedInput): SafeHtml {
  const { lang, origin, index, result } = input;
  const c = ui[lang];
  const t = c.detectedPage;
  const lq = lang === 'zh' ? '?lang=zh' : '';
  const chips = c.result.stateChip;
  const stateLabel = (entry: IndexEntry) => chips[entry.state as keyof typeof chips] ?? String(entry.state);

  const rows = result.entries.map((entry) => {
    const tone =
      entry.state === 'mitnc_detected' || entry.state === 'declared_detected'
        ? 'st-probed'
        : entry.state === 'other_license' || entry.state === 'permissive' || entry.state === 'open'
          ? 'st-declared'
          : 'st-partial';
    const license = entry.kind === 'repo' ? (entry.license ?? '—') : '—';
    const stars = entry.kind === 'repo' && entry.stars != null ? starLabel(entry.stars) : '—';
    return html`<a class="detected-row" href="/t/${entry.id}${lq}">
      <span class="d-repo mono">${entry.id}</span>
      <span class="d-license mono">${license}</span>
      <span class="d-stars mono">${stars}</span>
      <span class="d-state ${tone}">${stateLabel(entry)}</span>
    </a>`;
  });

  const searchForm = html`<form class="detect-form" action="/detected" method="get" role="search">
    ${lang === 'zh' ? html`<input type="hidden" name="lang" value="zh">` : ''}
    <label class="sr-only" for="detect-q">${t.searchLabel}</label>
    <input id="detect-q" type="search" name="q" value="${result.q}" placeholder="${t.searchPlaceholder}" autocomplete="off" spellcheck="false">
    <button class="btn btn-primary btn-small" type="submit">${t.searchButton}</button>
    ${result.q ? html`<a class="detect-clear" href="/detected${lq}">${t.clear}</a>` : ''}
  </form>`;

  const pager =
    result.total_pages > 1
      ? html`<nav class="pager" aria-label="Pagination">
          ${result.page > 1
            ? html`<a rel="prev" href="${detectedHref(lang, result.q, result.page - 1)}">${t.prev}</a>`
            : html`<span class="pager-off">${t.prev}</span>`}
          <span class="pager-info">${t.pageInfo.replace('{page}', String(result.page)).replace('{pages}', String(result.total_pages))}</span>
          ${result.page < result.total_pages
            ? html`<a rel="next" href="${detectedHref(lang, result.q, result.page + 1)}">${t.next}</a>`
            : html`<span class="pager-off">${t.next}</span>`}
        </nav>`
      : null;

  const body = html`<div class="detected">
  <div class="wrap">
    <p class="kicker">${t.kicker}</p>
    <h1 class="detected-title">${t.title}</h1>
    <p class="detected-lede">${t.lede}</p>
    <p class="fineprint detected-note">${t.note}</p>
    ${searchForm}
    <p class="detect-summary">${t.totalLabel.replace('{n}', String(result.total))}</p>
    ${result.entries.length > 0
      ? html`<section class="detected-section" aria-label="${t.title}">
          <div class="detected-head" aria-hidden="true">
            <span>${t.colRepo}</span>
            <span>${t.colLicense}</span>
            <span>${t.colStars}</span>
            <span>${t.colState}</span>
          </div>
          <div class="detected-list">${rows}</div>
          ${pager}
        </section>`
      : html`<p class="empty">${result.q ? t.noResults.replace('{q}', result.q) : t.empty}</p>`}
    <p class="detected-back"><a href="/${lq}">${c.result.back}</a></p>
  </div>
</div>`;

  return layout(
    {
      lang,
      title: `${t.title} — ${c.meta.siteName}`,
      description: t.lede,
      origin,
      path: input.path,
      search: input.search,
      ctx: input.ctx,
      noindex: result.q.length > 0,
      bodyClass: 'page-detected',
      jsonLd: detectedJsonLd(origin, index, lang),
    },
    body,
  );
}
