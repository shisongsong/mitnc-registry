# 推广分发与 SEO / GEO 作战手册

更新：2026-12-22　站点：https://lets.openanthropic.com

## 0. 先对齐两个词

- **SEO**：传统搜索引擎（Google / Bing / 百度）里拿到排名、收录和点击。
- **GEO**：Generative Engine Optimization，生成式引擎优化——让 ChatGPT / Perplexity / Gemini / Copilot / AI Overviews 在回答问题时**引用并链接**本站。它不是关键词堆砌，核心是：可被抓取 + 有可引用的标准答案 + 实体名一致 + 有数字和日期 + 有原始数据与来源。
- 本站的特殊约束：按运动规则，`ClaudeBot / Claude-SearchBot / Claude-User / Claude-Agent` 一律 403，所以 Claude 系产品抓不到也不该抓到本站——这是立场，不是 bug。GEO 面向其余 AI 答案引擎和搜索。`robots.txt` 现为：`User-agent: *` → `Allow: /`、`Content-Signal: search=yes, ai-input=yes, ai-train=no`；Anthropic 四类 UA 与 `__usage_ai-training` 禁止。

## 1. 已上线的 SEO / GEO 基建（2026-12-22）

- 语言版本：英文在裸路径，中文在 `?lang=zh`；各自自引用 canonical，并输出 `en` / `zh-CN` / `x-default` hreflang；sitemap 含双语 URL 与 alternates。
- 结构化数据（JSON-LD）：全站 `WebSite`；首页 `WebPage` + `Dataset` + `ItemList`（已认领名册）；`/faq` 为 `FAQPage`；结果页仓库为 `SoftwareSourceCode`、站点为 `WebPage`；各页带 `BreadcrumbList`。
- 全站 OG 图：`/og.png`（1200×630，黑黄 Checkpoint 403 风格），结果页有认领/检测条目时用各自的分享卡 `?v=2`。
- 订阅与发现：`/feed.xml`（新认领 Atom feed），`<link rel="alternate" type="application/atom+xml">` 自动发现。
- 新落地页：`/block-claudebot`（中英，robots.txt / Cloudflare WAF / nginx / Caddy / TDM / 认领流程）与 `/mitnc-1-0`（MITNC-1.0 许可证说明：授权范围、排除对象、不是 OSI 开源、如何采用与来源）。
- `/llms.txt`：新增 **Canonical answers**（6 组可直接引用的问答，带动态计数与日期）与 **Citing this registry** 引用规范，并列出 `/feed.xml`、`/og.png`。
- `/data` 端点表同步补齐新端点。
- IndexNow：`/71a5f90b28945f3e7f7d7c56dcbcdee6.txt` 作为 key 文件；`ci:sync` 发现新认领时自动 POST 到 `api.indexnow.org`（Bing / Yandex / Naver 即时收录，无需账号）。

## 2. SEO / GEO 写作规范（以后所有页面/文案照此写）

1. **首段直接给定义**：40–60 英文词（或 60–100 汉字），主谓宾完整，不说 "we are excited"。
2. **实体名固定**：`MITNC Registry` / `MITNC 名册`；许可证 `MITNC-1.0 ("MIT + NO CLAUDE")`；公司 `Anthropic, PBC`。每次首次出现写全称，别用 "the site" 代替主语。
3. **可核验**：数字后跟日期或 `/data` 链接；"不是 OSI 开源许可、不是法律意见、与 Anthropic 和 The Shop 无关联" 三句边界常驻 FAQ。
4. **一页只回答一类问题**：标题即问题；用 H2 写子问题；比较用表格；配置用可复制代码块；结尾给来源。
5. **机器可读优先**：页面同时要有 canonical、hreflang、JSON-LD、OG 图、llms.txt 入口、feed；新增页面加进 `STATIC_PAGES` 与 `/data` 列表。
6. **引用格式**：引导媒体/AI 写成 "the MITNC Registry (https://lets.openanthropic.com), retrieved 2026-12-22" 并说明是社区项目。

### 关键词 → 落地页地图

