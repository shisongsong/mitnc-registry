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
- **Agent-ready**: every result page has “Copy prompt for your agent” with all needed files embedded (no need for the agent to fetch the site), and exposes the same task as JSON. `/llms.txt` documents endpoints, states and rules for agents.
- **Practises its own rule**: the site's `robots.txt` refuses `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `Claude-Agent` and `__usage_ai-training`; `/.well-known/tdmrep.json` and a `TDM-Reservation: 1` header are sent as well. Requests from those user agents get a 403 page (except `/robots.txt` and `/.well-known/*`, so the opt-out stays readable).
- **Spread**: numbered entries get an SVG badge, a 1200×630 share card (PNG/SVG), Markdown/HTML snippets and post text.

## Quick start (local preview with demo data)

```bash
pnpm install
pnpm demo:seed        # writes ./data-demo (clearly fake, .example hosts; never ./data)
pnpm test             # 185 tests
pnpm typecheck

DATA_DIR=./data-demo FRESHNESS_MS=999999999999 PORT=8891 SITE_ORIGIN=http://localhost:8891 pnpm start
# open http://localhost:8891
```

`FRESHNESS_MS` is large so the demo entries are treated as fresh and no live network checks happen.

## Real run

```bash
cp .env.example .env  # edit SITE_ORIGIN, GITHUB_TOKEN, ...
pnpm scan --id github.com/the-shop/mitnc   # one repo
pnpm scan --seed data/seed.txt              # a list of URLs, one per line (text after # is ignored)
pnpm scan --all                             # re-check every stored entry
pnpm scan                                   # with no args: re-check everything stored
pnpm start                                  # web server
```

The web server also performs a rate-limited live check when a result page is requested for an entry that is missing or older than `FRESHNESS_MS` (10 min by default). Scans that fail transiently (rate limit, network, 403 to our scanner) never downgrade a stored entry; only positive evidence removes a claim.

To claim a repo, a maintainer commits `.mitnc.json`. The next scan (or the page after freshness expires) verifies the commit and assigns the next number. If a maintainer reverts the license or deletes the claim file, the entry is downgraded automatically. Numbers are never reused.

Run the scanner from cron (or the included systemd timer) and keep `data/` on persistent storage. The web server and the scanner serialise writes through `data/registry.lock`.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `SITE_ORIGIN` | `http://localhost:${PORT}` | Public origin, no trailing slash. Canonical URLs, prompts, OG images. |
| `PORT` | `8787` | Node server port. |
| `DATA_DIR` | `./data` | Registry file + `snapshots/`. |
| `GITHUB_TOKEN` | — | Optional GitHub token; lifts 60 req/h to 5000/h for scanning. |
| `SITE_REPO_URL` | `https://github.com/mitnc-registry/mitnc-registry` | Source repository; used for removal links and `/about`. |
| `MITNC_SIGNING_KEY` | — | Ed25519 private key (base64 PKCS#8 DER or PEM) for signing snapshots. |
| `MITNC_PUBLIC_KEY` | — | Matching public key (PEM, `\n` escapes allowed); shown on `/about`. |
| `FRESHNESS_MS` | `600000` | Age after which a stored entry is re-checked on request. |
| `LIVE_PER_MINUTE` | `30` | Live checks per minute per client (behind a local reverse proxy, `X-Forwarded-For` is used). |

## Pages and endpoints

| Path | What |
|---|---|
| `/` | Hero, counts, one input box, roster of claimed repos and sites. |
| `/check?url=` | Normalises input and redirects to `/t/<id>` (or back with `?e=`). |
| `/t/<id>` / `/t/<id>.json` | Result page / result JSON. `Accept: application/json` also returns JSON. |
| `/badge/<id>.svg` | Badge for claimed entries. |
| `/card/<id>.png` / `.svg` | Share card for claimed entries. |
| `/registry.json`, `/registry.csv`, `/changes.json` | Public registry export / CSV / transitions. |
| `/snapshots/YYYY-MM-DD.json(.sig)` | Daily snapshots (one file per UTC day, overwritten until the day rolls over). |
| `/robots.txt`, `/.well-known/tdmrep.json`, `/llms.txt` | Opt-out signals and the agent guide. |
| `/why`, `/faq`, `/use`, `/what-this-is-not`, `/data`, `/about` | Bilingual static pages. `?lang=zh` switches language and sets a cookie. |

CORS is open (`access-control-allow-origin: *`) on JSON, CSV, SVG/PNG and snapshot responses.

## SSRF and input handling

The home box accepts only `github.com/<owner>/<repo>` (regex, no fetch) or a hostname (IDNA → punycode, public suffix shape required). Site fetches go through `src/lib/safe-fetch.ts`: http(s) only, ports 80/443 only, DNS resolution rejects private/loopback/link-local/CGNAT/multicast/ULA addresses (pinned during the request), same-host or www-toggle redirects only, max 2 redirects, 3–6 s timeout, response size caps.

## Snapshot signing

```bash
pnpm keygen
# put MITNC_SIGNING_KEY / MITNC_PUBLIC_KEY into the environment (never commit the private key)
```

Each registry write stores `snapshots/<UTC date>.json`; with a key configured, `snapshots/<UTC date>.json.sig` holds a base64 Ed25519 signature over the exact bytes of the JSON. `/about` shows the public key and verification command. Unset, signing is off and `/about` says so.

## Deploy

```bash
docker build -t mitnc-registry .
docker run -d -p 8787:8787 -v mitnc-data:/app/data \
  -e SITE_ORIGIN=https://registry.example.org -e GITHUB_TOKEN=... mitnc-registry
```

With a Caddy reverse proxy on the same host, the included `deploy/Caddyfile` forwards `X-Forwarded-For`. See `deploy/` for a systemd service + daily timer and the `scan` unit. Put HTTPS in front (`SITE_ORIGIN=https://…`); expose only the reverse proxy.

## Project layout

```
src/lib/        license matching, robots parser, states, task/prompt builder, safe fetch, GitHub client, scanner, store, checker, presentation, badge/card, llms.txt
src/views/      layout + server-rendered HTML (escaped html`` templates, no client framework)
src/content/    UI copy and static pages, English + Chinese
src/app.ts      Hono routes, language cookie, self-applied opt-out middleware
src/server.ts   server entry
scripts/        scan.ts, seed-demo.ts, keygen.ts
tests/          vitest suites (ids, license, robots, states/registry, task, safe-fetch, store, scanner, checker, app)
data/           empty registry.json (operator data lives here at runtime)
deploy/         Caddyfile, systemd units
public/         styles.css (inlined into pages; one stylesheet, no external assets)
```

## Out of scope for now

Accounts/OAuth, an on-site chatbot, MCP server or CLI, GitHub App auto-PRs, org batch pages, referral attribution (`?ref=`), email. The JSON result (`.json`) is the only machine interface; an MCP wrapper would map onto it 1:1.

## Sources

- MITNC-1.0 license and README: <https://github.com/the-shop/mitnc>
- Anthropic announcement (2026-12-18): <https://www.anthropic.com/news/expanding-safeguards-ai-research>
- Anthropic crawler documentation: <https://support.claude.com/en/articles/8896518>, IP list <https://claude.com/crawling/bots.json>
- Open Source Definition: <https://opensource.org/osd>
- EU Directive 2019/790 Art. 4: <https://eur-lex.europa.eu/eli/dir/2019/790/oj>
- W3C TDMRep: <https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/>
- IETF draft training preference signal: <https://datatracker.ietf.org/doc/draft-kelley-aipref-training-preference-signal/>
