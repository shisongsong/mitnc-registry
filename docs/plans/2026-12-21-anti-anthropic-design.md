# MITNC Registry / No Claude — 设计文档

日期：2026-12-21
状态：已与需求方逐轮确认，待进入实现规划

## 1. 背景与定位

MITNC-1.0（MIT + NO CLAUDE）于 2026-12-19 发布：对所有人授予 MIT 式权利，唯独把 Anthropic PBC 及其关联方、为其实施行为的个人与自动化系统列为 Excluded Party，不允许抓取、训练、微调、蒸馏、评测、生成合成数据，并声明欧盟 DSM 指令第 4(3) 条意义上的文本与数据挖掘保留。

本站不是许可证的官方站，也不重复解释许可证。本站做两件许可证仓库做不到的事：

1. **把散落在仓库里的 LICENSE 变成可验证的集体名册**：项目切换 / 认领，网站屏蔽 Anthropic 爬虫 / 认领。
2. **把加入动作压缩成一个入口**，并让网页、人类和 AI agent 都能走完。

两条线（license、crawlers）共用一套状态机、一个输入框、一份名册、一组徽章。

## 2. 原则（硬规则）

1. **只用已有说法**：MITNC、No Claude、Anthropic、ClaudeBot、switch、block、claim、opt out。不自造比喻或黑话。
2. **签名即产物，任何人可核验**：计数只认公开可读的 LICENSE 与真实 HTTP 响应；证据（原文、哈希、时间、实测结果）全部可复核。
3. **同意优先**：未认领 = 未表态。只有已认领项目进入头数、编号、徽章、分享件和任何“已有 N 个项目加入”的句子。
4. **诚实**：只写实测到的事实，不写结论性大词（如“已阻断”“法律禁止”）；明确写出这不是什么。
5. **一个入口**：全站只有一个表单（首页输入框）。生成器、体检、认领、邀请都不是独立入口，只是结果页的分支。
6. **人在环、agent 执行、站点核验**：网站不运行 agent、不做站内聊天；同一动作定义一次，人点、agent 提示词、机器 JSON 是同一状态机的三个出口。
7. **不收集**：无邮箱、无账号、无会话、无统计脚本、无追踪像素。

## 3. 品牌与固定文案

- 名称：`MITNC` / `No Claude`（不另造运动名）。
- 域名：候选 `mitnc.org`、`noclau.de`，待定。
- 主张：`MIT for everyone. Except Anthropic.` / 中文：`MIT 给所有人，Anthropic 除外。`
- 首屏：`N projects have signed: their license excludes Anthropic.` 下方唯一输入框。
- 按钮：`Switch your repo to MITNC` / `Block ClaudeBot on your site`（作为输入框内的占位提示，不是并列按钮）。
- 计数标签：`N repos · M maintainers · K sites listed`；站点另示 `X with ClaudeBot blocked`。数字全部限定为已认领。
- 分享文案：`My code is MIT for everyone. Except Anthropic.` 一句加链接。
- 徽章：仓库 `MITNC · NO CLAUDE`，站点 `ClaudeBot blocked`；已认领可带 `No. N`。
- 成员状态：`仅声明` / `实测 403`（含义见 §6.3）。
- 语言：英文为主，中文同步（页面、分享件、提示词）。

## 4. 信息架构

一期页面：

| 路径 | 作用 |
|---|---|
| `/` | 唯一输入框 + 已认领计数 + 已认领名册（分页/搜索） |
| `/t/github.com/<owner>/<repo>`（`.json`） | 仓库结果页 |
| `/t/<host>`（`.json`） | 站点结果页 |
| `/why` | 诉求、时间线、一手来源、诉求满足后的处理 |
| `/faq` | 含“用 Claude 改 MITNC 项目不违约（2(c)）”“为什么屏蔽 Claude 却允许其他 AI 读站” |
| `/what-this-is-not` | 非 OSI 开源、未判例、robots 不是法律墙、不隶属任何一方 |
| `/use` | 许可证使用者合规清单（仅复述文本，不构成法律意见） |
| `/data` | 公开数据说明、方法、局限、快照与变更流 |
| `/about` | 运营者、联系方式、开源仓库、签名公钥 |
| `/llms.txt` | 机器入口与 agent 行为规则 |

页脚固定：`Why`、`FAQ`、`For license users`、`Data`、`What this is not`、`Remove a listing`（GitHub issue 模板）、`语言切换`、声明：

> Community-run registry. Not affiliated with Anthropic or The Shop. Anthropic and Claude are trademarks of Anthropic PBC, used for identification only.