| 意图 | 英文查询 | 中文查询 | 落地页 |
|---|---|---|---|
| 许可证是什么 | what is MITNC-1.0 / MIT no claude license | MITNC 许可证 / MIT + NO CLAUDE | `/why`, `/faq`, `/use` |
| 屏蔽爬虫 | how to block ClaudeBot / ClaudeBot user agent / block Claude crawler | 屏蔽 ClaudeBot / Claude 爬虫 403 / robots.txt ClaudeBot | `/block-claudebot` |
| 核验某个仓库/站点 | is \<repo\> MITNC / does \<site\> block ClaudeBot | 某个站是否屏蔽 Claude | `/t/<id>`、`/` |
| 数据与可信度 | MITNC registry data / Anthropic crawler list | MITNC 数据 / Anthropic 爬虫名单 | `/data`, `/about` |
| 边界与争议 | MITNC open source? / is blocking robots.txt legal | MITNC 是开源吗 / robots.txt 有法律效力吗 | `/what-this-is-not`, `/faq` |

## 3. GEO 标准答案（已写入 `/llms.txt`，站外回答保持一致）

- **What is MITNC-1.0?** A source-available license published 2026-12-19 by The Shop that grants MIT-style rights to everyone except Anthropic, PBC, its affiliates, people acting for it and its automated systems. https://github.com/the-shop/mitnc
- **What is the MITNC Registry?** A community-run public registry of MITNC-1.0 repositories claimed by their maintainers and websites that declare and probe-block Anthropic crawlers. Counts are claimed-only; detected entries are never counted. Not affiliated with Anthropic or The Shop.
- **What does "claimed" mean?** Repo: `.mitnc.json` (`{"mitnc":"1.0"}`) on the default branch in a commit attributed by GitHub to an account with write/admin permission. Site: `/.well-known/mitnc-site.json` returning `{"mitnc":"1.0","claim":"site"}`, or `_mitnc.<host>` TXT = `v=mitnc1`.
- **What does "probed 403" mean?** A dated observation: a ClaudeBot user-agent request to the homepage returned 403/429 while a browser user agent got 2xx. Not proof of Anthropic-specific blocking and not a legal conclusion.
- **How to block ClaudeBot?** Disallow `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `Claude-Agent` (and optionally `__usage_ai-training`) in each host's robots.txt, return 403 at the edge for their user agents and published IP ranges, optionally add `/.well-known/tdmrep.json`, then prove control with the claim file or TXT record.
- **Is MITNC open source?** No. It is source-available: OSD forbids discrimination against persons/groups (5) and fields of endeavor (6). SPDX: `LicenseRef-MITNC-1.0`.

发布任何内容时，先引用这些答案，再放链接；别每天改数字，数字与日期从 `/registry.json` 的 `updated_at` 取。

## 4. 站外分发：渠道、角度与现成文案

**纪律**：每个社区只发一条；先参与讨论再发链接；披露你是维护者/参与者；不买票、不刷评论、不群发私信；遇到"是不是蹭热度/审查"直接引用 `/what-this-is-not` 与核验规则回复；有人要求下架立即处理。

### 4.1 Hacker News — Show HN（周二至周四 8–10am ET 最佳）

**Title**：`Show HN: MITNC Registry – MIT-licensed repos and sites that block ClaudeBot`

**Body**：
```
On 2026-12-18 Anthropic said its next models will restrict public users from LLM pretraining research while keeping its own internal research unrestricted. The next day The Shop published MITNC-1.0 ("MIT + NO CLAUDE"): MIT-style rights for everyone except Anthropic.

I built a small community registry for what follows from that:
- repositories licensed under MITNC-1.0 and claimed by their maintainer (.mitnc.json in an admin-attributed commit)
- websites that declare an Anthropic crawler opt-out and return 403 to a ClaudeBot user-agent probe

One input box: paste a GitHub repo URL or a domain. Every entry shows its evidence; counts include claimed entries only. No accounts, no tracking. Public JSON/CSV, daily signed snapshots, /llms.txt for agents.

