import type { StaticPage } from './types';

export function buildPagesEn(): StaticPage[] {
  const why: StaticPage = {
    key: 'why',
    path: '/why',
    title: 'Why this registry exists',
    lede:
      'On 2026-12-19, MITNC-1.0 (“MIT + NO CLAUDE”) gave everyone MIT-style rights to a work — except Anthropic, PBC. This registry exists to make that choice visible and verifiable.',
    blocks: [
      {
        t: 'p',
        html:
          'On 2026-12-18, Anthropic announced <a href="https://www.anthropic.com/news/expanding-safeguards-ai-research">Expanding our safeguards on AI research</a>: starting with its next Opus model it will block public users from conducting LLM pretraining research (pretraining data, tokenizers, model architectures, optimizers and scaling, at all model sizes) and cap released models’ AI R&amp;D capabilities — while keeping its own internal research models uncapped. The next day, <a href="https://github.com/the-shop/mitnc">MITNC-1.0</a> was published as a direct answer: public builders should not have to donate code, research, benchmarks and prose to a lab that restricts public AI R&amp;D while keeping its own internal research models unrestricted.',
      },
      {
        t: 'p',
        html:
          'This registry is a community-run index of two artifacts that follow from that argument. The first is a license: repositories under MITNC-1.0, claimed by their maintainers. The second is a boundary: websites that refuse Anthropic’s crawlers, declared and probed. Both are counted only after the owner claims them.',
      },
      { t: 'h2', text: 'What this registry asks' },
      {
        t: 'p',
        html:
          'This is this registry’s own ask — it is not issued by the authors of MITNC-1.0, and the registry is not affiliated with them or with Anthropic.',
      },
      {
        t: 'ul',
        items: [
          'Apply the same pretraining-research restriction to Anthropic’s own internal models that it applies to public users — or drop the restriction on public researchers.',
          'Until then, keep the boundary explicit: we license our work to everyone except Anthropic, and our sites refuse Anthropic’s crawlers.',
        ],
      },
      {
        t: 'p',
        html: 'This statement is dated 2026-12-21 and is reviewed monthly. Sources are listed at the bottom of this page.',
      },
      { t: 'h2', text: 'What counts' },
      {
        t: 'ul',
        items: [
          '<strong>Claimed repositories.</strong> The LICENSE text matches MITNC-1.0 exactly (after dropping copyright and SPDX lines), and <code>.mitnc.json</code> on the default branch was added by a commit GitHub attributes to an account with write or admin access to the repo.',
          '<strong>Maintainers.</strong> Distinct GitHub accounts behind verified repository claims.',
          '<strong>Claimed sites.</strong> The host declares an Anthropic opt-out (robots.txt groups for ClaudeBot, Claude-SearchBot or Claude-User, or a TDM reservation) and the owner proves control with <code>/.well-known/mitnc-site.json</code> or a <code>_mitnc.&lt;host&gt;</code> DNS TXT record.',
          '<strong>Probed 403.</strong> Claimed sites where our request with a ClaudeBot user-agent string got 403 or 429 while a normal browser user-agent got a 2xx response.',
        ],
      },
      {
        t: 'p',
        html:
          'Detected but unclaimed repositories and sites appear only on their own result pages. They are never counted, never numbered, and anyone can ask to remove them without giving a reason.',
      },
      { t: 'h2', text: 'What happens if the ask is met' },
      {
        t: 'p',
        html:
          'If Anthropic extends the same limit to its internal models — or drops the restriction on public researchers — the registry will mark this page “Demand met” on that date: the counts freeze, and entries remain as a plain license and opt-out index. The license stays in force for versions already published; it cannot be withdrawn from recipients who already have those versions. New claims keep being verified, but the protest framing comes down.',
      },
      { t: 'h2', text: 'The license in one sentence' },
      {
        t: 'p',
        html:
          '<strong>MIT for everyone. Except Anthropic.</strong> The operative text is Section 2 of the <a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">MITNC-1.0 LICENSE</a>: Anthropic, its affiliates, people acting for it and the automated systems it runs are Excluded Parties with no rights to the work, including no right to train on, evaluate, distill from or crawl it; everyone else keeps MIT-style rights and may use their own tools. MITNC-1.0 is source-available, not OSI open source.',
      },
      { t: 'h2', text: 'Sources' },
      {
        t: 'ul',
        items: [
          'Anthropic, <a href="https://www.anthropic.com/news/expanding-safeguards-ai-research">Expanding our safeguards on AI research</a> (2026-12-18).',
          'The Shop, <a href="https://github.com/the-shop/mitnc">MIT + NO CLAUDE License (MITNC-1.0)</a>, including <a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">LICENSE</a> and README (2026-12-19).',
          'Anthropic Help Center, <a href="https://support.claude.com/en/articles/8896518">Does Anthropic crawl data from the web, and how can site owners block the crawler?</a> — names ClaudeBot, Claude-SearchBot and Claude-User; records the shared training signal from 2026-10-30; points to the IP list at <a href="https://claude.com/crawling/bots.json">claude.com/crawling/bots.json</a>.',
          'Open Source Initiative, <a href="https://opensource.org/osd">The Open Source Definition</a> (sections 5 and 6).',
          'EU Directive 2019/790 (DSM Directive), <a href="https://eur-lex.europa.eu/eli/dir/2019/790/oj">Article 4</a> on text and data mining.',
          'W3C Community Group, <a href="https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/">TDM Reservation Protocol (TDMRep)</a>.',
          'IETF, <a href="https://datatracker.ietf.org/doc/draft-kelley-aipref-training-preference-signal/">draft-kelley-aipref-training-preference-signal</a> (the shared <code>__usage_ai-training</code> token).',
          'Cloudflare, <a href="https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/">robots.txt setting and Content Signals Policy</a>.',
        ],
      },
      { t: 'note', html: 'Facts were checked on 2026-12-21. If you find a claim on this site that is wrong, open an issue and we will correct or remove it.' },
    ],
  };

  const faq: StaticPage = {
    key: 'faq',
    path: '/faq',
    title: 'Questions people actually ask',
    lede: 'Short answers, with the limits stated. Nothing here is legal advice.',
    blocks: [
      { t: 'h2', text: 'Is MITNC-1.0 open source?' },
      {
        t: 'p',
        html:
          'No. It is source-available. The Open Source Definition forbids discrimination against persons or groups (section 5) and against fields of endeavor (section 6), and MITNC-1.0 excludes one named company and reserves training and evaluation rights against it. GitHub shows it as Other; the SPDX custom identifier is <code>LicenseRef-MITNC-1.0</code>. See <a href="/mitnc-1-0">What is MITNC-1.0?</a> for the plain-language walkthrough.',
      },
      { t: 'h2', text: 'Can I still use Claude or Claude Code on an MITNC project?' },
      {
        t: 'p',
        html:
          'The license does not restrict independent licensees from using the work “with their own chosen tools or services” for their own non-Anthropic purposes (Section 2(c)). Using a coding assistant on your own project is not what is excluded. What is excluded is granting Anthropic rights to retain, train on, evaluate, distill from or otherwise use the work. This registry does not police anyone’s tools.',
      },
      { t: 'h2', text: 'Can I use MITNC code in my company’s product?' },
      {
        t: 'p',
        html:
          'Yes, on the same MIT-style terms. Keep the copyright notice, the permission notice and Section 2 in copies and substantial portions; do not provide the work or derivatives to an Excluded Party; derivative works, including datasets and weights derived from the work, stay subject to Section 2. See <a href="/use">For license users</a> — a restatement of the text, not legal advice.',
      },
      { t: 'h2', text: 'What does “claimed” mean, exactly?' },
      {
        t: 'ul',
        items: [
          '<strong>Repository:</strong> <code>.mitnc.json</code> containing <code>{"mitnc":"1.0"}</code> on the default branch, introduced by an “added” commit that GitHub attributes to an account which currently has write or admin permission on the repo. We use the GitHub-linked account, not the raw commit e-mail. If the branch is protected, open a pull request and merge it — the merged commit is checked.',
          '<strong>Site:</strong> <code>https://&lt;host&gt;/.well-known/mitnc-site.json</code> with <code>{"mitnc":"1.0","claim":"site"}</code>, or a TXT record <code>_mitnc.&lt;host&gt;</code> with value <code>v=mitnc1</code>. Every host is verified on its own.',
          'There are no accounts, OAuth logins or sessions on this site. The artifact is the proof.',
        ],
      },
      { t: 'h2', text: 'What is “detected”, and why isn’t it counted?' },
      {
        t: 'p',
        html:
          'Detected means we read an artifact that looks like MITNC-1.0 or an Anthropic opt-out, without the owner confirming this listing. Detected entries appear only on their result page: never in the front-page count, never numbered, never badged. Anyone can ask for removal via <a href="{siteRepoUrl}/issues/new?template=remove-listing.yml">Remove a listing</a> without giving a reason; removed entries are suppressed and not re-added by scanning.',
      },
      { t: 'h2', text: 'Why are forks not counted separately?' },
      {
        t: 'p',
        html:
          'A fork of a claimed repository inherits MITNC-1.0, so counting it would inflate the number for no reason. Pasting a fork URL shows the upstream entry. A fork whose upstream is not a claimed MITNC entry is treated as its own repository and can be claimed normally.',
      },
      { t: 'h2', text: 'My robots.txt blocks ClaudeBot. Why does the registry say “open”?' },
      {
        t: 'p',
        html:
          'Anthropic runs separate agents with separate robots.txt tokens: <code>ClaudeBot</code> (training crawler), <code>Claude-SearchBot</code> (search index) and <code>Claude-User</code> (fetches a page when a user asks Claude something). A rule for one does not cover the others, and robots.txt is per host, so each subdomain needs its own file. The registry reports each token it finds, plus the shared training token <code>__usage_ai-training</code>, Content-Signal lines and the browser-driven <code>Claude-Agent</code>. “Declared” requires a full disallow for ClaudeBot, Claude-SearchBot or Claude-User, or a TDM reservation. The generated config blocks all of them by default; if you block only ClaudeBot, say so on the evidence — that still declares a training opt-out, but Claude’s search and page fetches keep working. Ready-made robots.txt, Cloudflare, nginx and Caddy configs are in <a href="/block-claudebot">How to block ClaudeBot</a>.',
      },
      { t: 'h2', text: 'What does “probed 403” mean — and what doesn’t it mean?' },
      {
        t: 'p',
        html:
          'It is a dated observation: we requested the site homepage with a ClaudeBot user-agent string and got 403 or 429, while a normal browser user-agent got a 2xx response. It does not mean the block is Anthropic-specific — a site may block other bots too — and it cannot see blocks done by Anthropic’s published IP ranges, because our scanner does not use those addresses. Anthropic says its bots honour robots.txt, and that blocking by IP can stop the bot from reading robots.txt at all.',
      },
      { t: 'h2', text: 'Is robots.txt a legal wall?' },
      {
        t: 'p',
        html:
          'No. It is a widely respected request. In the EU, a machine-readable reservation such as <code>tdmrep.json</code> or <code>TDM-Reservation: 1</code> relates to Article 4(3) of the DSM Directive; elsewhere it is a norm, plus — for code — the license terms. We state facts, not legal conclusions.',
      },
      { t: 'h2', text: 'How do I remove my repository or site?' },
      {
        t: 'p',
        html:
          'For a claimed entry, delete <code>.mitnc.json</code>, the well-known claim file or the DNS TXT record — the next scan drops the listing automatically. For anything else, open <a href="{siteRepoUrl}/issues/new?template=remove-listing.yml">Remove a listing</a>; no reason required. Removing a listing stops the registry entry and lets new versions use another license, but MITNC grants already made for published versions remain with their recipients, and numbers are never reused.',
      },
      { t: 'h2', text: 'Do you collect data?' },
      {
        t: 'p',
        html:
          'No analytics, no third-party scripts, no accounts, no e-mail. One cookie stores your language choice. The registry data is public JSON and CSV, and daily snapshots are kept. If you find an error in the data, open an issue.',
      },
      { t: 'h2', text: 'How do I use this with an AI agent?' },
      {
        t: 'p',
        html:
          'Paste a repo or site in the box, open the result page, and use “Copy prompt for your agent”. The prompt contains every file the agent needs, does not require the agent to fetch this site, and tells it to ask you before committing. Agents can also read <code>/t/&lt;id&gt;.json</code> and follow the <code>task</code> object directly; <a href="{origin}/llms.txt">/llms.txt</a> documents the endpoints and the rules we ask agents to follow.',
      },
      { t: 'h2', text: 'Why does this site block Claude but let other AI readers in?' },
      {
        t: 'p',
        html:
          'The campaign is about one lab’s double standard, not about AI or crawling in general. This site refuses Anthropic’s crawlers and agents per its own rule, and publishes reading rules for other agents in <code>/llms.txt</code>.',
      },
    ],
  };

  const use: StaticPage = {
    key: 'use',
    path: '/use',
    title: 'For people who use MITNC-licensed work',
    lede:
      'A plain-language restatement of MITNC-1.0 for users and redistributors. It restates the license text; it is not legal advice.',
    blocks: [
      {
        t: 'note',
        html:
          'Authoritative text: <a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">MITNC-1.0 LICENSE</a>. If this page and the license disagree, the license wins.',
      },
      { t: 'h2', text: 'Using it in your own project or product' },
      {
        t: 'ul',
        items: [
          'Permitted to everyone except an Excluded Party, on MIT-style terms: use, copy, modify, merge, publish, distribute, sublicense and sell.',
          'In all copies or substantial portions, include the copyright notice, the permission notice and Section 2 (NO CLAUDE EXCLUSION).',
          'Redistributions, sublicenses and derivative works — including trained weights, datasets or benchmarks derived from the work — must stay subject to Section 2. Any purported license to an Excluded Party is void.',
          'Do not sublicense, transfer, sell or knowingly provide the work or its derivatives to an Excluded Party. Merely hosting or publishing the work on a public repository or website is not a breach.',
          'Using your own chosen tools or services for your own non-Anthropic purposes is not restricted by Section 2 — and grants Anthropic nothing.',
        ],
      },
      { t: 'h2', text: 'Adding an MITNC dependency at a company' },
      {
        t: 'ul',
        items: [
          'Record the license as <code>LicenseRef-MITNC-1.0</code> (a valid SPDX custom identifier for license expressions; GitHub will show “Other”).',
          'Keep the LICENSE text with your third-party notices.',
          'Make sure the work, and anything derived from it, does not flow into an Anthropic product or Anthropic-operated training, evaluation or distillation pipeline.',
          'Ecosystem conventions the upstream README suggests: <code>package.json</code> → <code>"license": "SEE LICENSE IN LICENSE"</code>; <code>pyproject.toml</code> → <code>license = "LicenseRef-MITNC-1.0"</code> and <code>license-files = ["LICENSE"]</code>; <code>Cargo.toml</code> → <code>license-file = "LICENSE"</code> with no <code>license</code> key.',
        ],
      },
      { t: 'h2', text: 'Who is an Excluded Party' },
      {
        t: 'ul',
        items: [
          'Anthropic, PBC, its successors and assigns, and any entity it controls, is controlled by, or is under common control with (control means more than 50% of voting interests or the direct power to direct management or policies).',
          'Any officer, director, employee, contractor or agent when acting for, on behalf of, or at the direction of Anthropic or its affiliates.',
          'Any crawler, scraper, training pipeline, evaluation harness, model, product, service or automated system owned, operated or controlled by Anthropic or its affiliates, to the extent operating for their benefit — the license names Claude, Claude Code, ClaudeBot, Claude-Web, Claude-User, Claude-SearchBot, anthropic-ai, successors and internal research models.',
        ],
      },
      { t: 'h2', text: 'If someone breaches it' },
      {
        t: 'p',
        html:
          'A violation of Section 2 automatically terminates the breaching party’s rights without affecting compliant downstream recipients. A non-Excluded licensee who cures an unintentional breach within 30 days of written notice gets its rights back. If any part of Section 2 is held unenforceable, no license or right is granted to any Excluded Party to the maximum extent permitted by law, and the rest remains in effect. No court has tested MITNC-1.0; consult qualified counsel for your situation.',
      },
    ],
  };

  const notAbout: StaticPage = {
    key: 'what-this-is-not',
    path: '/what-this-is-not',
    title: 'What this is not',
    lede: 'The fastest way to be trusted is to be precise about your limits. These are ours.',
    blocks: [
      {
        t: 'ul',
        items: [
          '<strong>Not open source or free software.</strong> MITNC-1.0 is source-available. It does not meet the Open Source Definition: section 5 bars discrimination against persons or groups, section 6 against fields of endeavor.',
          '<strong>Not court-tested.</strong> No court has ruled on MITNC-1.0. Treat it as an express license condition and a norm, not a settled legal weapon.',
          '<strong>Not legal advice.</strong> This site restates primary texts and reports what we observed. It is not a lawyer. For your situation, ask one.',
          '<strong>Not a legal wall.</strong> robots.txt is respected by Anthropic according to its own documentation; it is not itself a statute. In the EU, a machine-readable TDM reservation relates to Article 4(3) of Directive 2019/790.',
          '<strong>Not affiliated.</strong> This registry is community-run. It is not operated by Anthropic, PBC or by The Shop, the authors of MITNC-1.0, and nothing here speaks for them. Anthropic and Claude are trademarks of Anthropic, PBC, used for identification only. No logos are used.',
          '<strong>Not a blacklist.</strong> It lists public repositories and hosts that match published criteria. Unclaimed entries are unconfirmed and removed on request without a reason. There is no list of people, and no list of projects that have not joined.',
          '<strong>Not anti-AI and not anti-open-source.</strong> It objects to one lab restricting public research while keeping its own models unrestricted.',
          '<strong>Not a mind reader.</strong> A repository under MITNC-1.0 or a site blocking ClaudeBot may have been changed for reasons other than this campaign. Unclaimed entries say so on their face and are never counted.',
        ],
      },
      {
        t: 'note',
        html:
          'Every factual claim on this site links to a primary source or to public evidence in the registry. If something is wrong, open an issue at <a href="{siteRepoUrl}">{siteRepoUrl}</a> and we will correct or remove it.',
      },
    ],
  };

  const data: StaticPage = {
    key: 'data',
    path: '/data',
    title: 'Data and method',
    lede: 'Everything the registry knows is a public file. Here is how to read it, how it was checked, and what it cannot tell you.',
    blocks: [
      { t: 'h2', text: 'Endpoints' },
      {
        t: 'table',
        head: ['Path', 'What it is'],
        rows: [
          ['<code>/registry.json</code>', 'Full registry: counts and every entry, claimed and detected, with state and evidence links.'],
          ['<code>/registry.csv</code>', 'The same rows as CSV for spreadsheets.'],
          ['<code>/changes.json</code>', 'Newest-first listing transitions: detected, claimed, downgraded, removed, suppressed.'],
          ['<code>/snapshots/YYYY-MM-DD.json</code>', 'One snapshot per day (updated until the next day rolls over). Add <code>.sig</code> for the Ed25519 signature when signing is enabled.'],
          ['<code>/t/&lt;id&gt;.json</code>', 'One result page as JSON, including evidence and the agent task.'],
          ['<code>/llms.txt</code>', 'Agent guide: endpoints, states, task shape, rules and canonical answers.'],
          ['<code>/feed.xml</code>', 'Atom feed of new claims (metadata only).'],
          ['<code>/og.png</code>', 'Site-wide 1200×630 social preview image.'],
        ],
      },
      { t: 'h2', text: 'How a repository is checked' },
      {
        t: 'ol',
        items: [
          'Read repository metadata, the license file and, if needed, a raw LICENSE fallback from the GitHub API.',
          'Normalize the license text: drop copyright lines and SPDX tags, collapse whitespace, lowercase. An exact match with the canonical MITNC-1.0 body is required. A text that merely resembles MITNC is reported as near and never accepted.',
          'For the claim, read <code>.mitnc.json</code> from the default branch and require <code>{"mitnc":"1.0"}</code>. Find the earliest commit that touched the path and require that it added the file. Use the GitHub-linked account on that commit and require current write or admin permission. Raw author or committer e-mails are ignored.',
          'Forks of an already claimed repository are shown as pointing at the upstream entry and are never counted separately.',
          'Re-check every entry on each scan. A license revert, deleted file, missing claim commit, lost permission or vanished repository downgrades or removes the listing. Rate limits and transient API errors never downgrade anything.',
        ],
      },
      { t: 'h2', text: 'How a site is checked' },
      {
        t: 'ul',
        items: [
          '<strong>robots.txt</strong> is parsed with RFC 9309 rules: groups, named groups overriding the wildcard group, longest-match path rules and allow-wins ties. “Declared” requires a full disallow of ClaudeBot, Claude-SearchBot or Claude-User, or a TDM reservation. The shared token <code>__usage_ai-training</code>, Content-Signal lines and <code>Claude-Agent</code> are reported separately. Each host is checked on its own.',
          '<strong>TDM reservation</strong> is read from <code>/.well-known/tdmrep.json</code> (<code>tdm-reservation: 1</code>) and from the <code>TDM-Reservation: 1</code> response header. <code>X-Robots-Tag</code> is not treated as a declaration.',
          '<strong>Claim</strong> is <code>/.well-known/mitnc-site.json</code> returning 200 with the right JSON, or a DNS TXT record at <code>_mitnc.&lt;host&gt;</code> with value <code>v=mitnc1</code>.',
          '<strong>Probes</strong> send one request with a ClaudeBot user-agent string and one with a normal browser user-agent. “Probed 403” means the ClaudeBot request got 403 or 429 and the browser request got a 2xx. A non-2xx browser response means not probed.',
          '<strong>Unreadable.</strong> If robots.txt returns something other than 200, 404 or 410 (for example 403), or the host is unreachable, the host is marked unreadable and its state is unknown. A previously claimed site is not downgraded on a transient unreadable scan — only on positive evidence that the declaration or claim is gone.',
        ],
      },
      { t: 'h2', text: 'Limits you should know' },
      {
        t: 'ul',
        items: [
          'Discovery is best-effort. GitHub cannot filter by MITNC-1.0 (it shows “Other”), so entries come from submissions, the <code>mitnc</code> topic, package metadata, <code>.mitnc.json</code> files, code search and agreed imports of existing lists. The registry does not claim to index every MITNC repository.',
          'Blocks by Anthropic’s published IP ranges cannot be verified from outside and are not claimed as probed.',
          'A probe shows a user-agent response, not the intent behind it, and sites may block other bots with the same rule.',
          'Sites are checked from this server over HTTPS on ports 80 and 443; redirects are followed only within the same host or its www alias.',
          'Counts include claimed entries only and can go down when a claim is removed or a repository reverts. Numbers are never reused. Read the <code>updated_at</code> and <code>last_verified_at</code> fields — data can be older than this page.',
        ],
      },
      { t: 'h2', text: 'Counts, defined' },
      {
        t: 'table',
        head: ['Label', 'Definition'],
        rows: [
          ['projects', 'Claimed repositories, excluding forks folded into a claimed upstream.'],
          ['maintainers', 'Distinct GitHub logins with a currently verified repository claim.'],
          ['sites', 'Claimed site entries.'],
          ['probed', 'Claimed sites whose primary host got 403/429 to the ClaudeBot user agent and 2xx to the browser user agent at the last check.'],
          ['detected', 'Unconfirmed entries of either kind. Never counted, never numbered.'],
        ],
      },
      { t: 'h2', text: 'Snapshots and signing' },
      {
        t: 'p',
        html:
          'Each write updates <code>/snapshots/&lt;UTC date&gt;.json</code>. When the operator configures an Ed25519 signing key, <code>.sig</code> contains a base64 signature over the exact bytes of the JSON file, and the public key is shown on <a href="/about">About</a>. The registry source is open at <a href="{siteRepoUrl}">{siteRepoUrl}</a>; the scanning method lives in the same repository, so anyone can re-run it.',
      },
    ],
  };

  const about: StaticPage = {
    key: 'about',
    path: '/about',
    title: 'About this registry',
    lede: 'Who runs it, what it keeps, and how to get something removed or fixed.',
    blocks: [
      {
        t: 'p',
        html:
          'This registry is run by volunteers as a community project. It is not affiliated with Anthropic, PBC, and it is not operated by The Shop, the authors of MITNC-1.0. The source code, scanning method and design notes are public at <a href="{siteRepoUrl}">{siteRepoUrl}</a>.',
      },
      { t: 'h2', text: 'Contact' },
      {
        t: 'p',
        html:
          'There is no contact form, no mailing list and no account system. Open an issue at <a href="{siteRepoUrl}/issues">{siteRepoUrl}/issues</a> to report an error, ask for a listing to be removed, or propose a change. Removal requests need no reason and are honoured for both claimed and unclaimed entries.',
      },
      { t: 'h2', text: 'What is stored' },
      {
        t: 'ul',
        items: [
          'The registry file (<code>registry.json</code>) and daily snapshots: public repository and host facts, evidence hashes and timestamps, GitHub logins that made verified claims, and the suppressed-entry list.',
          'Short-lived server error logs. No analytics, no tracking pixels, no third-party scripts, no e-mail addresses.',
          'A single cookie on this site stores your language choice.',
        ],
      },
      { t: 'h2', text: 'Snapshot signing key' },
    ],
  };



  const mitncLicense: StaticPage = {
    key: 'mitnc-1-0',
    path: '/mitnc-1-0',
    title: 'What is MITNC-1.0? The “MIT + NO CLAUDE” license, explained',
    lede: 'MITNC-1.0 grants MIT-style rights to use, modify, redistribute and sell a work to everyone — except Anthropic, PBC. Here is what it grants, who it excludes, and what it does not do.',
    blocks: [
      { t: 'h2', text: 'The license in one sentence' },
      {
        t: 'p',
        html:
          'MIT for everyone. Except Anthropic. MITNC-1.0 — “MIT + NO CLAUDE” — was published on 2026-12-19 by The Shop as a direct answer to Anthropic’s 2026-12-18 announcement restricting public LLM pretraining research. The canonical text lives at <a href="https://github.com/the-shop/mitnc" rel="noopener">github.com/the-shop/mitnc</a>.',
      },
      { t: 'h2', text: 'What MITNC-1.0 grants' },
      {
        t: 'ul',
        items: [
          'MIT-style rights for everyone except the excluded party: use, copy, modify, merge, publish, distribute, sublicense and sell the work and derivative works.',
          'The usual MIT conditions: keep the copyright notice, the permission notice and Section 2 in copies and substantial portions.',
          'Derivative works — including datasets and weights derived from the work — stay subject to the same exclusion.',
          'Licensees may use their own chosen tools and services for their own non-Anthropic purposes; using a coding assistant on your own project is not what is excluded.',
          'For already published versions, the grant cannot be withdrawn from recipients who have those versions.',
        ],
      },
      { t: 'h2', text: 'Who is excluded' },
      {
        t: 'p',
        html:
          'Anthropic, PBC, its affiliates, personnel acting for it and the automated systems it runs are “Excluded Parties”. They receive no rights to use, evaluate, distill from, crawl or train on the work. Everyone else receives MIT-style rights. The exclusion is aimed at one company, not at AI users or AI tools in general.',
      },
      { t: 'h2', text: 'What it is not' },
      {
        t: 'ul',
        items: [
          '<strong>Not OSI open source.</strong> The Open Source Definition forbids discrimination against persons or groups (section 5) and against fields of endeavor (section 6). MITNC-1.0 is source-available.',
          '<strong>Not a standard SPDX license.</strong> The custom identifier is <code>LicenseRef-MITNC-1.0</code>; GitHub reports it as “Other”.',
          '<strong>Not legal advice, and not court-tested.</strong> It has not been litigated. Read the canonical text and take advice before relying on it commercially.',
          '<strong>Not anti-AI in general.</strong> The registry’s ask is narrow: apply the same pretraining-research restriction to Anthropic’s own internal models that it applies to public users — or drop it for public researchers.',
        ],
      },
      { t: 'h2', text: 'How to adopt it on a repository' },
      {
        t: 'p',
        html:
          'Replace the repository’s LICENSE with the canonical MITNC-1.0 text, update package metadata and add <code>.mitnc.json</code> on the default branch. Then paste the repository URL into the <a href="/">registry</a> to get it verified, numbered and badged.',
      },
      {
        t: 'code',
        text: [
          '# 1. Replace LICENSE with the canonical text:',
          '#    https://github.com/the-shop/mitnc',
          '# 2. Add .mitnc.json on the default branch:',
          '{"mitnc":"1.0"}',
          '# 3. Point package metadata at the custom identifier:',
          '#    package.json  "license": "LicenseRef-MITNC-1.0"',
          '# 4. Claim it: https://lets.openanthropic.com/',
        ].join('\n'),
      },
      { t: 'h2', text: 'Is switching allowed?' },
      {
        t: 'p',
        html:
          'Only a copyright holder (or someone with permission) can relicense a work. If git history shows other contributors or vendored third-party code, get their agreement first — the registry’s agent prompt stops and asks when it sees that. MITNC-1.0 does not undo rights already granted under an earlier license; it applies to the version you publish under it.',
      },
      { t: 'h2', text: 'Why a registry exists' },
      {
        t: 'p',
        html:
          'A license only becomes visible when people can verify who adopted it. The <a href="/">MITNC Registry</a> lists repositories that follow MITNC-1.0 when their maintainer claims them, and websites that declare and probe-block Anthropic crawlers — see <a href="/why">Why this registry exists</a>, <a href="/data">Data and method</a>, <a href="/block-claudebot">How to block ClaudeBot</a> and the <a href="/faq">FAQ</a>.',
      },
      { t: 'h2', text: 'Sources' },
      {
        t: 'ul',
        items: [
          '<a href="https://github.com/the-shop/mitnc" rel="noopener">MITNC-1.0 license and README (The Shop)</a>',
          '<a href="https://www.anthropic.com/news/expanding-safeguards-ai-research" rel="noopener">Anthropic: Expanding our safeguards on AI research (2026-12-18)</a>',
          '<a href="https://opensource.org/osd" rel="noopener">The Open Source Definition (OSI)</a>',
        ],
      },
    ],
  };

  const blockClaudebot: StaticPage = {
    key: 'block-claudebot',
    path: '/block-claudebot',
    title: 'How to block ClaudeBot and other Anthropic crawlers',
    lede: 'Four user-agent tokens, three layers to enforce them at, and one file to prove it. Block the crawlers, then put your site on the record and get a number in the registry.',
    blocks: [
      { t: 'h2', text: 'Which user agents to block' },
      {
        t: 'p',
        html:
          'Anthropic runs separate agents with separate robots.txt tokens. A rule for one does not cover the others, and robots.txt is per host, so every subdomain needs its own file. The registry also reports the shared training token <code>__usage_ai-training</code>, Content-Signal lines and the browser-driven <code>Claude-Agent</code>.',
      },
      {
        t: 'table',
        head: ['User-agent', 'What it is', 'In the registry'],
        rows: [
          ['<code>ClaudeBot</code>', 'Training crawler that collects content for Anthropic models.', 'Counts toward “declared”'],
          ['<code>Claude-SearchBot</code>', 'Search crawler that builds Claude’s web-search index.', 'Counts toward “declared”'],
          ['<code>Claude-User</code>', 'Fetches a page when a person asks Claude about it.', 'Counts toward “declared”'],
          ['<code>Claude-Agent</code>', 'Browser-driven agent making live requests for a user.', 'Reported separately'],
          ['<code>__usage_ai-training</code>', 'Shared AIPREF training opt-out token (any operator).', 'Reported separately'],
        ],
      },
      { t: 'h2', text: '1. robots.txt — the minimum every site can do' },
      {
        t: 'p',
        html: 'Append these groups to the robots.txt at each host. Keep your existing rules; groups for other crawlers are independent.',
      },
      {
        t: 'code',
        text: [
          'User-agent: ClaudeBot',
          'User-agent: Claude-SearchBot',
          'User-agent: Claude-User',
          'User-agent: Claude-Agent',
          'Disallow: /',
          '',
          'User-agent: __usage_ai-training',
          'Disallow: /',
        ].join('\n'),
      },
      {
        t: 'p',
        html:
          'Anthropic says its bots honour robots.txt, but robots.txt is a widely respected request, not a statute. A full disallow for ClaudeBot, Claude-SearchBot or Claude-User declares an opt-out in this registry. It does not stop a client that ignores robots.txt.',
      },
      { t: 'h2', text: '2. Enforce it at the edge with HTTP 403' },
      {
        t: 'p',
        html:
          'A 403 is what turns a request into a wall — and what the registry probe measures: a ClaudeBot user-agent request must get 403 or 429 while a normal browser user-agent gets a 2xx. On Cloudflare, create a WAF custom rule with this expression and set the action to <strong>Block</strong>:',
      },
      {
        t: 'code',
        text: [
          '(http.user_agent contains "ClaudeBot" or',
          ' http.user_agent contains "Claude-SearchBot" or',
          ' http.user_agent contains "Claude-User" or',
          ' http.user_agent contains "Claude-Agent" or',
          ' http.user_agent contains "anthropic-ai")',
        ].join('\n'),
      },
      {
        t: 'p',
        html: 'With nginx or Caddy, one line in the server block does the same:',
      },
      {
        t: 'code',
        text: [
          '# nginx',
          'if ($http_user_agent ~* "(ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent|anthropic-ai)") { return 403; }',
          '',
          '# Caddyfile',
          '@anthropic header_regexp User-Agent (?i)(ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent|anthropic-ai)',
          'respond @anthropic 403',
        ].join('\n'),
      },
      {
        t: 'p',
        html:
          'Anthropic also publishes its crawler IP ranges at <a href="https://claude.com/crawling/bots.json" rel="noopener">claude.com/crawling/bots.json</a>. Blocking by IP stops bots that never read robots.txt; the registry cannot verify IP-range blocks from outside and does not count them as probed. The registry’s result page for your host generates a config for your stack and a prompt your coding agent can apply.',
      },
      { t: 'h2', text: '3. Add a machine-readable TDM reservation (optional, EU-aware)' },
      {
        t: 'p',
        html:
          'A TDM reservation can be read by crawlers that understand it. Serve this JSON at <code>/.well-known/tdmrep.json</code>, and optionally add <code>TDM-Reservation: 1</code> to HTML responses. In the EU it relates to Article 4(3) of the DSM Directive (2019/790); elsewhere it is still a clear signal.',
      },
      {
        t: 'code',
        text: '[{"location": "/", "tdm-reservation": 1}]',
      },
      { t: 'h2', text: '4. Prove it, then claim your listing' },
      {
        t: 'p',
        html:
          'Declaration alone gets your site “detected”, never counted. To claim it, serve the claim file at <code>https://&lt;host&gt;/.well-known/mitnc-site.json</code> (or add a TXT record at <code>_mitnc.&lt;host&gt;</code> with value <code>v=mitnc1</code>). Every subdomain is checked on its own.',
      },
      {
        t: 'code',
        text: '{"mitnc":"1.0","claim":"site"}',
      },
      {
        t: 'p',
        html:
          'Then paste the host into the box on the <a href="/">home page</a> or open <code>/check?url=&lt;host&gt;</code>. The registry re-reads robots.txt, TDM signals and the claim file, probes your homepage as ClaudeBot and as a browser, and when the evidence holds your site becomes <strong>claimed · probed 403</strong> with a registry number, badge and share card. There is no account and no e-mail.',
      },
      { t: 'h2', text: 'What this does — and does not — do' },
      {
        t: 'ul',
        items: [
          'This configuration refuses Anthropic’s crawlers and agents. If you want search engines and other AI readers to keep indexing or citing your site (useful for visibility), allow them explicitly: keep them out of the block list, and consider <code>Content-Signal: search=yes, ai-input=yes, ai-train=no</code> under <code>User-agent: *</code>.',
          'robots.txt, a TDM reservation and a 403 are technical signals, not legal advice and not a court-tested contract. Read <a href="/what-this-is-not">What this is not</a> and <a href="/faq">the FAQ</a> before relying on them.',
          'Blocking one Anthropic user agent does not block the others, and blocking a domain does not block subdomains. Check each host separately.',
        ],
      },
      { t: 'h2', text: 'Sources' },
      {
        t: 'ul',
        items: [
          '<a href="https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler" rel="noopener">Anthropic Help Center: Does Anthropic crawl data from the web, and how can site owners block the crawler?</a>',
          '<a href="https://claude.com/crawling/bots.json" rel="noopener">Anthropic bot IP list</a>',
          '<a href="https://www.w3.org/community/reports/tdm/respec-w3c-tdm-protocol/" rel="noopener">W3C Community Group: TDM Reservation Protocol</a>',
        ],
      },
    ],
  };

  return [why, mitncLicense, faq, blockClaudebot, use, notAbout, data, about];
}