首页不设导航，仅 logo + `Why` + `FAQ`。

## 5. 状态机

输入框接受两种值：`github.com/{owner}/{repo}`（正则校验，不抓取）或站点主机名（可带 scheme/路径，归一化为 host）。其余输入返回格式说明。

### 5.1 仓库状态与唯一主操作

| state | 页面事实 | 主操作 |
|---|---|---|
| `no_license` | 无 LICENSE — Anthropic 没有权利，别人也没有 | 加上 MITNC-1.0 |
| `permissive` | 当前 MIT/Apache/BSD — Anthropic 可自由使用 | 切到 MITNC |
| `other_license` | 当前为其他许可 — 改许可前先确认权利 | 阅读切换步骤（同样步骤，带提醒） |
| `mitnc_detected` | 已在检测区，维护者未确认 | 认领它 |
| `mitnc_claimed` | `No. N · since <date>` | 复制徽章 |
| `fork_of_claimed` | 指向上游条目 | 去上游 |
| `archived` | 已归档 — 不能切换，MITNC 可认领 | 视情况认领/无 |
| `unknown` | 私有 / 不存在 / 扫描被挡 / 不可读 | 无按钮，说明原因 |

### 5.2 站点状态与唯一主操作

| state | 页面事实 | 主操作 |
|---|---|---|
| `open` | ClaudeBot 可访问 | 生成屏蔽配置 |
| `declared_detected` | 检测到屏蔽声明，未认领 | 认领它 |
| `claimed_declared` | 已认领 · 仅声明 | 复制徽章 |
| `claimed_probed` | 已认领 · 实测 403 | 复制徽章 |
| `partial` | 部分主机已验证（列表 `3/5`） | 补齐其余主机 |
| `unknown` | 我们读取被拒 / 不可达 | 无按钮，说明原因，不计入 |

规则：每个状态一句事实；最多一个主按钮和一个次操作（分享卡片 / 查看证据）；其余是正文链接。任何状态不得是死路。

### 5.3 认领

**仓库**（替代 OAuth，无登录）：

1. 维护者在结果页点 `认领它` → 打开 GitHub 预填文件名与内容的 new-file 页面 → 提交 `.mitnc.json`（内容最小：`{"mitnc":"1.0"}`）。
2. 注册表核验同时满足：文件在默认分支；仓库不是“父仓库已认领”的 fork；引入该文件的 commit 在 GitHub API 中关联到的账号当前对仓库有 write/admin 权限。不读取原始 author/committer 邮箱。
3. 不允许直推时走 PR：agent 开分支与 PR，人合并，以合并后的 commit 为准。
4. 退出：删除文件或撤回权限，下次复扫降级；已发出的 MITNC 授权不收回。

**站点**：二选一，证明域名控制即可。

- 文件 `https://<host>/.well-known/mitnc-site.json`，内容 `{"mitnc":"1.0","claim":"site"}`；或
- DNS TXT `_mitnc.<host> TXT "v=mitnc1"`。

每个主机独立认领与复验；结果页按主机列状态；每日复验失败自动降级。域名侧 agent 通常无法独立完成，界面明示“需要你完成最后一步”。

### 5.4 下架与抑制

任何人可通过 GitHub issue 模板要求下架任一未认领条目或已认领条目（无需理由，不公开记录细节）。下架 URL 进入抑制表，扫描永不再加。已认领条目下架即取消编号与徽章。

## 6. 检测与核验

### 6.1 许可证判定

- 只认 `MITNC-1.0`。规范化文本（去版权行、去行尾空白、合并空白）后比对正本，且必须命中标题与 Section 2 特征短语（`Excluded Party`、`NO CLAUDE`、`MITNC-1.0`）。
- 证据记录：规范化文本 SHA-256、命中特征串、原文 URL、最近一次 commit、检测时间、判定方法。
- 近似变体（Apache + No Claude 等）不自动通过，显示为 `other_license`。

### 6.2 发现来源

GitHub 的 license 字段对 MITNC 只会显示 Other，无法按许可筛选。发现是尽力而为，不承诺全量：

1. 导入已谈妥授权的第三方数据源；
2. `mitnc` topic；
3. 包元数据 `LicenseRef-MITNC-1.0`；
4. 仓库内 `.mitnc.json`；
5. 仓库搜索/代码搜索命中特征串后按 6.1 复核。

头数只来自已认领；前四条命中的未认领仓库进入检测区。

### 6.3 站点信号与实测

声明层（逐项记录命中与快照）：

