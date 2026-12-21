# MITNC Registry 实现计划

> 依据：`docs/plans/2026-12-21-anti-anthropic-design.md`

**目标：** 交付一个可本地运行、可测试、可部署的 MITNC 名册站点：单一输入框，仓库/站点结果页（HTML + JSON），认领核验，徽章与分享卡，双语内容页，扫描 CLI。

**架构：** 单个 Node 进程（Hono 路由 + 手写可转义 HTML 模板，SSR，无前端框架）。核心逻辑在 `src/lib/*` 纯函数模块里，带注入式依赖（时钟、fetch、DNS），全部可单测。数据以 JSON 文件存放（`DATA_DIR/registry.json` + `snapshots/`），原子写入；扫描由 `scripts/scan.ts` 定时运行，同时 Web 进程在结果页遇到未收录条目时做一次限流后的实时检查并落盘。传播件（徽章 SVG、OG 分享卡 PNG）由同一份条目数据渲染。

**技术栈：** Node 24、TypeScript 5.9（tsx 运行）、Hono 4 + `@hono/node-server`、Vitest 3、`@resvg/resvg-js`（SVG → PNG）、`node:crypto` / `node:dns` / `node:http(s)`，无数据库、无前端构建。

**来源事实（已核对）：**
- 规范 MITNC-1.0 文本取自 `github.com/the-shop/mitnc` 的 `LICENSE`（含 `Copyright (c) 2026 The Shop` 版权行，匹配时规范化掉）。
- 上游 README 的元数据建议：`package.json` → `"license": "SEE LICENSE IN LICENSE"`；`pyproject.toml` → `license = "LicenseRef-MITNC-1.0"` + `license-files = ["LICENSE"]`；`Cargo.toml` → `license-file = "LICENSE"`（移除 `license` 键）。任务包按此生成。
- Anthropic 当前机器人 token：`ClaudeBot`、`Claude-SearchBot`、`Claude-User`，另有 `Claude-Agent`（真实浏览器，robots 不可靠）。Anthropic 自 2026-10-30 起识别共享训练信号 `__usage_ai-training`；`ClaudeBot` 具名组优先。IP 列表：`https://claude.com/crawling/bots.json`。
- 重点 URL：`https://www.anthropic.com/news/expanding-safeguards-ai-research`、`https://github.com/the-shop/mitnc`、`https://support.claude.com/en/articles/8896518`、`https://opensource.org/osd`。

---

### Task 1: 脚手架与脚本
- 创建 `package.json`、`tsconfig.json`、`vitest.config.ts`、`.gitignore`、`public/styles.css` 占位。
- 脚本：`dev`（tsx watch src/server.ts）、`start`、`test`（vitest run）、`typecheck`（tsc --noEmit）、`scan`（tsx scripts/scan.ts）、`demo:seed`。
- 验收：`pnpm install`、`pnpm typecheck`、`pnpm test` 均能运行。

### Task 2: 输入与 ID（`src/lib/ids.ts`）
- `parseInput(raw)` → repo（`github.com/{owner}/{repo}`，大小写归一、剥 `.git`/路径/协议/www）、site（host、IDN → punycode、拒非法主机）、invalid。
- `parseResultId(id)`、`buildResultPath(id)`、`buildNewFileUrl(owner, repo, branch, filename, content)`。
- 测试：`tests/ids.test.ts`。

### Task 3: 许可证核心（`src/lib/mitnc-text.ts`、`src/lib/license.ts`）
- 规范文本常量 + 带版权占位符的模板。
- `normalizeLicenseText`（去版权行、SPDX 行、折空白、小写）、`normalizedSha256`、`matchMitnc`（exact/near/none，含命中特征串）、`classifyLicense`（mitnc/mit/apache-2.0/bsd/other/none）。
- 测试：`tests/license.test.ts`（版权行不同仍 exact；改 Section 2 为 near；MIT 文本为 none）。

### Task 4: robots 解析与站点信号（`src/lib/robots.ts`）
- RFC 9309 子集：分组、注释、`*`/`$` 通配、最长匹配、Allow 平局优先、具名组覆盖 `*`；捕获 `Content-Signal`。
- `analyzeRobots` → 各 token 是否全站禁止；`SHARED_TRAINING_TOKEN = '__usage_ai-training'`；`ANTHROPIC_TOKENS`。
- 测试：`tests/robots.test.ts`（含具名组取消 `*`、后续 Allow、注释、多 agent 行、空 Disallow、通配）。

### Task 5: 状态推导（`src/lib/states.ts`）
- `deriveRepoState(entry, siblings)`：`no_license | permissive | other_license | mitnc_detected | mitnc_claimed | fork_of_claimed | archived | unknown` + 动作。
- `deriveSiteState(entry)`：`open | declared_detected | claimed_declared | claimed_probed | partial | unknown` + 动作；`claimed` 须同时有已核验认领与屏蔽声明。
- 计数：`computeCounts(registry)` 只算已认领，排除被归并 fork；maintainers 去重。
- 测试：`tests/states.test.ts`。

### Task 6: 任务包与提示词（`src/lib/task.ts`）
- 按状态生成 `task`：`switch_repo`（LICENSE 全量内嵌 + 元数据编辑说明）、`claim_repo`（`.mitnc.json` = `{"mitnc":"1.0"}` + 预填 new-file URL）、`block_site`（robots 片段、`tdmrep.json`、边缘配置表）、`claim_site`（well-known 文件 / DNS TXT）。
- `buildPrompt(task, lang)`：自包含、五条固定规则（先确认、只动列出文件、不取其他 URL、停止条件、提交后告知结果页）、只回显 canonical id。
- 手动步骤表（无 agent 的人）。
- 测试：`tests/task.test.ts`（提示词含 LICENSE 全文、不含外部文本、zh 版规则）。