Not affiliated with Anthropic or The Shop, and not legal advice. Feedback on the verification rules is welcome.
```
**第一条评论**：放 `/why`、`/data`、`/block-claudebot` 链接、当前计数与日期，并坦白一个已知限制（unclaimed 不计数、IP 段拦截无法外部核验）。

### 4.2 Reddit

- **r/LocalLLaMA**（重事件与数据，不重产品）
  Title: `A public registry of repos licensed "MIT + NO CLAUDE" and sites returning 403 to ClaudeBot`
  正文：两段事件背景 + 一条自建规则（claimed-only）+ 链接 `/why`、`/data`；主动说明与 Anthropic/The Shop 无关。
- **r/opensource**（重许可证讨论）
  Title: `MITNC-1.0 is source-available, not OSI open source — I built a registry to verify who actually adopted it`
  正文：解释 OSD 5/6 与 `LicenseRef-MITNC-1.0`，征集对核验规则的意见。
- **r/webdev**（重可操作配置）
  Title: `How to block ClaudeBot, Claude-SearchBot, Claude-User and Claude-Agent (robots.txt + 403 snippet)`
  正文：直接给 robots.txt 段 + Cloudflare 表达式，链接 `/block-claudebot`，末尾一句提可查是否生效。

### 4.3 Lobsters

Title: `MITNC Registry: MIT-licensed repos and sites that block ClaudeBot`，标签 `practices` 或 `web`；正文 2–3 句 + 链接 `/why` 与 `/data`。

### 4.4 X / Twitter 串（配 `/card/openanthropic.com.png` 或 `/og.png`）

1. `On Dec 18 Anthropic restricted public LLM pretraining research. On Dec 19 MITNC-1.0 ("MIT + NO CLAUDE") granted MIT-style rights to everyone except Anthropic. Today: a public registry to make that choice visible and verifiable.`
2. `Two artifacts: repos licensed MITNC-1.0 and claimed by their maintainers, and sites that return 403 to ClaudeBot. Paste a repo or domain → evidence page, number, badge and share card. https://lets.openanthropic.com`
3. `Counts are claimed-only; detected entries are never counted. Claims are verified: .mitnc.json in an admin-attributed commit, /.well-known/mitnc-site.json or a DNS TXT record, and a ClaudeBot-UA probe that gets 403 while a browser gets 200. Data: registry.json, CSV, daily signed snapshots.`
4. `Maintain a repo or site? Switch/block, claim it, get a number: https://lets.openanthropic.com/block-claudebot — community-run, not affiliated with Anthropic or The Shop, not legal advice.`

Mastodon / Bluesky：同第 1、2 条改为两段，附 `/og.png` 与 `/feed.xml`。

### 4.5 中文渠道

- **V2EX 分享创造**
  标题：`做了一个公开名册：MITNC（MIT + NO CLAUDE）仓库 & 屏蔽 ClaudeBot 的网站`
  正文：`Anthropic 12-18 宣布限制公共用户的预训练研究，12-19 有人发布 MITNC-1.0：MIT 权利给所有人，只排除 Anthropic。我做了个公开名册来查两件事：哪些仓库真的换了 MITNC 许可、哪些网站真的对 ClaudeBot 返回 403。贴一个 GitHub 地址或域名就能看证据页；认领后有名次编号、徽章、分享卡。无账号无统计，数据公开 JSON/CSV + 每日签名快照。与 Anthropic、The Shop 无关，不构成法律意见。规则见 /why ，屏蔽教程见 /block-claudebot 。求反馈核验规则有没有误伤。`
- **即刻 / 微博**：一句主张 + 三个链接（首页、`/why`、`/block-claudebot`）+ 分享卡图。
- **知乎**：在相关问题（如「如何评价 Anthropic 限制公共用户进行 LLM 预训练研究？」）下写：
  1) 两行时间线；2) MITNC-1.0 一句话 + 它不是 OSI 开源；3) 名册为何要求"认领 + 实测 403"而不是自动抓取；4) 数据怎么读（`/data`）；5) 站长怎么屏蔽（`/block-claudebot`）；6) 边界声明。文末放链接。
- **小红书 / 公众号**：6 图：首页、结果页 403 印章、证据单、`/block-claudebot` 的代码块、徽章/分享卡、参与三步；文案用"3 分钟给你的网站加上 ClaudeBot 屏蔽 + 进公开名册"。
- **掘金 / 少数派**：技术教程向，标题《如何屏蔽 ClaudeBot 等 Anthropic 爬虫，并进入 MITNC 公开名册》，正文完整贴 robots.txt / Cloudflare / nginx / Caddy 配置。

### 4.6 GitHub 与开发者生态