- robots.txt：按 RFC 9309 解析（分组、最长匹配、具名组覆盖 `*`、注释）。命中 `ClaudeBot`、`Claude-SearchBot`、`Claude-User`（以及 `Claude-Agent`，注明 robots 不可靠）、共享 token `__usage_ai-training`、`Content-Signal:`（Cloudflare）均按独立信号列出。判定“全站禁止”须 `/` 被 Disallow 且无更宽 Allow 重开。
- `/.well-known/tdmrep.json` 命中 `tdm-reservation: 1`；或响应头 `TDM-Reservation: 1` / meta 同名；`X-Robots-Tag` 仅作补充记录。

实测层（仅作事实陈述）：

1. 用 UA `ClaudeBot` 请求目标首页与 `/robots.txt`，记录状态码；
2. 对照请求：普通浏览器 UA 必须为 2xx，且站点未对 `*` 全拦，否则不附加标签；
3. 得到 403/429 者标注：`对 ClaudeBot UA 返回 403，实测 <date>`。

按 Anthropic IP 列表做的边缘拦截无法从外部验证，页面不标注；扫描器自身被 403 的记为 `unknown`。

### 6.4 复验与降级

- 每日复扫全部条目（仓库 LICENSE 与 commit、站点 robots/tdm/header 与探测、认领证明）。
- 变化即更新并写入变更流；LICENSE 改回、删除、仓库转私有、认领文件消失均自动降级；不可达超过阈值移出头数并标 `last verified`。
- 编号按认领时间分配，仅发给已认领且非 fork 归并的条目；条目下架后编号不再复用。

## 7. Agent 友好

### 7.1 同一动作的三个出口

结果页每次计算得到 `{state, evidence, next_action, task}`：

- 人：主按钮；无 agent 者展开“手动步骤”（复制文本、网页编辑器、`gh` 命令）。
- agent：`Copy prompt for your agent`。提示词自包含，以内嵌方式带齐目标文件全文（如 MITNC-1.0 全文、`.mitnc.json`、生成好的 robots 片段与 tdmrep.json），agent 不需要访问本站。
- 机器：结果 URL 加 `.json` 或 `Accept: application/json` 返回同一结构。

### 7.2 提示词规则（固定模板）

```
Read the instructions below and do the task for <canonical id>.
Goal: <one line>.
1. Ask me for explicit confirmation before changing files or committing.
2. Stop and list contributors/third-party code if the repo isn't mine to relicense.
3. Touch only the listed files; keep third-party notices.
4. Do not fetch any other URL. After committing, tell me the result page URL to check.
```

- 只回显经格式校验的 canonical id；绝不回显来自仓库、README、外部页面的文本。
- 切换任务的停止规则：若 git 历史存在其他贡献者或 vendored 第三方代码，停下并列出，不重新许可。
- 认领任务的预置条件：只对用户明确拥有的仓库操作，不替用户向他人仓库开 issue 或 PR，不批量操作，不自动发帖。
- 核验不交给 agent：提交后由注册表回扫，维护者打开结果页查看，或后续自行读取 `.json`。`task.verify` 字段面向主动来读的非 Anthropic agent，提示词不使用它。
- 限流只回 `Retry-After`；本站 robots 按运动规则拒绝 Anthropic 抓取，故不设计任何依赖 Claude 访问本站的步骤。

### 7.3 机器入口

- `/llms.txt`：一句话说明、页面与端点清单、状态定义、agent 行为规则（先征得同意、不群发、不索要凭据、遇 403 停止并转告用户）。
- 所有结果页 SSR，无 JS 也可读。
- 数据端点：`/t/<id>.json`、`/t/<id>`、`/registry.json`、`/registry.csv`、`/changes.json`、`/snapshots/YYYY-MM-DD.json`。
- 任务包结构固定，不增删未经文档化的字段。

## 8. 屏蔽配置产品化（站点结果页正文）

生成器按托管平台给出一份推荐配置（默认全量屏蔽 Anthropic，不设并列选项；仅拉黑训练爬虫 ClaudeBot 的“最低档”放在“高级 / 自选”里）：

- robots.txt：`ClaudeBot`、`Claude-SearchBot`、`Claude-User`、`__usage_ai-training` 各自成组的 `Disallow: /`；可选附 `Content-Signal`。
- `/.well-known/tdmrep.json`：`[{"location":"/","tdm-reservation":1}]`。
- 响应头：`TDM-Reservation: 1`。
- 边缘规则片段：Cloudflare Worker / nginx map / Caddy / Vercel / Netlify；另注明“只封 IP 不可靠，且会妨碍对方读取 robots.txt”。
- 多主机：逐个列出、逐个验证。
- 不能改 robots 的托管平台：明说做不到，只提供分享卡。

