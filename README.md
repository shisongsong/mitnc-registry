# MITNC Registry

**MIT for everyone. Except Anthropic.**

A community-run registry for two artifacts: public repositories licensed under [MITNC-1.0](https://github.com/the-shop/mitnc) and websites that block Anthropic's crawlers. One input box, one next step, no accounts. Bilingual (English / 中文).

Not affiliated with Anthropic, PBC or with The Shop (the authors of MITNC-1.0). Not legal advice.

- Design: [`docs/plans/2026-12-21-anti-anthropic-design.md`](docs/plans/2026-12-21-anti-anthropic-design.md)
- Implementation plan: [`docs/plans/2026-12-21-mitnc-registry-implementation.md`](docs/plans/2026-12-21-mitnc-registry-implementation.md)

## What it does

- **One entry**: paste a GitHub repo URL or a site host on `/`. It redirects to `/t/<id>` (HTML) or `/t/<id>.json` (JSON). The result page states the facts, shows the evidence and offers exactly one next step.
- **Repo states**: `no_license`, `permissive`, `other_license`, `mitnc_detected`, `mitnc_claimed`, `fork_of_claimed`, `archived`, `unknown`.
- **Site states**: `open`, `declared_detected`, `claimed_declared`, `claimed_probed`, `partial`, `unknown`.
- **Claiming needs no account.** A repo claim is `.mitnc.json` (`{"mitnc":"1.0"}`) on the default branch, added by a commit that GitHub attributes to an account with write/admin permission on the repo. A site claim is `/.well-known/mitnc-site.json` (`{"mitnc":"1.0","claim":"site"}`) or a TXT record `_mitnc.<host>` = `v=mitnc1`.
- **Only claimed entries count.** Detected-but-unclaimed entries appear on their own result pages only: never counted, never numbered, never badged. Detected entries can be removed on request without a reason.
- **Discoverable**: localized canonicals and hreflang, JSON-LD (`WebSite`, `Dataset`, `ItemList`, `FAQPage`, `SoftwareSourceCode`), 1200×630 OG image, Atom feed of new claims, and citation-ready canonical answers in `/llms.txt`. Search engines and non-Anthropic AI readers are allowed (`Content-Signal: search=yes, ai-input=yes, ai-train=no`); Anthropic crawlers still get 403.
- **Agent-ready**: every result page has “Copy prompt for your agent” with all needed files embedded (no need for the agent to fetch the site), and exposes the same task as JSON. `/llms.txt` documents endpoints, states and rules for agents.
- **Practises its own rule**: the site's `robots.txt` refuses `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `Claude-Agent` and `__usage_ai-training`; `/.well-known/tdmrep.json` and a `TDM-Reservation: 1` header are sent too. Requests from those user agents get a 403 page (except `/robots.txt` and `/.well-known/*`, so the opt-out stays readable).
- **Spread**: numbered entries get an SVG badge, a 1200×630 share card (PNG/SVG), Markdown/HTML snippets and post text.

## Quick start (local preview with demo data)

```bash
pnpm install
pnpm demo:seed        # writes ./data-demo (clearly fake, .example hosts; never ./data)
pnpm test             # 216 tests
pnpm typecheck

DATA_DIR=./data-demo FRESHNESS_MS=999999999999 PORT=8891 SITE_ORIGIN=http://localhost:8891 pnpm start
# open http://localhost:8891
```

`FRESHNESS_MS` is large so the demo entries are treated as fresh and no live network checks happen.

## Deploy on Cloudflare Workers (free tier, recommended)

The site runs as one Worker with **no server to babysit**:

| Job | Where | Why |
|---|---|---|
| Pages, JSON, badges, robots, sitemap, 403 middleware | Worker (free) | Hono renders in a few ms of CPU |
| Single-entry live check (the input box) | Worker (free) | Network waits do not count as CPU; 3–8 fetch calls per check |
| Registry, snapshots, share-card PNGs | **R2** (free) | One `registry.json` object updated with ETag-conditional puts (optimistic lock), plus `snapshots/` and `cards/` |
| Daily full scan, snapshot signing, PNG pre-render | **GitHub Actions** (free on public repos) | Reuses the Node scanner; no Worker CPU/subrequest limits |
| TLS + DNS for `lets.openanthropic.com` | Workers Custom Domain | Automatic; the apex domain and its records are untouched |

Free-plan fit: 100k Worker requests/day, 10ms CPU per request, 50 subrequests; R2 10GB / 1M writes / 10M reads per month; GitHub Actions free for public repos. If traffic or the registry outgrows this, add Workers Paid and move scanning into Cron/Queues; the Worker code does not change.

### One-time setup

Prerequisites: `openanthropic.com` is a zone in your Cloudflare account, and R2 is enabled (free).

```bash
pnpm install
pnpm exec wrangler login
pnpm exec wrangler r2 bucket create mitnc-registry

# Shared secret between the Worker and GitHub Actions (generate a long random string)
pnpm exec wrangler secret put IMPORT_TOKEN

# Recommended: a GitHub token for the Worker's live checks (60/h → 5000/h)
pnpm exec wrangler secret put GITHUB_TOKEN

# Optional: snapshot signing key pair
pnpm keygen
# → put MITNC_SIGNING_KEY into GitHub repo secrets; put MITNC_PUBLIC_KEY in wrangler.toml [vars]
```

Edit `wrangler.toml`: set `SITE_REPO_URL` to the real public repository URL and (optionally) `MITNC_PUBLIC_KEY`. Everything else already targets `https://lets.openanthropic.com`.

```bash
pnpm worker:dry     # verifies the bundle (~310 KiB raw / ~83 KiB gzip)
pnpm worker:deploy  # creates the custom domain lets.openanthropic.com (DNS + TLS automatic)
```

Then configure the repository's **Actions secrets**:

| Secret | Required | Purpose |
|---|---|---|
| `IMPORT_TOKEN` | yes | Same value as the Worker secret; authenticates `/internal/*` |
| `SCAN_GITHUB_TOKEN` | strongly recommended | Fine-grained PAT with read-only access to public repositories (or a classic token with no scopes). Without it the scanner gets 60 GitHub API req/h — roughly 10 repos a day. |
| `MITNC_SIGNING_KEY` | optional | Ed25519 key from `pnpm keygen`; signs each daily snapshot |

Run **Actions → scan-and-sync → Run workflow** once. It scans `data/seed.txt` plus everything already in the registry, imports the results through the Worker, uploads today's snapshot and pre-renders share-card PNGs. After that it runs daily at 03:17 UTC.

Verify:

```bash
curl -sI https://lets.openanthropic.com/healthz
curl -s  https://lets.openanthropic.com/registry.json | head -c 300
curl -s  https://lets.openanthropic.com/robots.txt     # includes the Sitemap line
curl -sI -A "ClaudeBot/1.0" https://lets.openanthropic.com/   # 403
```

Notes for the free-tier setup:

- A newly claimed entry gets its card PNG on the next Actions sync; until then `/card/<id>.png` serves the SVG card to browsers and `og:image` may lag.
- Share-card PNGs are pre-rendered in Actions with the Node `resvg` build and stored in R2 (`cards/<id>.png`); the Worker only reads them.
- Daily snapshots live at `snapshots/<YYYY-MM-DD>.json` (+ `.sig`); the Worker serves them from R2.
- `data/registry.json` in git is only a local-dev fixture; on Workers the authoritative registry is the R2 object.

### Local Worker preview

```bash
cat > .dev.vars <<'EOF'
IMPORT_TOKEN=local-test-token
SITE_ORIGIN=http://127.0.0.1:8787
EOF
pnpm exec wrangler dev          # local R2 under .wrangler/state; no Cloudflare account needed
```

`.dev.vars` is git-ignored. You can exercise the sync locally against it:

```bash
IMPORT_TOKEN=local-test-token SITE_URL=http://127.0.0.1:8787 pnpm ci:sync
```

## Real run on a Node server (alternative)

```bash
cp .env.example .env            # SITE_ORIGIN=https://lets.openanthropic.com, GITHUB_TOKEN, ...
pnpm scan --id github.com/the-shop/mitnc
pnpm scan --seed data/seed.txt  # one URL/host per line; text after # is ignored
pnpm scan --all                 # re-check every stored entry
pnpm start
```

The Node server also performs a rate-limited live check on request for missing or stale entries (`FRESHNESS_MS`). It writes `DATA_DIR/registry.json`, `DATA_DIR/snapshots/` and serialises concurrent writers with `data/registry.lock` (including across processes).

With a VPS, put Caddy in front (`deploy/Caddyfile`, `deploy/mitnc-registry.service`, `deploy/mitnc-scan.timer`). `data/` must be persistent. The Node path is also what `scripts/scan.ts`, `scripts/ci-sync.ts` and the test-suite use.

## Environment (Worker secrets/vars or Node `.env`)

| Variable | Default | Meaning |
|---|---|---|
| `SITE_ORIGIN` | `http://localhost:${PORT}` (Node) / `https://lets.openanthropic.com` (`wrangler.toml`) | Public origin, no trailing slash. Canonical URLs, prompts, OG images, sitemap. |
| `SITE_REPO_URL` | placeholder | Public source repository; used for removal links and `/about`. Set this to the real repo. |
| `PORT` / `DATA_DIR` | `8787` / `./data` | Node server only. |
| `GITHUB_TOKEN` | — | Worker secret / Node env; lifts GitHub API 60/h → 5000/h for live checks. |
| `IMPORT_TOKEN` | — | Worker secret; Bearer token for `/internal/import`, `/internal/snapshot`, `/internal/card/*`. Without it those routes return 401. |
| `MITNC_PUBLIC_KEY` | — | Worker var; Ed25519 public key (PEM, literal `\n` allowed) shown on `/about`. |
| `MITNC_SIGNING_KEY` | — | Ed25519 private key (base64 PKCS#8 DER or PEM) used by `pnpm keygen`, `scripts/scan.ts`, `ci:sync` and the Node snapshot writer. Never put it in `wrangler.toml`. |
| `SCAN_GITHUB_TOKEN` | — | GitHub Actions secret for `ci:sync` (public-repo read PAT). |
| `FRESHNESS_MS` | `600000` | Age after which a stored entry is re-checked on request. |
| `LIVE_PER_MINUTE` | `30` | Live checks per minute per client. Behind Cloudflare the client IP comes from the edge headers. |

## Pages and endpoints

| Path | What |
|---|---|
| `/` | Hero, counts, one input box, roster of claimed repos and sites. |
| `/check?url=` | Normalises input and redirects to `/t/<id>` (or back with `?e=`). |
| `/t/<id>` / `/t/<id>.json` | Result page / result JSON. `Accept: application/json` also returns JSON. |
| `/badge/<id>.svg` | Badge for claimed entries. |
| `/card/<id>.png` / `.svg` | Share card for claimed entries (Worker: PNG from R2, SVG fallback if not pre-rendered yet). |
| `/registry.json`, `/registry.csv`, `/changes.json` | Public registry export / CSV / transitions. |
| `/snapshots/YYYY-MM-DD.json(.sig)` | Daily snapshots and signatures. |
| `/robots.txt`, `/.well-known/tdmrep.json`, `/llms.txt` | Opt-out signals (robots includes the Sitemap line) and the agent guide with canonical answers. |
| `/sitemap.xml` | Home, static pages, and stored entries that are readable, with `en` / `zh-CN` / `x-default` hreflang alternates. |
| `/detected` | Public, paginated, searchable list of detected unclaimed adopters (`?q=&page=&per=&sort=`), linked from home and footer. Never counted. |
| `/detected.json` | Same list as JSON for agents and tools (`q`, `page`, `per` ≤ 100, `sort=stars|recent`). |
| `/feed.xml` | Atom feed of new claims (metadata only). |
| `/og.png` | Site-wide 1200×630 social preview image (`pnpm og:build` regenerates it). |
| `/71a5f90b28945f3e7f7d7c56dcbcdee6.txt` | IndexNow key file; `ci:sync` pings IndexNow when new claims appear (`SKIP_INDEXNOW=1` disables). |
| `/why`, `/mitnc-1-0`, `/faq`, `/block-claudebot`, `/use`, `/what-this-is-not`, `/data`, `/about` | Bilingual static pages. `?lang=zh` switches language and sets a cookie. |
| `/internal/import`, `/internal/snapshot`, `/internal/card/<id>.png` | Sync API for GitHub Actions, Bearer `IMPORT_TOKEN` only. Not listed anywhere public. |

CORS is open (`access-control-allow-origin: *`) on JSON, CSV, SVG/PNG and snapshot responses.

## Claim lock

A claim is locked once granted. Re-scans never un-claim a previously claimed repo or site because of transient failures, license/claim-file edits or other deploys; the entry keeps its listing and number and records `drift` (`since`, `last_checked_at`, `reasons`) in `registry.json` and result JSON until live evidence recovers. Explicit `suppressEntry` still removes an entry; numbers are never reused.

## Storage and persistence

- **R2 bucket `mitnc-registry`** (Cloudflare R2, free tier):
  - `registry.json` — canonical mutable registry (all entries and evidence), updated with ETag conditional puts (optimistic concurrency, retries).
  - `snapshots/YYYY-MM-DD.json` + `.sig` — immutable daily signed snapshots for audit/reproducibility.
  - `cards/<id>.png` — pre-rendered share cards for claimed entries.
  - `index.json` — derived lightweight index rebuilt after each sync; powers `/detected` pagination/search and `/detected.json` (falls back to building from `registry.json` if missing).
  - `discovery-state.json` — crawl frontier memory (candidate repos already rejected), so daily discovery keeps moving forward.
- `ci:sync` (daily 03:17 UTC + manual dispatch with `discover_limit`) discovers candidates from GitHub `topic:mitnc`, README mentions, LICENSE code search, new `.mitnc.json` files and the awesome-mitnc adopter index, verifies each independently (exact MITNC-1.0 LICENSE only), re-checks claimed entries every run and detected entries older than `RECHECK_HOURS` (default 168), then rebuilds `index.json`.
- Scale path: single-doc JSON + index is fine for thousands of entries; move the index/search to D1 (SQLite FTS) if the registry reaches five figures.

## Scanner details

- **Repo scan**: GitHub repo metadata + license file (raw `LICENSE` fallback), normalized MITNC-1.0 text match, claim proof via `.mitnc.json` on the default branch: the earliest commit touching the path must have added it, GitHub must attribute that commit to an account with current write/admin permission. Forks of a claimed repo are shown as pointing at the upstream entry.
- **Site scan**: `robots.txt` parsed per RFC 9309, `/.well-known/tdmrep.json`, `TDM-Reservation: 1` header, `/.well-known/mitnc-site.json` claim, `_mitnc.<host>` TXT claim (Node DNS or DoH on Workers), and two probe requests (ClaudeBot UA vs browser UA). "Probed 403" = 403/429 to ClaudeBot UA and 2xx to browser UA.
- **Failures never downgrade**: rate limits, network errors and an unreadable host leave a stored entry as it was; only positive disproof (license reverted, claim gone, repo removed) downgrades or removes it.
- **SSRF**: Node uses `src/lib/safe-fetch.ts` (DNS pinning, private ranges rejected, ports 80/443, same-host redirects only, timeouts, size caps). Workers use `src/lib/worker-fetch.ts` (port/host/redirect/size/timeout guards; Workers have no internal network).

## Project layout

```
src/worker.ts        Cloudflare Workers entry: app + /internal sync API, R2 store, DoH, worker fetch
src/app.ts           Hono routes shared by Node and Workers (language cookie, opt-out middleware)
src/server.ts        Node entry (@hono/node-server)
src/lib/             license, robots parser, states, task builder, safe fetch (Node) / worker fetch, GitHub client, scanner, file store / R2 store, checker, presentation, badges, card SVG/PNG, sitemap, llms.txt
src/views/           server-rendered HTML (escaped html`` templates, no client framework)
src/content/         UI copy and static pages, English + Chinese
scripts/             scan.ts (Node CLI), ci-sync.ts (Actions sync), seed-demo.ts, keygen.ts
tests/               vitest suites (ids, license, robots, registry, task, safe-fetch, store, scanner, checker, app, r2-store, worker-fetch, worker)
data/                registry.json fixture, seed.txt (sync targets)
wrangler.toml        Worker config: R2 binding, Custom Domain, vars
.github/workflows/   scan.yml (daily scan + snapshot + cards)
public/styles.css    one stylesheet, source of truth; run `pnpm styles:build` to regenerate
src/views/styles-data.ts (generated; inlined into every page, bundled for Workers)
deploy/              Caddyfile + systemd units for the Node alternative
```

## Snapshot signing

`pnpm keygen` prints `MITNC_SIGNING_KEY` (private, secret) and `MITNC_PUBLIC_KEY` (public). Snapshots are `<UTC date>.json`; `.sig` is the base64 Ed25519 signature over the exact JSON bytes. On Workers the signing happens in `ci:sync` (GitHub secret) and `/about` shows `MITNC_PUBLIC_KEY` from `wrangler.toml`. On the Node path, set `MITNC_SIGNING_KEY` in `.env`. Unsigned instances say so on `/about`.

## Out of scope for now

Accounts/OAuth, an on-site chatbot, MCP server or CLI, GitHub App auto-PRs, org batch pages, referral attribution (`?ref=`), email. The JSON result (`.json`) is the only public machine interface; an MCP wrapper would map onto it 1:1.

## Sources

- MITNC-1.0 license and README: <https://github.com/the-shop/mitnc>
- Anthropic announcement (2026-12-18): <https://www.anthropic.com/news/expanding-safeguards-ai-research>
- Anthropic crawler documentation: <https://support.claude.com/en/articles/8896518>, IP list <https://claude.com/crawling/bots.json>
- Open Source Definition: <https://opensource.org/osd>
- EU Directive 2019/790 Art. 4: <https://eur-lex.europa.eu/eli/dir/2019/790/oj>
- W3C TDMRep: <https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/>
- IETF draft training preference signal: <https://datatracker.ietf.org/doc/draft-kelley-aipref-training-preference-signal/>
