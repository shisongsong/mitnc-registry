import { ui } from '../content/copy';
import type { PageContext } from '../content/types';
import { html, type SafeHtml } from '../lib/html';
import type { Lang } from '../lib/lang';
import { licenseKindLabel } from '../lib/license';
import type { RegistryFile, RepoEntry, SiteEntry } from '../lib/registry';
import { detectedJsonLd } from '../lib/seo';
import { deriveRepoState, deriveSiteState } from '../lib/states';
import { layout } from './layout';

export interface DetectedInput {
  lang: Lang;
  origin: string;
  reg: RegistryFile;
  path: string;
  search: string;
  ctx: PageContext;
}

function starLabel(value: number): string {
  if (value >= 100_000) return '100k+';
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
}

export function renderDetected(input: DetectedInput): SafeHtml {
  const { lang, origin, reg } = input;
  const c = ui[lang];
  const t = c.detectedPage;
  const lq = lang === 'zh' ? '?lang=zh' : '';

  const repos = reg.entries
    .filter((e): e is RepoEntry => e.kind === 'repo' && e.listing !== 'claimed')
    .sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id));
  const sites = reg.entries
    .filter((e): e is SiteEntry => e.kind === 'site' && e.listing !== 'claimed')
    .sort((a, b) => a.id.localeCompare(b.id));

  const repoRows = repos.map((e) => {
    const st = deriveRepoState(e, reg).state;
    const license = e.readable ? (e.license_kind === 'mitnc' ? 'MITNC-1.0' : licenseKindLabel(e.license_kind)) : '—';
    const tone = st === 'mitnc_detected' ? 'st-probed' : st === 'other_license' || st === 'permissive' ? 'st-declared' : 'st-partial';
    return html`<a class="detected-row" href="/t/${e.id}${lq}">
      <span class="d-repo mono">${e.id}</span>
      <span class="d-license mono">${license}</span>
      <span class="d-stars mono">${e.readable ? starLabel(e.stars) : '—'}</span>
      <span class="d-state ${tone}">${c.result.stateChip[st]}</span>
    </a>`;
  });

  const siteRows = sites.map((e) => {
    const st = deriveSiteState(e).state;
    const signal = st === 'declared_detected' ? t.siteDeclared : st === 'open' ? t.siteOpen : '';
    const tone = st === 'declared_detected' ? 'st-probed' : 'st-declared';
    return html`<a class="detected-row detected-row-site" href="/t/${e.id}${lq}">
      <span class="d-repo mono">${e.id}</span>
      <span class="d-license mono">${signal}</span>
      <span class="d-stars mono">—</span>
      <span class="d-state ${tone}">${c.result.stateChip[st]}</span>
    </a>`;
  });

  const body = html`<div class="detected">
  <div class="wrap">
    <p class="kicker">${t.kicker}</p>
    <h1 class="detected-title">${t.title}</h1>
    <p class="detected-lede">${t.lede}</p>
    <p class="fineprint detected-note">${t.note}</p>
    ${repos.length > 0
      ? html`<section class="detected-section" aria-label="${t.title}">
          <div class="detected-head" aria-hidden="true">
            <span>${t.colRepo}</span>
            <span>${t.colLicense}</span>
            <span>${t.colStars}</span>
            <span>${t.colState}</span>
          </div>
          <div class="detected-list">${repoRows}</div>
        </section>`
      : html`<p class="empty">${t.empty}</p>`}
    ${sites.length > 0
      ? html`<section class="detected-section">
          <h2 class="detected-h2">${t.sitesTitle}</h2>
          <div class="detected-list">${siteRows}</div>
        </section>`
      : ''}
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
      bodyClass: 'page-detected',
      jsonLd: detectedJsonLd(origin, reg, lang),
    },
    body,
  );
}
