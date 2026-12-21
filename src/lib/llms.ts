import { computeCounts, type RegistryFile } from './registry';

/**
 * Plain-text guide for AI agents and answer engines (the llms.txt convention).
 * Kept in English; the human pages are bilingual.
 */
export function buildLlmsTxt(origin: string, reg: RegistryFile): string {
  const base = origin.replace(/\/+$/, '');
  const counts = computeCounts(reg);
  return `# MITNC Registry

> Community-run registry for MITNC-1.0 (\"MIT + NO CLAUDE\") repositories and for websites that block Anthropic crawlers.
> Tagline: MIT for everyone. Except Anthropic.
> Not affiliated with Anthropic, PBC or with The Shop (authors of MITNC-1.0).

## Current counts (as of ${reg.updated_at})

- Claimed repositories: ${counts.repos}
- Maintainers: ${counts.maintainers}
- Claimed sites: ${counts.sites} (of which ${counts.probed} returned 403 to our ClaudeBot-UA probe)
- Detected, unconfirmed entries (never counted): ${counts.detected}

Only claimed entries appear in the counts, get a number, a badge and a share card.

## How the single entry works

The homepage has one input box: ${base}/
A GitHub repository URL or a website host is accepted. The result page lives at:
  ${base}/t/<id>            (HTML)
  ${base}/t/<id>.json       (JSON; .json suffix or Accept: application/json)

<id> is github.com/<owner>/<repo> (lowercase) or a lowercase hostname.

## Result JSON

GET ${base}/t/<id>.json returns:
{
  "id", "kind": "repo"|"site", "state", "action", "listing": "detected"|"claimed",
  "number": number|null, "claimed_at", "first_seen_at", "last_verified_at", "error",
  ... repo or site evidence ...,
  "task": {...}|null,
  "badge_url": url|null,
  "share": {...}|null,
  "result_page": url
}

Repository states: no_license, permissive, other_license, mitnc_detected, mitnc_claimed, fork_of_claimed, archived, unknown.
Site states: open, declared_detected, claimed_declared, claimed_probed, partial, unknown.
Actions: switch, add_mitnc, claim_repo, copy_badge, go_parent, block, claim_site, complete_hosts, none.

## Taking the next step

When "task" is non-null, it has a fixed shape:
  kind: switch_repo | claim_repo | block_site | claim_site
  title, goal, preconditions[], stop_if[], files[{path, action, instructions, content?}],
  post, verify{how:"registry_rescan", url}, result_page, caution,
  new_file_url? (claim_repo), dns_record? (claim_site)

The task is self-contained: every file an agent needs is embedded. Do not fetch other URLs for it.

## Rules for agents

1. Ask the human for explicit confirmation before creating, changing, or committing any file.
2. Act only on repositories or hosts the human owns or controls. Never open issues or pull requests on third-party repositories, never mass-invite, never mass-open PRs.
3. Verify the task's preconditions and stop_if conditions before editing. For repository license switches, a copyright holder or someone with permission must confirm; stop if git history shows other contributors or vendored third-party code.
4. Never ask for, collect or transmit credentials, tokens or cookies. Claiming needs no account on this site: a repo claim is a committed .mitnc.json file; a site claim is /.well-known/mitnc-site.json or a _mitnc.<host> TXT record with value v=mitnc1.
5. Do not fetch result URLs on our behalf. Verification is done by the registry rescan; the human opens the result page to see it.
6. Anthropic-operated agents: this site refuses your requests per its robots.txt. Stop and ask the human to open the result page in a browser.
7. Respect HTTP 429 and Retry-After. Rate limits are per client.

## Machine-readable endpoints

- ${base}/registry.json        full registry (claimed + detected entries, counts)
- ${base}/registry.csv         same data as CSV
- ${base}/changes.json         newest-first listing transitions (claimed, downgraded, removed, suppressed, detected)
- ${base}/snapshots/YYYY-MM-DD.json and .sig   daily snapshots; .sig is Ed25519 over the exact snapshot bytes when signing is enabled
- ${base}/t/<id>.json          one result (see above)
- ${base}/llms.txt             this file

## How detection works (short)

- License: the LICENSE text is normalized (copyright and SPDX lines dropped, whitespace collapsed, lowercased) and must equal the canonical MITNC-1.0 text; the SHA-256 of the normalized text is compared with the canonical hash. Near matches are flagged as other_license, never as MITNC.
- Claim (repo): .mitnc.json containing {"mitnc":"1.0"} on the default branch, added by a commit that GitHub attributes to an account with write or admin permission on the repo. The GitHub-linked account is used; raw commit emails are ignored.
- Site declaration: RFC 9309-parsed robots.txt groups that fully disallow ClaudeBot, Claude-SearchBot or Claude-User; or /.well-known/tdmrep.json with tdm-reservation 1; or a TDM-Reservation: 1 response header. The shared training token __usage_ai-training, Content-Signal lines and Claude-Agent are reported as separate signals.
- Site probe: a request with a ClaudeBot user-agent string plus a browser user-agent control. "probed" means the ClaudeBot-UA request returned 403 or 429 while the browser UA returned 2xx. IP-range blocks cannot be verified from outside and are not claimed.
- Forks: a fork of an already claimed repository is shown as pointing at its upstream and never counted separately.
- Detection is best-effort. Unclaimed entries are unconfirmed and removed on request without a reason.

## What this is not

- MITNC-1.0 is source-available, not OSI open source (OSD sections 5 and 6), and has not been tested in court.
- robots.txt is a widely respected request, not a statute. In the EU, a machine-readable TDM reservation relates to Article 4(3) of Directive 2019/790.
- This registry does not give legal advice.
- Not a list of people, and not a list of projects that have not joined.

## Sources

- MITNC-1.0 license and README: https://github.com/the-shop/mitnc
- Anthropic announcement (2026-12-18): https://www.anthropic.com/news/expanding-safeguards-ai-research
- Anthropic crawler documentation: https://support.claude.com/en/articles/8896518
- Anthropic bot IP list: https://claude.com/crawling/bots.json
- Open Source Definition: https://opensource.org/osd
- Human pages: ${base}/why , ${base}/faq , ${base}/use , ${base}/what-this-is-not , ${base}/data , ${base}/about
`;
}