### Task 7: SSRF 安全抓取（`src/lib/safe-fetch.ts`）
- `isBlockedAddress`（IPv4/IPv6 私网、回环、链路本地、CGNAT、多播、保留、IPv4 映射）；`safeFetch(url, opts)` 用 `node:http(s)` + 自定义 `lookup`，仅 http/https、仅 80/443、同站重定向 ≤2、超时、`maxBytes`、UA 可配；`allowPrivate` 仅测试用。
- 测试：`tests/safe-fetch.test.ts`（地址分类全覆盖；重定向策略；超时）。

### Task 8: 注册表存储（`src/lib/registry.ts`、`src/lib/store.ts`）
- 类型：`RepoEntry`、`SiteEntry`、`HostEvidence`、`Change`、`RegistryFile`。
- `RegistryStore`：按 mtime 缓存、变更串行队列、原子写（tmp+rename）、`update(fn)`、抑制表、编号只增不复用、降级保留上限、变更日志截断、同日快照覆盖 + 可选 Ed25519 签名（`MITNC_SIGNING_KEY`）。
- `recordRepoScan` / `recordSiteScan`：fork 归并（父已认领）、认领判定、编号分配、变更记录。
- 测试：`tests/store.test.ts`（认领分配编号、降级、重新认领不复用、抑制、归并、快照）。

### Task 9: 扫描（`src/lib/github.ts`、`src/lib/scanner.ts`、`scripts/scan.ts`）
- GitHub 客户端：repo、license、contents、commits?path（分页找最早提交并确认 added）、collaborators/{login}/permission；token 可选；403/429 → rate-limit 错误。
- `scanRepo`：元数据 + 许可证文本匹配 + `.mitnc.json` 认领证明（非 fork 归并由上层决定；commit 关联账号须 write/admin）。
- `scanSite`：robots、tdmrep、首页头、claim 文件、DNS TXT、探测（ClaudeBot UA + 浏览器 UA 对照）。
- `scripts/scan.ts`：`--id`、`--seed`、`--all`，写注册表与快照，输出摘要。
- 测试：`tests/scanner.test.ts`（全部注入 fake fetch/dns）。

### Task 10: 视图层（`src/views/*`、`src/content/copy.ts`、`public/styles.css`）
- `html` 标签模板（默认转义、`raw`、`SafeHtml`）、`layout`、首页、结果页（全部状态 + 证据表 + 任务 details + 复制按钮）、静态页、403 页、404 页。
- 全部文案 en/zh 双语；静态内容页：`/why`、`/faq`、`/use`、`/what-this-is-not`、`/data`、`/about` 带一手来源链接。
- 视觉：米白纸 + 墨黑 + 信号橙；大号紧排标题、等宽仓库名、硬阴影输入框、墨色跑马灯、账本式名册、墨色页脚；响应式；`prefers-reduced-motion`。
- 测试：模板转义单测 + 页面快照断言（关键文案/状态/无未转义字符）。

### Task 11: 机读与传播件（`src/lib/badge.ts`、`src/lib/card.ts`、`src/lib/llms.ts`）
- 徽章 SVG（仓库/站点，含编号）；分享卡 SVG 与 PNG（resvg，失败时降级 SVG + 提示）；OG 元数据。
- `/llms.txt`、`/registry.json`、`/registry.csv`、`/changes.json`、`/snapshots/:date.json`。
- 测试：徽章 SVG 合法、卡片 PNG 魔数、CSV 转义、llms 含端点。

### Task 12: Web 路由（`src/app.ts`、`src/server.ts`、`src/lib/checker.ts`）
- 中间件：语言（`?lang` + cookie）、`TDM-Reservation: 1`、安全头、Anthropic UA 拦截（放行 `/robots.txt` 与 `/.well-known/*`，其余 403 页）。
- `/`、`/check`、`/t/*`（HTML + `.json` + Accept 协商；实时检查 + 限流；fork 跳转归并）、`/badge/*`、`/card/*`、`/registry.*`、`/changes.json`、`/snapshots/*`、`/robots.txt`、`/.well-known/tdmrep.json`、`/llms.txt`、六个静态页、`/healthz`、404。
- `createChecker`：缺条目或过期才实时扫；错误 → `unknown` 状态不落盘；并发去重。
- 测试：`tests/app.test.ts`（用假 checker + 临时数据目录，覆盖关键路径与 UA 拦截）。

### Task 13: 演示数据与本地验收
- `scripts/seed-demo.ts` 生成 `data-demo/registry.json`（虚构 demo 条目，覆盖全部状态）。
- 启动真实服务，curl 检查各端点；用浏览器截图检查首页/结果页/移动端并修视觉问题。
- 试跑真实扫描 `github.com/the-shop/mitnc`（若网络与限额允许），写入 `data/` 前先评估。

### Task 14: 交付物与最终验证
- `README.md`（运行、环境变量、部署、cron、签名密钥）、`.env.example`、`Dockerfile`、`deploy/` 示例（Caddy、cron、Cloudflare 片段）。
- 运行 `pnpm typecheck`、`pnpm test`、`pnpm scan`（demo）、curl 冒烟；提交。