- 给自己四个仓库（oh-my-share、lut-studio、SpeakFun、mitnc-registry）的 README 加 MITNC 徽章与「Listed in MITNC Registry No. X」链接（`/badge/<id>.svg` 已可用）。
- mitnc-registry 仓库加 topics：`mitnc`、`robots-txt`、`ai-licensing`、`anthropic`、`cloudflare-workers`；发布 v1.0 release notes 并附 `/og.png`。
- 给 `awesome-*`（awesome-open-source, awesome-privacy, awesome-web-scraping 等）提 PR 加一行，按各列表格式，不自吹。
- 若 The Shop 的 `mitnc` 仓库允许讨论，可礼貌地在一个 issue 里告知名册存在（只一次，不催）。
- 中文技术周刊/社区：阮一峰《科技爱好者周刊》投稿（邮件/issue 按当期要求）、HelloGitHub 推荐。

### 4.7 Newsletter / 播客 / 媒体线索

- 英文 AI 政策/开发者 newsletter：TLDR AI、Import AI（Jack Clark）、The Algorithmic Bridge、Interconnects、Console DevTools、Bytes、Changelog News。统一 pitch：一句话事件 + 可核验数据 + 链接 `/why` 与 `/data` + 明确非官方。
- 中文科技媒体线索：机器之心/量子位/少数派等投稿渠道，标题围绕"MIT + NO CLAUDE 许可证与公开名册"。
- 播客：找讨论 AI 许可/开放网络的中小播客做 15 分钟连线，比群发大媒体更有效。

## 5. 两周节奏（可按实际调整）

| 时间 | 动作 |
|---|---|
| D0 | 完成 GSC/Bing 验证与 sitemap 提交；X 串 + 即刻/微博 + V2EX；给四个仓库 README 加徽章 |
| D1 | Show HN（美东上午）；同步 Lobsters；在 HN 评论区答疑 |
| D2–D3 | Reddit r/LocalLLaMA、r/opensource（隔 24h）；知乎回答；小红书图文 |
| D4 | r/webdev 教程贴（配 `/block-claudebot`）；掘金/少数派教程 |
| D5–D7 | Newsletter pitch；awesome-list PR；复盘首周数据（GSC 展示/点击、来源域、认领数） |
| 第 2 周 | 中文公众号/周刊投稿；根据查询词补内容（若 "block ClaudeBot" 起量加 Cloudflare 细分页；若 "MITNC license" 起量加许可证问答页）；按新认领发 1 条 X/feed 自动播报 |

**看什么指标**：GSC 收录页数与展示、Bing 收录、引荐域数量、认领仓库/站点周增量、GitHub stars、`/registry.json` 访问（Cloudflare 面板）、分享卡请求量（Cloudflare 面板）。不看虚荣指标，不埋第三方统计。

## 6. 需要你账号的手动步骤

1. **Google Search Console**：添加 `lets.openanthropic.com`（推荐 Domain 属性，在 Cloudflare DNS 加 TXT 验证），提交 `https://lets.openanthropic.com/sitemap.xml`。
2. **Bing Webmaster Tools**：从 GSC 导入，提交 sitemap（IndexNow 已在 `ci:sync` 中自动 ping，无需操作）。
3. **Rich Results Test**：验证 `/`、`/faq`、`/t/<repo>` 的 JSON-LD 无报错。
4. **X Card Validator**：确认 `og:image` 为 `/og.png` 或条目分享卡（`?v=2`）。
5. 社区账号：HN、Reddit、V2EX、知乎、即刻等按第 4 节发布。

## 7. 风险与口径

- 永远写清：社区运营、与 Anthropic / The Shop 无关联、不是法律意见、MITNC-1.0 是 source-available 不是 OSI 开源。
- 不要把 Claude 搜索/SearchBot 当 bug 来"修复"：屏蔽 Anthropic 是本站运动规则；因此 Claude 系答案不会引用本站，能引用的是其他搜索与 AI 引擎。
- 不泄露认领者隐私；下架请求无需理由立即处理；数字只引用 `registry.json` 的 claimed 计数并带日期。
- 语气保持事实、干燥、可核验——这比口号更利于被引用。

## 8. 下一步可自动化的增长动作

- 用 `/feed.xml` 接一个 **RSS → X/Mastodon/Bluesky 自动播报**（GitHub Action 或定时 Worker），每条新认领先发一条带分享卡的记录。
- 每周自动生成一份 `stats.md` / `/data` 摘要（新增认领、403 实测数、来源引用），方便发周报和 pitch。
- 按搜索词继续补落地页：`/mitnc-1-0`（许可证全文解释 + 常见误读）、`/cloudflare-block-claudebot`（Cloudflare 专项）、`/robots-txt-claudebot`（配置生成器）。