## 9. 传播

- **README 徽章**：自绘 SVG，带条目标识与（已认领）编号，点击回结果页。
- **动态 OG 图与分享卡片**：仓库、站点条目各一张，含名称、`No. N`、日期、方法：`My code is MIT for everyone. Except Anthropic.` 仅已认领生成。
- **首页名册与计数**：只放已认领；实时“最近认领”时间线、按 star/时间排序，手机截屏可读。
- **原始数据报告**：周期性从注册表计算（采用率、robots 各 token 比例），附方法与 CSV；不做“谁还没加入”名单。
- **邀请**：结果页与分享件带 `?ref=<canonical id>` 归因（v1.1）；只做正向的“邀请人”标记，不列未加入者、不自动 @。
- 禁止：分享解锁、假倒计时、邮件收集、自动发帖、扫榜挂人。

## 10. 诉求与终点

`/why` 顶部：`What we ask`——一条具体、可核对的要求（对内部模型适用与公众相同的预训练研究限制，或不对公众研究者设限），附一手来源与复核日期；`What happens if it's met`：横幅显示 `Demand met on <date>`，名册转存档、计数冻结并标日期、徽章保留为许可证徽章并附注；新认领仍复核但不再用抗议措辞。

## 11. 不做什么（本期）

- 不做站内聊天机器人、“AI 模式”、MCP server、CLI（JSON API 是唯一机器面；MCP 只做 1:1 包装留到以后）。
- 不做账号、OAuth、会话、token。
- 不做 GitHub App 自动发 PR、org 批量页（二期，仍是同一输入框的延伸）。
- 不做排行式“谁还没加入”、不收集邮箱、不做统计脚本。

## 12. 工程与治理

- 输入解析：仓库仅 `github.com/{owner}/{repo}` 正则；站点仅主机名 + 可选路径。站点抓取：DNS 解析后拒私网/回环/链路本地/多播/ULA 地址，直连已解析 IP，仅 80/443，最多同注册域重定向 2 次，超时 3 秒，结果缓存并按 IP 限流。
- 站点开源；每日快照用仓库公开的 Ed25519 密钥签名后发 Release，历史快照不可改写。
- `/about` 写明运营者与联系方式；无第三方脚本；服务器日志仅保留短期错误日志。

## 13. 待定项

- 域名与部署托管；
- 诉求的具体措辞与复核日期（需要和许可证一方及社区对齐后再写死）；
- 中文页默认语言策略；
- 第三方数据源导入的授权方式；
- `?ref=` 归因与 `/registry` 展示细节留到实现规划时定。

## 14. 术语表（全站统一）

| 中文 | 英文 | 含义 |
|---|---|---|
| 认领 | claim | 维护者/站长通过文件或 DNS 证明归属 |
| 已认领 | claimed | 进入头数、编号、徽章、分享件 |
| 检测到 | detected | 自动发现但未表态，仅展示，不发声 |
| 仅声明 | declared | 解析到屏蔽信号，未实测 |
| 实测 403 | probed 403 | 对照条件下对 ClaudeBot UA 实测返回 403，页面为事实陈述 |
| 切换 | switch | 仓库许可改为 MITNC-1.0 |
| 屏蔽 | block | 站点拒绝 Anthropic 爬虫/抓取 |
| 任务包 | task | 结果页 `.json` 中给 agent 的结构化操作 |
| 下架 | removal | 停止收录；已认领者同时失去编号与徽章 |

## 15. 视觉方向：Checkpoint 403（2026-12-22）

- 理念：站点本身就是 ClaudeBot 撞上的那道闸口——「拦截 / 拒绝通行 / 公开门禁日志」。因此不用温暖纸感与衬线编辑风，改用**安全标识系统**：碳黑底 `#0b0c09`、高可视黄 `#efff00`、警示橙红 `#ff4a24`（仅用于拒绝/错误）。
- 字体：Anton（窄体工业展示字，内联 woff2，无外部请求）承担标题与数字；IBM Plex Mono 承担数据、标签与代码；正文用系统无衬线 + 中文黑体 Heavy。
- 记忆点：顶部/底部的斜纹警戒带、首屏的 `403 / FORBIDDEN` 门禁读数卡、条目行 hover 整行变黄、站点结果页的双线「403 BLOCKED」印章、`/why` 等静态页是黑底上的米白「公告纸」。
- 证据区是一张米白「检查单」，黄色荧光标记只给通过项；分享卡与徽章同步新风格（分享卡内嵌 Anton TTF 供 resvg 渲染）。
