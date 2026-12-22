import { ui, type UnknownErrorKey } from '../content/copy';
import type { PageContext } from '../content/types';
import { html, type SafeHtml } from '../lib/html';
import { parseInput } from '../lib/ids';
import type { Lang } from '../lib/lang';
import { CANONICAL_NORMALIZED_SHA256, licenseKindLabel } from '../lib/license';
import { githubBlobUrl, type ResultModel } from '../lib/present';
import { primaryHost, type RepoEntry, type SiteEntry } from '../lib/registry';
import { ANTHROPIC_ROBOTS_TOKENS } from '../lib/robots';
import { repoResultJsonLd, siteResultJsonLd } from '../lib/seo';
import type { RepoState, SiteState } from '../lib/states';
import { layout } from './layout';
import { fmtDate, fmtTime, shortHash } from './ui';

export interface ResultInput {
  model: ResultModel;
  lang: Lang;
  origin: string;
  ctx: PageContext;
  path: string;
  search: string;
  forkFrom?: string;
}

function safeErrorKey(code: string | undefined): UnknownErrorKey {
  if (code === 'not_found' || code === 'rate_limited' || code === 'scan_failed' || code === 'busy') return code;
  return 'scan_failed';
}

export function renderResult(input: ResultInput): SafeHtml {
  const { model, lang, origin, ctx } = input;
  const c = ui[lang];
  const r = c.result;
  const ev = r.evidence;
  const base = origin.replace(/\/+$/, '');
  const lq = lang === 'zh' ? '?lang=zh' : '';
  const e = model.entry;
  const errKey = safeErrorKey(e.error);

  function buildFact(): string {
    if (e.kind === 'repo') {
      const state = model.state as RepoState;
      if (state === 'unknown') return r.factError[errKey];
      if (state === 'fork_of_claimed') return r.fact.fork_of_claimed.replace('{parent}', model.parentId ?? '');
      if (state === 'permissive' || state === 'other_license') return r.fact[state].replace('{license}', licenseKindLabel(e.license_kind));
      return r.fact[state];
    }
    const state = model.state as SiteState;
    if (state === 'unknown') {
      if (e.error) return r.factError[errKey];
      return r.fact.unknown;
    }
    if (state === 'partial') {
      return r.fact.partial
        .replace('{n}', String(model.unverifiedHosts?.length ?? 0))
        .replace('{total}', String((e as SiteEntry).hosts.length));
    }
    return r.fact[state];
  }

  const fact = buildFact();
  const claimed = e.listing === 'claimed';
  const tone = claimed
    ? 'chip-claim'
    : model.state === 'unknown'
      ? 'chip-ghost'
      : model.state === 'mitnc_detected' || model.state === 'declared_detected' || model.state === 'partial'
        ? 'chip-detect'
        : 'chip-open';

  // ---- actions -------------------------------------------------------------
  const task = model.task;
  let primaryBtn: SafeHtml | null = null;
  let secondaryBtn: SafeHtml | null = null;
  if (model.action === 'copy_badge' && model.badge) {
    primaryBtn = html`<button class="btn btn-primary copy-btn" type="button" data-copy-target="#badge-md" data-label="${r.actionLabel.copy_badge}" data-copied="${r.copied}">${r.actionLabel.copy_badge}</button>`;
  } else if (model.action === 'go_parent' && model.parentId) {
    primaryBtn = html`<a class="btn btn-primary" href="/t/${model.parentId}${lq}">${r.actionLabel.go_parent}</a>`;
  } else if (model.action === 'complete_hosts') {
    primaryBtn = html`<a class="btn btn-primary" href="#hosts">${r.actionLabel.complete_hosts}</a>`;
  } else if (task) {
    if (task.kind === 'claim_repo' && task.new_file_url) {
      primaryBtn = html`<a class="btn btn-primary" href="${task.new_file_url}" rel="noopener">${r.claimOnGithub}</a>`;
      secondaryBtn = html`<button class="btn btn-ghost copy-btn" type="button" data-copy-target="#prompt-text" data-label="${r.copyPrompt}" data-copied="${r.copied}">${r.copyPrompt}</button>`;
    } else {
      primaryBtn = html`<button class="btn btn-primary copy-btn" type="button" data-copy-target="#prompt-text" data-label="${r.copyPrompt}" data-copied="${r.copied}">${r.copyPrompt}</button>`;
    }
  }

  const badgePreview = model.badge ? html`<img class="badge-preview" src="/badge/${e.id}.svg" alt="MITNC badge" height="28">` : null;

  let siteSuggestion: SafeHtml | null = null;
  if (e.kind === 'repo' && e.homepage) {
    const parsed = parseInput(e.homepage);
    if (parsed.kind === 'site') {
      siteSuggestion = html`<p class="site-suggest"><a href="/t/${parsed.id}${lq}">${r.viewSiteSuggestion.replace('{host}', parsed.id)}</a></p>`;
    }
  }

  const nextLabel =
    task || model.action === 'go_parent' || model.action === 'complete_hosts'
      ? html`<p class="next-label"><span>${r.nextStepTitle}</span> ${r.actionLabel[model.action]}</p>`
      : null;

  const actionPanel = html`<section class="action-panel" aria-label="${r.nextStepTitle}">
    ${badgePreview}
    ${nextLabel}
    <div class="action-buttons">${primaryBtn}${secondaryBtn}</div>
    ${task?.caution && task.preconditions[0] ? html`<p class="caution">${task.preconditions[0]}</p>` : ''}
    ${siteSuggestion}
  </section>`;

  // ---- task details --------------------------------------------------------
  const taskBlock = task
    ? html`<details class="fold">
          <summary>${r.manualTitle}</summary>
          <div class="fold-body">
            ${task.manual.map(
              (m) => html`<div class="manual-item">
                <h4>${m.label}</h4>
                ${m.text ? html`<p>${m.text}</p>` : ''}
                ${m.href
                  ? html`<p class="mono small"><a href="${m.href}" rel="noopener">${task.kind === 'claim_repo' ? r.openGithubFile : m.href}</a></p>`
                  : ''}
              </div>`,
            )}
            ${task.dns_record
              ? html`<p class="mono small dns-line">${task.dns_record.name} &nbsp; ${task.dns_record.type} &nbsp; "${task.dns_record.value}"</p>`
              : ''}
            <p class="fineprint">${task.post}</p>
          </div>
        </details>
        <details class="fold">
          <summary>${r.promptPreview}</summary>
          <pre class="prompt" id="prompt-text" tabindex="0">${task.prompt}</pre>
        </details>
        ${task.edge_snippets
          ? html`<details class="fold">
              <summary>${r.edgeTitle}</summary>
              <div class="fold-body">
                ${task.edge_snippets.map((s) => html`<h4 class="mono small">${s.label}</h4><pre class="code-pre">${s.code}</pre>`)}
              </div>
            </details>`
          : ''}`
    : null;

  // ---- evidence ------------------------------------------------------------
  function repoEvidenceBlock(entry: RepoEntry): SafeHtml {
    const rows: SafeHtml[] = [];
    const row = (label: string, value: unknown) => html`<div class="kv"><dt>${label}</dt><dd>${value}</dd></div>`;
    rows.push(row(ev.licenseKind, html`<strong>${licenseKindLabel(entry.license_kind)}</strong>`));
    rows.push(
      row(
        ev.licensePath,
        entry.license_path
          ? html`<a href="${githubBlobUrl(entry.owner, entry.name, entry.default_branch, entry.license_path)}" rel="noopener"><code>${entry.license_path}</code></a>`
          : html`<span class="muted">—</span>`,
      ),
    );
    if (entry.license_spdx) rows.push(row(ev.spdx, html`<code>${entry.license_spdx}</code>`));
    const matchText = entry.mitnc_status === 'exact' ? ev.matchExact : entry.mitnc_status === 'near' ? ev.matchNear : ev.matchNone;
    rows.push(row(ev.mitncMatch, entry.mitnc_status === 'exact' ? html`<strong>${matchText}</strong>` : html`<span>${matchText}</span>`));
    if (entry.mitnc_hash) {
      rows.push(row(ev.normalizedHash, html`<code class="hash">${entry.mitnc_hash}</code>`));
      rows.push(row(ev.canonicalHash, html`<code class="hash">${CANONICAL_NORMALIZED_SHA256}</code>`));
    }
    if (entry.claim) {
      const claimValue = html`<span class="claim-line"><b>@${entry.claim.login}</b> · <a href="https://github.com/${entry.owner}/${entry.name.replace(/[^A-Za-z0-9._-]/g, '')}/commit/${entry.claim.commit}" rel="noopener"><code>${entry.claim.commit.slice(0, 10)}</code></a> · ${entry.claim.permission} · ${fmtDate(entry.claim.committed_at ?? entry.claimed_at)}</span>`;
      rows.push(row(ev.claim, claimValue));
    } else if (entry.readable) {
      rows.push(row(ev.claim, html`<span class="muted">${ev.claimNone}</span>`));
    }
    if (entry.claim_note) rows.push(row(ev.claimNote, html`<code>${entry.claim_note}</code>`));
    if (entry.parent) rows.push(row(ev.parent, html`<a class="mono" href="/t/${entry.parent}${lq}">${entry.parent}</a>`));
    if (entry.homepage) rows.push(row(ev.homepage, html`<a href="${entry.homepage}" rel="noopener nofollow">${entry.homepage}</a>`));
    if (entry.archived) rows.push(row(ev.archivedYes, '✓'));
    rows.push(row(ev.lastChecked, html`<span class="mono">${fmtTime(entry.last_verified_at)}</span>`));
    rows.push(row(ev.firstSeen, html`<span class="mono">${fmtTime(entry.first_seen_at)}</span>`));
    return html`<div class="kv-list">${rows}</div>`;
  }

  function siteEvidenceBlock(entry: SiteEntry): SafeHtml {
    const blocks = entry.hosts.map((host, index) => {
      const rows: SafeHtml[] = [];
      const row = (label: string, value: unknown) => html`<div class="kv"><dt>${label}</dt><dd>${value}</dd></div>`;
      const ok = html`<span class="ok">✓</span>`;
      const dash = html`<span class="muted">—</span>`;

      const robotsValue =
        host.robots_status === 200
          ? html`<span class="ok">200 OK</span> · <a href="https://${host.host}/robots.txt" rel="noopener"><code>/robots.txt</code></a>`
          : host.robots_status === 404 || host.robots_status === 410
            ? html`<span class="muted">${ev.robotsNotFound}</span>`
            : host.robots_status === 401 || host.robots_status === 403
              ? html`<span class="warn">${ev.robotsBlocked.replace('{status}', String(host.robots_status))}</span>`
              : host.robots_status == null
                ? html`<span class="warn">${ev.robotsUnreadable}</span>`
                : html`<code>${host.robots_status}</code>`;
      rows.push(row(ev.robots, robotsValue));
      if (host.robots_status === 200) {
        rows.push(
          row(
            ev.tokens,
            html`<span class="tokens">${ANTHROPIC_ROBOTS_TOKENS.map(
              (token) =>
                html`<span class="tok ${host.token_blocks[token] ? 'tok-on' : 'tok-off'}"><span aria-hidden="true">${host.token_blocks[token] ? '✓' : '—'}</span> ${token}</span>`,
            )}</span>`,
          ),
        );
        rows.push(row(ev.sharedToken, host.shared_training_blocked ? ok : dash));
        if (host.content_signal) {
          rows.push(row(ev.contentSignal, html`<code>${Object.entries(host.content_signal).map(([k, v]) => `${k}=${v}`).join(', ')}</code>`));
        }
        if (host.robots_sha256) {
          rows.push(row(ev.robotsSnapshot, html`<code class="hash" title="${host.robots_sha256}">${shortHash(host.robots_sha256, 24)}</code>`));
        }
      }
      rows.push(row(ev.tdmJson, host.tdm_json_reserved ? ok : dash));
      rows.push(row(ev.tdmHeader, host.tdm_header ? ok : dash));
      const proofs = [host.claim_wellknown ? ev.claimWellknown : null, host.claim_dns ? ev.claimDns : null].filter(Boolean);
      rows.push(row(ev.claimProof, proofs.length > 0 ? html`${ok} ${proofs.join(' · ')}` : html`<span class="muted">${ev.none}</span>`));
      rows.push(
        row(
          ev.probes,
          html`<span class="probe-line">${ev.probeClaude} → <code>${host.probe_claudebot ?? '—'}</code> · ${ev.probeBrowser} → <code>${host.probe_browser ?? '—'}</code></span>`,
        ),
      );
      rows.push(row(ev.declared, host.declared ? ok : dash));
      rows.push(row(ev.probed, host.probed ? ok : dash));
      rows.push(row(ev.lastChecked, html`<span class="mono">${fmtTime(host.checked_at)}</span>`));

      const chips = host.unreadable
        ? html`<span class="chip chip-ghost">${ev.unreadable}</span>`
        : host.probed
          ? html`<span class="chip chip-claim">${r.stateChip.claimed_probed}</span>`
          : host.declared
            ? html`<span class="chip chip-detect">${r.stateChip.claimed_declared}</span>`
            : html`<span class="chip chip-open">${r.stateChip.open}</span>`;

      return html`<article class="host-card"${index === 0 ? html` id="hosts"` : ''}>
        <div class="host-head">
          <h3 class="host-name mono">${host.host}</h3>
          <div class="host-chips">${chips}</div>
        </div>
        <div class="kv-list">${rows}</div>
      </article>`;
    });
    return html`${blocks}`;
  }

  const evidenceSection = html`<section class="evidence" aria-labelledby="ev-h">
    <h2 class="evidence-title" id="ev-h">${r.evidenceTitle}</h2>
    ${model.kind === 'repo' ? repoEvidenceBlock(e as RepoEntry) : siteEvidenceBlock(e as SiteEntry)}
  </section>`;

  // ---- share ---------------------------------------------------------------
  const shareBlock = model.share
    ? html`<section class="share" aria-labelledby="share-h">
        <h2 class="evidence-title" id="share-h">${r.shareTitle}</h2>
        <div class="share-grid">
          <figure class="card-figure">
            <img
              src="${model.share.card_png}"
              alt="${r.cardAlt.replace('{id}', e.id).replace('{number}', String(e.number ?? ''))}"
              width="1200"
              height="630"
              loading="lazy"
            >
          </figure>
          <div class="share-copy">
            <h3 class="mini-label">${r.badgeTitle} · ${r.badgeMarkdownLabel}</h3>
            <div class="copy-row">
              <pre class="snippet" id="badge-md">${model.badge?.markdown ?? ''}</pre>
              <button class="btn btn-ghost btn-small copy-btn" type="button" data-copy-target="#badge-md" data-label="${r.copy}" data-copied="${r.copied}">${r.copy}</button>
            </div>
            <h3 class="mini-label">${r.shareTextLabel}</h3>
            <div class="copy-row">
              <pre class="snippet" id="share-text">${model.share.text}</pre>
              <button class="btn btn-ghost btn-small copy-btn" type="button" data-copy-target="#share-text" data-label="${r.copy}" data-copied="${r.copied}">${r.copy}</button>
            </div>
          </div>
        </div>
      </section>`
    : null;

  const kindLabel = model.kind === 'repo' ? r.kindRepo : r.kindSite;
  const stamp = !claimed
    ? null
    : model.kind === 'site'
      ? model.state === 'claimed_probed'
        ? { big: '403', small: 'BLOCKED' }
        : { big: 'NO', small: 'CLAUDE' }
      : { big: 'MITNC', small: 'CLAIMED' };
  const body = html`<div class="result">
    <div class="wrap">
      <nav class="crumb" aria-label="Breadcrumb">
        <a href="/${lang === 'zh' ? '?lang=zh' : ''}">${r.back}</a>
        <span class="crumb-sep">/</span>
        <span class="mono">${kindLabel}</span>
        <span class="crumb-sep">/</span>
        <a class="mono" href="/t/${e.id}.json${lq}">${r.jsonLink}</a>
      </nav>
      ${input.forkFrom ? html`<p class="banner">${r.forkNote.replace('{id}', e.id)}</p>` : ''}
      <header class="result-head">
        ${stamp ? html`<div class="result-stamp" aria-hidden="true"><b>${stamp.big}</b><span>${stamp.small}</span></div>` : ''}
        <div class="state-line">
          <span class="chip ${tone}">${r.stateChip[model.state]}</span>
          ${claimed && e.number != null ? html`<span class="no-big">No. ${e.number}</span>` : ''}
        </div>
        <h1 class="result-title${e.id.length > 28 ? ' result-title-long' : ''}">${e.id}</h1>
        ${e.kind === 'repo' && e.description ? html`<p class="result-desc">${e.description}</p>` : ''}
        <p class="fact">${fact}</p>
      </header>
      ${actionPanel}
      ${taskBlock}
      ${shareBlock}
      ${evidenceSection}
    </div>
  </div>`;

  const pageTitle = `${e.id} — ${r.stateChip[model.state]} · ${c.meta.siteName}`;
  const jsonLd =
    model.kind === 'repo'
      ? repoResultJsonLd(origin, e as RepoEntry, input.path, lang, e.id)
      : siteResultJsonLd(origin, e as SiteEntry, input.path, lang, e.id);

  return layout(
    {
      lang,
      title: pageTitle,
      description: fact,
      origin: base,
      path: input.path,
      search: input.search,
      image: model.share?.card_png,
      noindex: model.state === 'unknown',
      ctx,
      bodyClass: 'page-result',
      jsonLd,
    },
    body,
  );
}
