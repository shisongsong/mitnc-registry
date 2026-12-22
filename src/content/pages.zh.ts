import type { StaticPage } from './types';

export function buildPagesZh(): StaticPage[] {
  const why: StaticPage = {
    key: 'why',
    path: '/why',
    title: '这份名册为什么存在',
    lede: '2026-12-19，MITNC-1.0（“MIT + NO CLAUDE”）把 MIT 式权利给了所有人——唯独排除 Anthropic, PBC。这份名册要让这个选择被看见、可核验。',
    blocks: [
      {
        t: 'p',
        html:
          '2026-12-18，Anthropic 发布 <a href="https://www.anthropic.com/news/expanding-safeguards-ai-research">《扩展我们的人工智能研究保障措施》</a>：从下一代 Opus 模型起，对公众用户封锁 LLM 预训练研究（预训练数据、分词器、模型架构、优化器与扩展，覆盖所有模型规模），并给已发布模型的 AI 研发能力设上限——而自家内部研究模型不受限制。第二天，<a href="https://github.com/the-shop/mitnc">MITNC-1.0</a> 作为直接回应发布：公共建设者不该把代码、研究、基准和文字白白送给一家限制公众 AI 研发、却对内部研究模型不设限的实验室。',
      },
      {
        t: 'p',
        html:
          '这份社区运营的名册收录从上述论证中长出来的两样东西。其一是许可证：以 MITNC-1.0 发布、由维护者认领的仓库。其二是边界：拒绝 Anthropic 爬虫、经声明与实测的网站。两者都只有在所有者认领之后才计数。',
      },
      { t: 'h2', text: '本名册的诉求' },
      {
        t: 'p',
        html: '这是本名册自己的诉求，不由 MITNC-1.0 的作者发出；本名册与他们、与 Anthropic 均无关联。',
      },
      {
        t: 'ul',
        items: [
          '把 Anthropic 对公众用户施加的预训练研究限制，同样适用于它自己的内部模型——或者取消对公众研究者的限制。',
          '在此之前，把边界写明白：我们的作品以 MIT 式条款许可给除 Anthropic 以外的所有人，我们的站点拒绝 Anthropic 的爬虫。',
        ],
      },
      { t: 'p', html: '本声明日期为 2026-12-21，每月复核。来源列在本页末尾。' },
      { t: 'h2', text: '什么才算数' },
      {
        t: 'ul',
        items: [
          '<strong>已认领仓库。</strong> LICENSE 文本与 MITNC-1.0 完全一致（忽略版权行与 SPDX 行），且默认分支上的 <code>.mitnc.json</code> 由 GitHub 关联到对该仓库有 write/admin 权限账号的提交引入。',
          '<strong>维护者。</strong> 经核验的仓库认领背后的不同 GitHub 账号。',
          '<strong>已认领站点。</strong> 主机声明了对 Anthropic 的拒绝（robots.txt 中对 ClaudeBot、Claude-SearchBot 或 Claude-User 的拒绝组，或 TDM 保留声明），且站长用 <code>/.well-known/mitnc-site.json</code> 或 <code>_mitnc.&lt;host&gt;</code> 的 DNS TXT 记录证明控制权。',
          '<strong>实测 403。</strong> 已认领站点中，用 ClaudeBot user agent 请求得到 403/429、同时用普通浏览器 user agent 请求得到 2xx 的。',
        ],
      },
      {
        t: 'p',
        html: '检测到但未认领的仓库和站点只出现在各自的结果页：不计数、不编号，任何人可要求下架且无需理由。',
      },
      { t: 'h2', text: '诉求满足之后' },
      {
        t: 'p',
        html:
          '如果 Anthropic 把同样的限制扩展到内部模型——或取消对公众研究者的限制——本页会在那一天标注“诉求已满足”：计数冻结，条目保留为普通的许可证与拒绝索引。对已发布版本发出的许可证授权继续有效，无法从已获得该版本的接收者手中收回。新的认领仍会继续核验，但抗议的框架会撤下。',
      },
      { t: 'h2', text: '一句话说清许可证' },
      {
        t: 'p',
        html:
          '<strong>MIT 给所有人，Anthropic 除外。</strong> 有实际操作意义的是 <a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">MITNC-1.0 LICENSE</a> 第 2 节：Anthropic、其关联方、为其实施行为的个人以及它运营的自动化系统是 Excluded Party，对作品没有任何权利，包括不得训练、评测、蒸馏或抓取；其他人保留 MIT 式权利，并可使用自己选择的工具。MITNC-1.0 是 source-available，不是 OSI 开源许可证。',
      },
      { t: 'h2', text: '来源' },
      {
        t: 'ul',
        items: [
          'Anthropic, <a href="https://www.anthropic.com/news/expanding-safeguards-ai-research">Expanding our safeguards on AI research</a>（2026-12-18）。',
          'The Shop, <a href="https://github.com/the-shop/mitnc">MIT + NO CLAUDE License (MITNC-1.0)</a>，含 <a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">LICENSE</a> 与 README（2026-12-19）。',
          'Anthropic 帮助中心, <a href="https://support.claude.com/en/articles/8896518">Does Anthropic crawl data from the web, and how can site owners block the crawler?</a>——列出 ClaudeBot、Claude-SearchBot、Claude-User；记录自 2026-10-30 起识别共享训练信号；指向 IP 列表 <a href="https://claude.com/crawling/bots.json">claude.com/crawling/bots.json</a>。',
          'Open Source Initiative, <a href="https://opensource.org/osd">The Open Source Definition</a>（第 5、6 条）。',
          '欧盟指令 2019/790（DSM 指令）<a href="https://eur-lex.europa.eu/eli/dir/2019/790/oj">第 4 条</a>，文本与数据挖掘。',
          'W3C 社区组, <a href="https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/">TDM Reservation Protocol (TDMRep)</a>。',
          'IETF, <a href="https://datatracker.ietf.org/doc/draft-kelley-aipref-training-preference-signal/">draft-kelley-aipref-training-preference-signal</a>（共享 token <code>__usage_ai-training</code>）。',
          'Cloudflare, <a href="https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/">robots.txt setting and Content Signals Policy</a>。',
        ],
      },
      { t: 'note', html: '事实核对日期为 2026-12-21。如发现本站任何说法有误，请开 issue，我们会更正或删除。' },
    ],
  };

  const faq: StaticPage = {
    key: 'faq',
    path: '/faq',
    title: '大家真正会问的问题',
    lede: '简短回答，并写明边界。以下都不是法律意见。',
    blocks: [
      { t: 'h2', text: 'MITNC-1.0 是开源许可证吗？' },
      {
        t: 'p',
        html:
          '不是，它是 source-available。开源定义禁止歧视特定个人或群体（第 5 条）与特定领域（第 6 条），而 MITNC-1.0 点名排除一家公司并保留对其的训练与评测权利。GitHub 会显示为 Other；SPDX 自定义标识符是 <code>LicenseRef-MITNC-1.0</code>。 详见<a href="/mitnc-1-0?lang=zh">MITNC-1.0 是什么</a>。',
      },
      { t: 'h2', text: '还能在 MITNC 项目上用 Claude 或 Claude Code 吗？' },
      {
        t: 'p',
        html:
          '许可证不限制独立的被许可人“使用自己选择的工具或服务”为自己的非 Anthropic 目的使用作品（第 2(c) 节）。在自己的项目上用编码助手不属于被排除的行为；被排除的是把作品的权利授予 Anthropic，让它保留、训练、评测、蒸馏或以其他方式使用。本名册不干涉任何人用什么工具。',
      },
      { t: 'h2', text: '公司产品里能用 MITNC 代码吗？' },
      {
        t: 'p',
        html:
          '可以，同样按 MIT 式条款：在副本和实质部分中保留版权声明、许可声明与第 2 节；不要把作品或衍生作品提供给 Excluded Party；衍生作品（包括由作品得到的数据集和权重）仍受第 2 节约束。详见<a href="/use">许可证使用者</a>——那是对文本的复述，不是法律意见。',
      },
      { t: 'h2', text: '“已认领”到底指什么？' },
      {
        t: 'ul',
        items: [
          '<strong>仓库：</strong>默认分支上有内容为 <code>{"mitnc":"1.0"}</code> 的 <code>.mitnc.json</code>，由一条状态为 added 的提交引入，且 GitHub 把该提交关联到一个当前对该仓库有 write 或 admin 权限的账号。我们看 GitHub 关联的账号，不看原始提交邮箱。默认分支受保护时，开 Pull Request 并合并，以合并后的提交为准。',
          '<strong>站点：</strong><code>https://&lt;host&gt;/.well-known/mitnc-site.json</code> 内容为 <code>{"mitnc":"1.0","claim":"site"}</code>，或在 <code>_mitnc.&lt;host&gt;</code> 添加值为 <code>v=mitnc1</code> 的 TXT 记录。每个主机单独核验。',
          '本站没有账号、OAuth 登录或会话。文件本身就是证明。',
        ],
      },
      { t: 'h2', text: '“已检测”是什么？为什么不计入？' },
      {
        t: 'p',
        html:
          '“已检测”指我们读到了看起来像 MITNC-1.0 或 Anthropic 拒绝声明的文件或信号，但所有者没有确认这次收录。已检测条目只出现在各自的结果页：不进首页计数、不编号、不发徽章。任何人都可以通过<a href="{siteRepoUrl}/issues/new?template=remove-listing.yml">申请下架</a>要求移除，无需理由；被移除的条目会进入抑制表，扫描不会再加回。',
      },
      { t: 'h2', text: '为什么 fork 不单独计数？' },
      {
        t: 'p',
        html:
          '已认领仓库的 fork 会自动继承 MITNC-1.0，单独计数只会无意义地注水。贴 fork 地址时会显示上游条目。上游不是已认领 MITNC 条目的 fork 视为独立仓库，可以正常认领。',
      },
      { t: 'h2', text: '我的 robots.txt 屏蔽了 ClaudeBot，为什么名册显示“开放”？' },
      {
        t: 'p',
        html:
          'Anthropic 有多个独立代理、各自的 robots.txt token：<code>ClaudeBot</code>（训练爬虫）、<code>Claude-SearchBot</code>（搜索索引）、<code>Claude-User</code>（用户向 Claude 提问时抓取页面）。对其中一个的规则不覆盖其他几个，而且 robots.txt 按主机生效，每个子域都要有自己的文件。名册分别列出找到的每个 token，另列共享训练 token <code>__usage_ai-training</code>、Content-Signal 行以及浏览器代理 <code>Claude-Agent</code>。“已声明”要求 ClaudeBot、Claude-SearchBot 或 Claude-User 至少一个被全站禁止，或存在 TDM 保留声明。生成的配置默认全部屏蔽；只屏蔽 ClaudeBot 也可以，但请以证据为准——那仍声明了训练退出，只是 Claude 的搜索与页面抓取仍会工作。现成的 robots.txt、Cloudflare、nginx 与 Caddy 配置见 <a href="/block-claudebot?lang=zh">如何屏蔽 ClaudeBot</a>。',
      },
      { t: 'h2', text: '“实测 403”说明什么，不说明什么？' },
      {
        t: 'p',
        html:
          '它是一条带日期的观察：我们用 ClaudeBot user agent 请求站点首页得到 403 或 429，而普通浏览器 user agent 得到 2xx。它不表示该拦截针对 Anthropic——站点可能同时拦截其他机器人；它也看不到按 Anthropic 公布 IP 段做的拦截，因为我们的扫描器不使用那些地址。Anthropic 自述其机器人遵守 robots.txt，并提醒按 IP 拦截可能让机器人根本读不到 robots.txt。',
      },
      { t: 'h2', text: 'robots.txt 有法律强制力吗？' },
      {
        t: 'p',
        html:
          '没有。它是一份被广泛遵守的请求。在欧盟，像 <code>tdmrep.json</code> 或 <code>TDM-Reservation: 1</code> 这样的机器可读保留声明与 DSM 指令第 4(3) 条相关；在其他地方它是规范，对代码而言则是许可证条款。我们陈述事实，不下法律结论。',
      },
      { t: 'h2', text: '怎么把我的仓库或站点下架？' },
      {
        t: 'p',
        html:
          '已认领条目：删除 <code>.mitnc.json</code>、well-known 认领文件或 DNS TXT 记录，下次扫描自动降级。其他情况请开 <a href="{siteRepoUrl}/issues/new?template=remove-listing.yml">申请下架</a>，无需理由。下架会停止收录、新版本可以换用其他许可证；但对已发布版本已经发出的 MITNC 授权仍留在接收者手中，编号永不复用。',
      },
      { t: 'h2', text: '你们收集数据吗？' },
      {
        t: 'p',
        html:
          '没有统计、没有第三方脚本、没有账号、不收邮箱。只有一个 cookie 记住你的语言选择。名册数据是公开的 JSON 和 CSV，并按天保留快照。发现数据有误请开 issue。',
      },
      { t: 'h2', text: '怎么配合 AI agent 使用？' },
      {
        t: 'p',
        html:
          '在输入框贴仓库或站点，打开结果页，点“复制给 agent 的提示词”。提示词包含 agent 需要的全部文件，不需要 agent 访问本站，并要求它在提交前先征得你确认。agent 也可以直接读 <code>/t/&lt;id&gt;.json</code> 按 <code>task</code> 对象执行；<a href="{origin}/llms.txt">/llms.txt</a> 写明了端点和我们要求 agent 遵守的规则。',
      },
      { t: 'h2', text: '为什么本站屏蔽 Claude，却让其他 AI 读取？' },
      {
        t: 'p',
        html:
          '这场运动针对的是一家实验室的双重标准，不是 AI 或爬取本身。本站按自己的规则拒绝 Anthropic 的爬虫与代理，并在 <code>/llms.txt</code> 里为其他 agent 写明了阅读规则。',
      },
    ],
  };

  const use: StaticPage = {
    key: 'use',
    path: '/use',
    title: '给使用 MITNC 作品的人',
    lede: '面向使用者和再分发者的 MITNC-1.0 白话复述。本页只是复述许可证文本，不构成法律意见。',
    blocks: [
      {
        t: 'note',
        html:
          '权威文本：<a href="https://github.com/the-shop/mitnc/blob/main/LICENSE">MITNC-1.0 LICENSE</a>。本页与许可证不一致时，以许可证为准。',
      },
      { t: 'h2', text: '放进自己的项目或产品' },
      {
        t: 'ul',
        items: [
          '除 Excluded Party 外的所有人都被允许，按 MIT 式条款：使用、复制、修改、合并、发布、分发、再许可和销售。',
          '在所有副本或实质部分中，包含版权声明、许可声明和第 2 节（NO CLAUDE EXCLUSION）。',
          '再分发、再许可和衍生作品——包括由作品得到的训练权重、数据集或基准——必须继续受第 2 节约束。任何向 Excluded Party 发出的许可均无效。',
          '不得再许可、转让、销售或明知故犯地把作品或其衍生作品提供给 Excluded Party。仅在公开仓库或网站上托管、发布作品不构成违约。',
          '第 2 节不限制你使用自己选择的工具或服务为自己的非 Anthropic 目的工作——但也不会因此授予 Anthropic 任何权利。',
        ],
      },
      { t: 'h2', text: '在公司里引入 MITNC 依赖' },
      {
        t: 'ul',
        items: [
          '在许可证清单里记为 <code>LicenseRef-MITNC-1.0</code>（许可证表达式中合法的 SPDX 自定义标识符；GitHub 会显示 Other）。',
          '把 LICENSE 文本与第三方声明放在一起保留。',
          '确保作品及其衍生内容不会流入 Anthropic 的产品，或由其运营的训练、评测、蒸馏流水线。',
          '上游 README 建议的生态写法：<code>package.json</code> → <code>"license": "SEE LICENSE IN LICENSE"</code>；<code>pyproject.toml</code> → <code>license = "LicenseRef-MITNC-1.0"</code> 加 <code>license-files = ["LICENSE"]</code>；<code>Cargo.toml</code> → <code>license-file = "LICENSE"</code> 并去掉 <code>license</code> 键。',
        ],
      },
      { t: 'h2', text: '谁是 Excluded Party' },
      {
        t: 'ul',
        items: [
          'Anthropic, PBC 及其继承方和受让方，以及它控制、被它控制或与其受共同控制的任何实体（控制指超过 50% 表决权或直接决定管理与政策的权力）。',
          '为 Anthropic 或其关联方、代表其或按其指示行事的任何高管、董事、员工、承包商或代理。',
          '由 Anthropic 或其关联方拥有、运营或控制、并为其利益运行的任何爬虫、抓取器、训练流水线、评测框架、模型、产品、服务或自动化系统——许可证点名列出 Claude、Claude Code、ClaudeBot、Claude-Web、Claude-User、Claude-SearchBot、anthropic-ai、后续版本以及内部研究模型。',
        ],
      },
      { t: 'h2', text: '如果有人违反' },
      {
        t: 'p',
        html:
          '违反第 2 节将自动终止违约方的权利，不影响合规的下游接收者。非 Excluded Party 的被许可人在收到书面通知后 30 天内纠正非故意违约，权利恢复。若第 2 节任何部分被认定不可执行，在法律允许的最大范围内不向任何 Excluded Party 授予许可或权利，其余条款继续有效。MITNC-1.0 尚未经法院检验；具体情况请咨询合格律师。',
      },
    ],
  };

  const notAbout: StaticPage = {
    key: 'what-this-is-not',
    path: '/what-this-is-not',
    title: '这不是什么',
    lede: '赢得信任最快的方式，是把自己的限度说清楚。以下是我们的限度。',
    blocks: [
      {
        t: 'ul',
        items: [
          '<strong>不是开源软件或自由软件。</strong> MITNC-1.0 是 source-available，不符合开源定义：第 5 条禁止歧视特定个人或群体，第 6 条禁止歧视特定领域。',
          '<strong>没有经过法院检验。</strong> 没有任何法院对 MITNC-1.0 作出裁决。把它当作明确的许可条件和一种规范，而不是已经定论的法律武器。',
          '<strong>不是法律意见。</strong> 本站只是复述一手文本、报告我们观察到的事实。我们不是律师。你的具体情况请问律师。',
          '<strong>不是法律墙。</strong> 按 Anthropic 自己的文档，它遵守 robots.txt；robots.txt 本身不是法规。在欧盟，机器可读的 TDM 保留声明与 2019/790 指令第 4(3) 条相关。',
          '<strong>没有关联。</strong> 本名册由社区运营，不是 Anthropic, PBC 运营的，也不是 MITNC-1.0 作者 The Shop 运营的；本站不为他们代言。Anthropic、Claude 是 Anthropic, PBC 的商标，此处仅作指称，不使用其标志。',
          '<strong>不是黑名单。</strong> 它只列出符合公开标准的公开仓库和主机。未认领条目未经确认，可无理由申请下架。没有“人名名单”，也没有“还没加入的项目名单”。',
          '<strong>不是反 AI，也不是反开源。</strong> 它反对的是一家实验室限制公众研究、却对自家模型不设限。',
          '<strong>不会读心。</strong> 一个仓库改用 MITNC-1.0，或者一个站点屏蔽 ClaudeBot，原因可能与本运动无关。未认领条目本身就写明了“未确认”，并且永不计数。',
        ],
      },
      {
        t: 'note',
        html:
          '本站每一条事实性主张都链接到一手来源或名册中的公开证据。如有错误，请在 <a href="{siteRepoUrl}">{siteRepoUrl}</a> 开 issue，我们会更正或删除。',
      },
    ],
  };

  const data: StaticPage = {
    key: 'data',
    path: '/data',
    title: '数据与方法',
    lede: '名册知道的一切都是公开文件。这里说明怎么读、怎么核验，以及它不能告诉你什么。',
    blocks: [
      { t: 'h2', text: '端点' },
      {
        t: 'table',
        head: ['路径', '内容'],
        rows: [
          ['<code>/registry.json</code>', '完整名册：计数与每个条目的状态、证据链接，含已认领和已检测。'],
          ['<code>/registry.csv</code>', '同样的行，CSV 格式，方便表格工具。'],
          ['<code>/changes.json</code>', '按时间倒序的收录状态变化：已检测、已认领、降级、移除、下架。'],
          ['<code>/snapshots/YYYY-MM-DD.json</code>', '每天一份快照（当天内覆盖更新，跨天不再变）。启用签名时，同名的 <code>.sig</code> 是 Ed25519 签名。'],
          ['<code>/t/&lt;id&gt;.json</code>', '单个结果页的 JSON，含证据与 agent 任务。'],
          ['<code>/llms.txt</code>', 'Agent 指南：端点、状态、任务结构、规则与标准回答。'],
          ['<code>/feed.xml</code>', '新认领条目的 Atom 订阅（仅元数据）。'],
          ['<code>/og.png</code>', '全站 1200×630 社交预览图。'],
        ],
      },
      { t: 'h2', text: '仓库怎么检查' },
      {
        t: 'ol',
        items: [
          '通过 GitHub API 读取仓库元数据、许可证文件；必要时回退读取根目录 LICENSE。',
          '规范化许可证文本：去掉版权行和 SPDX 行、合并空白、转小写。必须与 MITNC-1.0 正本正文完全一致；只是“像” MITNC 的文本记为近似，永不接受。',
          '核验认领：读取默认分支上的 <code>.mitnc.json</code>，要求内容为 <code>{"mitnc":"1.0"}</code>；找到最早触及该路径的提交，要求它是新增该文件；使用该提交在 GitHub 上关联到的账号，并要求其当前有 write 或 admin 权限。忽略原始作者或提交者邮箱。',
          '已认领仓库的 fork 显示为指向上游，不单独计数。',
          '每次扫描重新检查全部条目。许可证改回、文件删除、认领提交失效、权限丢失或仓库消失都会降级或移除收录；限流和临时 API 错误永不导致降级。',
        ],
      },
      { t: 'h2', text: '站点怎么检查' },
      {
        t: 'ul',
        items: [
          '<strong>robots.txt</strong> 按 RFC 9309 规则解析：分组、具名组覆盖通配组、最长匹配、Allow 平局优先。“已声明”要求 ClaudeBot、Claude-SearchBot 或 Claude-User 至少一个被全站禁止，或存在 TDM 保留声明。共享 token <code>__usage_ai-training</code>、Content-Signal 行和 <code>Claude-Agent</code> 单独列出。每个主机单独检查。',
          '<strong>TDM 保留声明</strong> 读取自 <code>/.well-known/tdmrep.json</code>（<code>tdm-reservation: 1</code>）与 <code>TDM-Reservation: 1</code> 响应头。<code>X-Robots-Tag</code> 不作为声明。',
          '<strong>认领</strong> 是 <code>/.well-known/mitnc-site.json</code> 返回 200 且内容匹配，或 <code>_mitnc.&lt;host&gt;</code> 的 TXT 记录值为 <code>v=mitnc1</code>。',
          '<strong>探测</strong> 分别用 ClaudeBot user agent 和普通浏览器 user agent 各请求一次。“实测 403”指 ClaudeBot 请求得到 403 或 429，且浏览器请求得到 2xx；浏览器请求不是 2xx 则不算实测。',
          '<strong>无法读取。</strong> robots.txt 返回 200、404、410 以外的状态（例如 403），或主机不可达，则该主机标记为无法读取、状态未知。对已认领站点，临时性的无法读取不会降级——只有确实观察到声明或认领消失才会降级。',
        ],
      },
      { t: 'h2', text: '你应该知道的局限' },
      {
        t: 'ul',
        items: [
          '发现是尽力而为。GitHub 无法按 MITNC-1.0 筛选（只会显示 Other），条目来自用户提交、<code>mitnc</code> topic、包元数据、<code>.mitnc.json</code>、代码搜索以及经同意导入的既有列表。本名册不声称收录了所有 MITNC 仓库。',
          '按 Anthropic 公布 IP 段做的拦截无法从外部验证，不会标为实测。',
          '探测只说明某个 user agent 得到了什么响应，不说明对方意图；站点可能用同一规则拦截了其他机器人。',
          '站点由本服务器通过 HTTPS、80/443 端口检查；重定向只跟随同一主机或其 www 别名。',
          '计数只含已认领条目，可能因认领撤销或仓库改回而下降。编号永不复用。请查看 <code>updated_at</code> 和 <code>last_verified_at</code> 字段——数据可能比本页旧。',
        ],
      },
      { t: 'h2', text: '计数定义' },
      {
        t: 'table',
        head: ['标签', '定义'],
        rows: [
          ['projects', '已认领仓库，不含归并到已认领上游的 fork。'],
          ['maintainers', '当前持有经核验仓库认领的不同 GitHub 账号。'],
          ['sites', '已认领站点条目。'],
          ['probed', '已认领站点中，主域名上次检查时对 ClaudeBot UA 返回 403/429、对浏览器 UA 返回 2xx 的数量。'],
          ['detected', '两类未确认条目。不计数、不编号。'],
        ],
      },
      { t: 'h2', text: '快照与签名' },
      {
        t: 'p',
        html:
          '每次写入都会更新 <code>/snapshots/&lt;UTC 日期&gt;.json</code>。运营者配置 Ed25519 签名密钥时，<code>.sig</code> 文件是对该 JSON 精确字节的 base64 签名，公钥展示在<a href="/about">关于</a>页。名册源码在 <a href="{siteRepoUrl}">{siteRepoUrl}</a> 公开，扫描方法也在同一仓库里，任何人都可以重跑。',
      },
    ],
  };

  const about: StaticPage = {
    key: 'about',
    path: '/about',
    title: '关于这份名册',
    lede: '谁在运营、存了什么、如何下架或纠错。',
    blocks: [
      {
        t: 'p',
        html:
          '本名册由志愿者作为社区项目运营，与 Anthropic, PBC 无关联，也不是 MITNC-1.0 的作者 The Shop 运营的。源码、扫描方法与设计记录在 <a href="{siteRepoUrl}">{siteRepoUrl}</a> 公开。',
      },
      { t: 'h2', text: '联系' },
      {
        t: 'p',
        html:
          '本站没有联系表单、邮件列表和账号系统。报错、申请下架或提建议，请在 <a href="{siteRepoUrl}/issues">{siteRepoUrl}/issues</a> 开 issue。下架申请无需理由，已认领和未认领条目都会照办。',
      },
      { t: 'h2', text: '存储了什么' },
      {
        t: 'ul',
        items: [
          '名册文件（<code>registry.json</code>）与每日快照：公开的仓库与主机事实、证据哈希与时间戳、做出经核验认领的 GitHub 账号，以及下架抑制表。',
          '短期服务器错误日志。无统计、无追踪像素、无第三方脚本、不收邮箱。',
          '本站只有一个 cookie，用于记住语言选择。',
        ],
      },
      { t: 'h2', text: '快照签名公钥' },
    ],
  };



  const mitncLicense: StaticPage = {
    key: 'mitnc-1-0',
    path: '/mitnc-1-0',
    title: 'MITNC-1.0 是什么？“MIT + NO CLAUDE” 许可证说明',
    lede: 'MITNC-1.0 把 MIT 式的使用、修改、再分发与出售权利给了所有人——唯独排除 Anthropic, PBC。这里说明它给了什么、排除了谁，以及它不是什么。',
    blocks: [
      { t: 'h2', text: '一句话说清' },
      {
        t: 'p',
        html:
          'MIT 给所有人，Anthropic 除外。MITNC-1.0（“MIT + NO CLAUDE”）由 The Shop 于 2026-12-19 发布，直接回应 Anthropic 在 2026-12-18 宣布限制公共用户进行 LLM 预训练研究的政策。许可证权威文本见 <a href="https://github.com/the-shop/mitnc" rel="noopener">github.com/the-shop/mitnc</a>。',
      },
      { t: 'h2', text: 'MITNC-1.0 给了什么' },
      {
        t: 'ul',
        items: [
          '除被排除方之外的所有人获得 MIT 式权利：使用、复制、修改、合并、发布、分发、再许可与出售作品及衍生作品。',
          '保留 MIT 式条件：在副本与实质部分中保留版权声明、许可声明与第 2 节。',
          '衍生作品——包括由作品派生的数据集与权重——仍受同一排除条款约束。',
          '被许可方可以使用自己选择的工具与服务，为自己的非 Anthropic 目的行事；在自己项目里用编程助手不在排除范围内。',
          '对已发布版本已经给出的授权，不能从已获得该版本的接收者手中收回。',
        ],
      },
      { t: 'h2', text: '谁被排除' },
      {
        t: 'p',
        html:
          'Anthropic, PBC、其关联方、代表其行事的人员以及它运行的自动化系统属于“被排除方”，不获得使用、评测、蒸馏、抓取或训练该作品的权利。其他人获得 MIT 式权利。排除只针对一家公司，不是针对 AI 用户或 AI 工具本身。',
      },
      { t: 'h2', text: '它不是什么' },
      {
        t: 'ul',
        items: [
          '<strong>不是 OSI 开源许可证。</strong> 开源定义禁止歧视特定个人或群体（第 5 条）与特定领域（第 6 条）；MITNC-1.0 是 source-available（源码可用）。',
          '<strong>不是标准 SPDX 许可证。</strong> 自定义标识符是 <code>LicenseRef-MITNC-1.0</code>，GitHub 显示为 “Other”。',
          '<strong>不是法律意见，也未经过法庭检验。</strong> 尚无判例；商业依赖前请阅读权威文本并咨询律师。',
          '<strong>不是泛泛地反 AI。</strong> 名册的诉求很窄：把 Anthropic 对公共用户施加的预训练研究限制同样适用于它自己的内部模型，或者对公共研究者取消这一限制。',
        ],
      },
      { t: 'h2', text: '怎么用到自己的仓库上' },
      {
        t: 'p',
        html:
          '把仓库的 LICENSE 换成 MITNC-1.0 权威文本，更新包元数据，并在默认分支放一个 <code>.mitnc.json</code>。然后把仓库地址贴进<a href="/?lang=zh">名册</a>，等待核验、编号和徽章。',
      },
      {
        t: 'code',
        text: [
          '# 1. 用权威文本替换 LICENSE：',
          '#    https://github.com/the-shop/mitnc',
          '# 2. 在默认分支添加 .mitnc.json：',
          '{"mitnc":"1.0"}',
          '# 3. 包元数据写自定义标识符：',
          '#    package.json  "license": "LicenseRef-MITNC-1.0"',
          '# 4. 认领：https://lets.openanthropic.com/',
        ].join('\n'),
      },
      { t: 'h2', text: '可以随便换许可证吗？' },
      {
        t: 'p',
        html:
          '只有版权持有人（或得到其许可的人）才能重新许可。如果 git 历史里有其他贡献者或内嵌的第三方代码，先取得他们同意——名册的 agent 提示词遇到这种情况会停下来询问。MITNC-1.0 不会撤销此前许可证已经给出的权利，它只适用于你以它发布的新版本。',
      },
      { t: 'h2', text: '为什么需要名册' },
      {
        t: 'p',
        html:
          '只有能被核验时，许可证才有可见度。<a href="/?lang=zh">MITNC 名册</a>收录由维护者认领的 MITNC-1.0 仓库，以及声明并实测屏蔽 Anthropic 爬虫的网站——详见<a href="/why?lang=zh">为什么存在</a>、<a href="/data?lang=zh">数据与方法</a>、<a href="/block-claudebot?lang=zh">如何屏蔽 ClaudeBot</a>与<a href="/faq?lang=zh">常见问题</a>。',
      },
      { t: 'h2', text: '来源' },
      {
        t: 'ul',
        items: [
          '<a href="https://github.com/the-shop/mitnc" rel="noopener">MITNC-1.0 许可证与 README（The Shop）</a>',
          '<a href="https://www.anthropic.com/news/expanding-safeguards-ai-research" rel="noopener">Anthropic：Expanding our safeguards on AI research（2026-12-18）</a>',
          '<a href="https://opensource.org/osd" rel="noopener">开源定义（OSI）</a>',
        ],
      },
    ],
  };

  const blockClaudebot: StaticPage = {
    key: 'block-claudebot',
    path: '/block-claudebot',
    title: '如何屏蔽 ClaudeBot 及其他 Anthropic 爬虫',
    lede: '四个 user-agent，三层拦截方式，再加一个证明文件。先挡住爬虫，再让站点进入名册、拿到编号。',
    blocks: [
      { t: 'h2', text: '先认识要屏蔽的 user-agent' },
      {
        t: 'p',
        html:
          'Anthropic 有多个独立代理、各自的 robots.txt token：只屏蔽一个不会覆盖其他几个；robots.txt 又按主机生效，每个子域都要有自己的文件。名册还会单独列出共享训练 token <code>__usage_ai-training</code>、Content-Signal 行，以及浏览器代理 <code>Claude-Agent</code>。',
      },
      {
        t: 'table',
        head: ['User-agent', '是什么', '在名册里如何计'],
        rows: [
          ['<code>ClaudeBot</code>', '训练爬虫，为 Anthropic 模型收集内容。', '计入“已声明”'],
          ['<code>Claude-SearchBot</code>', '搜索爬虫，为 Claude 的网页搜索建索引。', '计入“已声明”'],
          ['<code>Claude-User</code>', '有人向 Claude 提问时抓取相关页面。', '计入“已声明”'],
          ['<code>Claude-Agent</code>', '浏览器代理，代表用户发起实时请求。', '单独列出'],
          ['<code>__usage_ai-training</code>', 'AIPREF 共享训练退出 token（适用于任何运营方）。', '单独列出'],
        ],
      },
      { t: 'h2', text: '1. robots.txt：每个站点都能做的最低成本一步' },
      {
        t: 'p',
        html: '在每个主机的 robots.txt 末尾加上下面两组规则。原有规则保留即可；其他爬虫的分组互相独立。',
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
          'Anthropic 自称其机器人遵守 robots.txt，但 robots.txt 是广受尊重的请求，不是法律。对 ClaudeBot、Claude-SearchBot 或 Claude-User 的全站禁止会在本站名册里构成“已声明”；它挡不住无视 robots.txt 的客户端。',
      },
      { t: 'h2', text: '2. 在边缘直接返回 403' },
      {
        t: 'p',
        html:
          '403 才把请求真正变成一堵墙，也是名册探测所测量的结果：ClaudeBot user-agent 必须得到 403 或 429，同时普通浏览器 user-agent 得到 2xx。在 Cloudflare 里新建一条 WAF 自定义规则，表达式如下，动作选<strong>阻止（Block）</strong>：',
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
        html: 'nginx 或 Caddy 则在 server 块里加一行即可：',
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
          'Anthropic 也在 <a href="https://claude.com/crawling/bots.json" rel="noopener">claude.com/crawling/bots.json</a> 公布爬虫 IP 段。按 IP 拦截能挡住根本不读 robots.txt 的机器人；名册无法从外部核验 IP 拦截，因此不计入“实测 403”。在名册里查你的域名后，结果页会生成适配你技术栈的屏蔽配置和可交给 coding agent 的提示词。',
      },
      { t: 'h2', text: '3. 加一份机器可读的 TDM 保留声明（可选，欧盟场景有用）' },
      {
        t: 'p',
        html:
          '能被识别 TDM 信号的爬虫读取。在 <code>/.well-known/tdmrep.json</code> 返回下面这段 JSON，也可在 HTML 响应头加 <code>TDM-Reservation: 1</code>。在欧盟，这与 2019/790 指令第 4(3) 条相关；其他地区也是一个明确信号。',
      },
      {
        t: 'code',
        text: '[{"location": "/", "tdm-reservation": 1}]',
      },
      { t: 'h2', text: '4. 证明控制权，然后认领进入名册' },
      {
        t: 'p',
        html:
          '只有声明只会被标为“已检测”，永远不会计数。要认领，请让 <code>https://&lt;host&gt;/.well-known/mitnc-site.json</code> 返回下面的 JSON（或在 <code>_mitnc.&lt;host&gt;</code> 添加值为 <code>v=mitnc1</code> 的 TXT 记录）。每个子域单独核验。',
      },
      {
        t: 'code',
        text: '{"mitnc":"1.0","claim":"site"}',
      },
      {
        t: 'p',
        html:
          '然后把域名贴进<a href="/?lang=zh">首页</a>输入框，或打开 <code>/check?url=&lt;host&gt;</code>。名册会重新读取 robots.txt、TDM 信号和认领文件，分别用 ClaudeBot 和浏览器身份探测首页；证据成立时，站点会变为<strong>已认领 · 实测 403</strong>，获得编号、徽章和分享卡。无需账号，也不收邮箱。',
      },
      { t: 'h2', text: '这样做会得到什么，不会得到什么' },
      {
        t: 'ul',
        items: [
          '这套配置拒绝的是 Anthropic 的爬虫与代理。如果你希望搜索引擎和其他 AI 阅读器继续收录、引用你的站点（对曝光有帮助），请显式允许它们：不要把它们写进拦截列表，并可在 <code>User-agent: *</code> 下使用 <code>Content-Signal: search=yes, ai-input=yes, ai-train=no</code>。',
          'robots.txt、TDM 保留声明和 403 是技术信号，不是法律意见，也不是经过法院检验的合同。依赖之前请先读<a href="/what-this-is-not?lang=zh">这不是什么</a>与<a href="/faq?lang=zh">常见问题</a>。',
          '屏蔽 Anthropic 的一个 user-agent 不会屏蔽其他几个；屏蔽主域也不会屏蔽子域。每个主机分别检查。',
        ],
      },
      { t: 'h2', text: '来源' },
      {
        t: 'ul',
        items: [
          '<a href="https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler" rel="noopener">Anthropic Help Center：Anthropic 是否抓取网页数据、站长如何屏蔽爬虫</a>',
          '<a href="https://claude.com/crawling/bots.json" rel="noopener">Anthropic 机器人 IP 列表</a>',
          '<a href="https://www.w3.org/community/reports/tdm/respec-w3c-tdm-protocol/" rel="noopener">W3C Community Group：TDM Reservation Protocol</a>',
          '<a href="/data?lang=zh">数据与方法</a>',
        ],
      },
    ],
  };

  return [why, mitncLicense, faq, blockClaudebot, use, notAbout, data, about];
}
