import { ui } from '../content/copy';
import type { PageContext } from '../content/types';
import { html, type SafeHtml } from '../lib/html';
import type { Lang } from '../lib/lang';
import { claimedRepos, claimedSites, computeCounts, type RegistryFile } from '../lib/registry';
import { homeJsonLd } from '../lib/seo';
import { deriveSiteState } from '../lib/states';
import { layout } from './layout';
import { fmtDate } from './ui';

const FORM_ERRORS = new Set(['empty', 'unsupported', 'bad_host', 'other_forge']);

export interface HomeInput {
  lang: Lang;
  origin: string;
  reg: RegistryFile;
  path: string;
  search: string;
  ctx: PageContext;
  errorCode?: string | null;
  prefill?: string;
}

export function renderHome(input: HomeInput): SafeHtml {
  const c = ui[input.lang];
  const h = c.home;
  const base = input.origin.replace(/\/+$/, '');
  const lq = input.lang === 'zh' ? '?lang=zh' : '';
  const counts = computeCounts(input.reg);
  const repos = claimedRepos(input.reg);
  const sites = claimedSites(input.reg);
  const errorCode = input.errorCode && FORM_ERRORS.has(input.errorCode) ? (input.errorCode as keyof typeof h.errors) : null;

  const tickerChanges = input.reg.changes
    .filter((ch) => ch.type === 'claimed' && ch.number != null)
    .slice(-16)
    .reverse();
  const tickerInner =
    tickerChanges.length > 0
      ? tickerChanges.map(
          (ch) =>
            html`<span class="ticker-item"><b>No. ${ch.number}</b> ${ch.id} <time>${fmtDate(ch.at)}</time></span><span class="ticker-sep" aria-hidden="true">·</span>`,
        )
      : [0, 1, 2, 3].map(() => html`<span class="ticker-item ticker-empty">${h.tickerEmpty}</span>`);

  const countsBlock = html`<div class="counts" aria-label="Registry counts">
    <div class="count">
      <span class="count-num">${counts.repos}</span>
      <span class="count-label">${h.counts.projects}</span>
      <span class="count-sub">${h.counts.projectsSub}</span>
    </div>
    <div class="count count-sm">
      <span class="count-num">${counts.maintainers}</span>
      <span class="count-label">${h.counts.maintainers}</span>
    </div>
    <div class="count">
      <span class="count-num">${counts.sites}</span>
      <span class="count-label">${h.counts.sites}</span>
      <span class="count-sub">${h.counts.sitesSub}</span>
    </div>
    <div class="count count-sm">
      <span class="count-num">${counts.probed}</span>
      <span class="count-label">${h.counts.probed}</span>
    </div>
  </div>`;

  const formBlock = html`<form class="check-form" action="/check" method="get" role="search" novalidate>
    ${input.lang === 'zh' ? html`<input type="hidden" name="lang" value="zh">` : ''}
    <label class="sr-only" for="url">${h.formLabel}</label>
    <div class="check-row">
      <input
        id="url"
        name="url"
        type="text"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="${h.placeholder}"
        value="${input.prefill ?? ''}"
        aria-describedby="check-hint"
        ${errorCode ? html`aria-invalid="true"` : ''}
      >
      <button class="btn btn-primary check-btn" type="submit">${h.button}</button>
    </div>
    ${errorCode ? html`<p class="form-error" role="alert">${h.errors[errorCode]}</p>` : ''}
    <p class="check-hint" id="check-hint">${h.hint}</p>
  </form>`;

  const repoRows = repos.map(
    (e) => html`<a class="ledger-row" href="/t/${e.id}${lq}">
      <span class="no">No. ${e.number}</span>
      <span class="repo mono">${e.owner}/<b>${e.name}</b></span>
      <span class="who">${e.claim ? html`<span class="at">@</span>${e.claim.login}` : '—'}</span>
      <span class="when mono">${fmtDate(e.claimed_at)}</span>
    </a>`,
  );

  const siteRows = sites.map((e) => {
    const st = deriveSiteState(e);
    const status = st.state === 'claimed_probed' ? h.siteProbed : st.state === 'partial' ? h.sitePartial : h.siteDeclared;
    const tone = st.state === 'claimed_probed' ? 'st-probed' : st.state === 'partial' ? 'st-partial' : 'st-declared';
    return html`<a class="ledger-row ledger-row-site" href="/t/${e.id}${lq}">
      <span class="no">No. ${e.number}</span>
      <span class="repo mono">${e.id}</span>
      <span class="status ${tone}">${status}</span>
      <span class="when mono">${fmtDate(e.claimed_at)}</span>
    </a>`;
  });

  const gateCard = html`<aside class="gate-card" aria-hidden="true">
    <div class="gate-top"><span>Access log</span><span class="gate-led"></span></div>
    <div class="gate-row"><span>User-agent</span><code>ClaudeBot/1.0</code></div>
    <div class="gate-verdict"><b>403</b><span>Forbidden</span></div>
    <div class="gate-row"><span>User-agent</span><code>Mozilla/5.0</code></div>
    <div class="gate-ok"><b>200</b><span>OK · humans pass</span></div>
    <div class="gate-foot">MITNC registry · probe result</div>
  </aside>`;

  const body = html`<section class="hero">
  <div class="wrap">
    <div class="hero-head">
      <div class="hero-copy">
        <p class="kicker">${h.kicker}</p>
        <h1 class="hero-title"><span class="hero-a">${h.h1a}</span><span class="hero-b">${h.h1b}</span></h1>
        <p class="hero-lede">${h.lede}</p>
      </div>
      ${gateCard}
    </div>
    ${countsBlock}
    ${formBlock}
  </div>
</section>
<div class="ticker" aria-label="${h.tickerLabel}">
  <div class="ticker-track">${tickerInner}<span class="ticker-clone" aria-hidden="true">${tickerInner}</span></div>
</div>
<section class="section" id="signatories">
  <div class="wrap">
    <div class="section-head">
      <h2>${h.rosterTitle}</h2>
      <p class="section-note">${h.rosterNote}</p>
    </div>
    ${
      repos.length > 0
        ? html`<div class="ledger">
            <div class="ledger-head" aria-hidden="true">
              <span class="no">${h.colNo}</span>
              <span class="repo">${h.colRepo}</span>
              <span class="who">${h.colWho}</span>
              <span class="when">${h.colWhen}</span>
            </div>
            ${repoRows}
          </div>`
        : html`<p class="empty">${h.rosterEmpty}</p>`
    }
    ${counts.detected > 0 ? html`<p class="fineprint">${h.detectedNote.replace('{n}', String(counts.detected))} <a class="detected-link" href="/detected${lq}">${h.detectedLink}</a></p>` : ''}
  </div>
</section>
<section class="section section-sites" id="sites">
  <div class="wrap">
    <div class="section-head">
      <h2>${h.sitesTitle}</h2>
      <p class="section-note">${h.sitesNote}</p>
    </div>
    ${sites.length > 0 ? html`<div class="ledger ledger-sites">${siteRows}</div>` : html`<p class="empty">${h.sitesEmpty}</p>`}
  </div>
</section>
<section class="how" id="how">
  <div class="wrap">
    <div class="section-head section-head-dark">
      <h2>${h.howTitle}</h2>
    </div>
    <ol class="how-grid">
      ${h.howSteps.map(
        (step, i) => html`<li class="how-step">
          <span class="step-no">0${i + 1}</span>
          <h3>${step.title}</h3>
          <p>${step.text}</p>
        </li>`,
      )}
    </ol>
  </div>
</section>`;

  return layout(
    {
      lang: input.lang,
      title: `${c.meta.siteName} — ${c.meta.tagline}`,
      description: h.lede,
      origin: input.origin,
      path: input.path,
      search: input.search,
      ctx: input.ctx,
      bodyClass: 'page-home',
      jsonLd: homeJsonLd(input.origin, input.reg, input.lang),
    },
    body,
  );
}
