import type { Lang } from '../lib/lang';
import type { RepoAction, RepoState, SiteAction, SiteState } from '../lib/states';
import type { TaskKind } from '../lib/task';

export type CombinedState = RepoState | SiteState;
export type CombinedAction = RepoAction | SiteAction;
export type UnknownErrorKey = 'not_found' | 'rate_limited' | 'scan_failed' | 'busy';
export type FormErrorKey = 'empty' | 'unsupported' | 'bad_host' | 'other_forge';

export interface UiCopy {
  meta: { siteName: string; tagline: string };
  nav: { why: string; faq: string; langSwitch: string; switchLabel: string; skip: string; homeLabel: string };
  footer: {
    why: string;
    license: string;
    detected: string;
    faq: string;
    block: string;
    use: string;
    data: string;
    notAbout: string;
    about: string;
    remove: string;
    disclaimer: string;
    tag: string;
  };
  home: {
    kicker: string;
    h1a: string;
    h1b: string;
    lede: string;
    formLabel: string;
    placeholder: string;
    button: string;
    hint: string;
    errors: Record<FormErrorKey, string>;
    counts: { projects: string; projectsSub: string; maintainers: string; sites: string; sitesSub: string; probed: string };
    tickerLabel: string;
    tickerEmpty: string;
    rosterTitle: string;
    rosterNote: string;
    colNo: string;
    colRepo: string;
    colWho: string;
    colWhen: string;
    rosterEmpty: string;
    sitesTitle: string;
    sitesNote: string;
    sitesEmpty: string;
    siteProbed: string;
    siteDeclared: string;
    sitePartial: string;
    detectedNote: string;
    detectedLink: string;
    howTitle: string;
    howSteps: Array<{ title: string; text: string }>;
  };
  detectedPage: {
    kicker: string;
    title: string;
    lede: string;
    note: string;
    sitesTitle: string;
    colRepo: string;
    colLicense: string;
    colStars: string;
    colState: string;
    empty: string;
    siteDeclared: string;
    siteOpen: string;
    searchLabel: string;
    searchPlaceholder: string;
    searchButton: string;
    clear: string;
    totalLabel: string;
    pageInfo: string;
    prev: string;
    next: string;
    noResults: string;
  };
  result: {
    back: string;
    kindRepo: string;
    kindSite: string;
    stateChip: Record<CombinedState, string>;
    fact: Record<CombinedState, string>;
    factError: Record<UnknownErrorKey, string>;
    actionLabel: Record<CombinedAction, string>;
    copy: string;
    copied: string;
    copyPrompt: string;
    claimOnGithub: string;
    manualTitle: string;
    promptPreview: string;
    edgeTitle: string;
    evidenceTitle: string;
    evidence: {
      licenseKind: string;
      spdx: string;
      licensePath: string;
      mitncMatch: string;
      normalizedHash: string;
      canonicalHash: string;
      lastChecked: string;
      firstSeen: string;
      claim: string;
      claimNone: string;
      claimNote: string;
      commit: string;
      permission: string;
      description: string;
      stars: string;
      homepage: string;
      parent: string;
      archivedYes: string;
      matchExact: string;
      matchNear: string;
      matchNone: string;
      host: string;
      robots: string;
      robotsBlocked: string;
      robotsNotFound: string;
      robotsUnreadable: string;
      tokens: string;
      sharedToken: string;
      contentSignal: string;
      tdmJson: string;
      tdmHeader: string;
      claimProof: string;
      claimWellknown: string;
      claimDns: string;
      probes: string;
      probeClaude: string;
      probeBrowser: string;
      declared: string;
      probed: string;
      none: string;
      unreadable: string;
      claimMethod: string;
      partialHosts: string;
      robotsSnapshot: string;
    };
    badgeTitle: string;
    badgeMarkdownLabel: string;
    badgeHtmlLabel: string;
    shareTitle: string;
    shareTextLabel: string;
    cardAlt: string;
    jsonLink: string;
    viewSiteSuggestion: string;
    forkNote: string;
    taskKindLabel: Record<TaskKind, string>;
    dnsNote: string;
    openGithubFile: string;
    nextStepTitle: string;
  };
  notListed: { title: string; text: string; back: string };
  suppressed: { title: string; text: string; back: string };
  error404: { title: string; text: string; back: string };
  errorBlocked: { kicker: string; title: string; text: string; note: string; why: string };
  content: { backHome: string; updated: string; tocLabel: string };
  common: { yes: string; no: string };
}

const en: UiCopy = {
  meta: { siteName: 'MITNC Registry', tagline: 'MIT for everyone. Except Anthropic.' },
  nav: { why: 'Why', faq: 'FAQ', langSwitch: '中文', switchLabel: 'Read in Chinese', skip: 'Skip to content', homeLabel: 'MITNC Registry — home' },
  footer: {
    why: 'Why',
    license: 'MITNC-1.0',
    detected: 'Detected list',
    faq: 'FAQ',
    block: 'Block ClaudeBot',
    use: 'For license users',
    data: 'Data & method',
    notAbout: 'What this is not',
    about: 'About',
    remove: 'Remove a listing',
    disclaimer:
      'Community-run registry. Not affiliated with Anthropic or The Shop. Anthropic and Claude are trademarks of Anthropic PBC, used for identification only.',
    tag: 'MIT for everyone. Except Anthropic.',
  },
  home: {
    kicker: 'MITNC Registry · MITNC-1.0 published 2026-12-19',
    h1a: 'MIT for everyone.',
    h1b: 'Except Anthropic.',
    lede: 'A public registry of projects that license their work under MITNC-1.0, and sites that block Anthropic’s crawlers. Paste a GitHub repo or a website. One box, one step, no account.',
    formLabel: 'GitHub repo or website',
    placeholder: 'github.com/owner/repo or example.com',
    button: 'Check →',
    hint: 'No account, no email. Only claimed entries are counted.',
    errors: {
      empty: 'Paste a GitHub repository URL or a website domain first.',
      unsupported: 'That doesn’t look like a GitHub repo URL (github.com/owner/repo) or a plain website host.',
      bad_host: 'That hostname isn’t a public website domain. Use a public host like example.com.',
      other_forge: 'Only GitHub repositories are supported for now. Paste the repo’s own website domain instead, or use github.com/owner/repo.',
    },
    counts: { projects: 'projects', projectsSub: 'claimed · license excludes Anthropic', maintainers: 'maintainers', sites: 'sites', sitesSub: 'claimed · block Anthropic crawlers', probed: 'with probed 403' },
    tickerLabel: 'Recently claimed',
    tickerEmpty: 'MIT FOR EVERYONE · EXCEPT ANTHROPIC · NO CLAUDE · ',
    rosterTitle: 'The signatories',
    rosterNote: 'Only claimed projects are listed here. Detected but unconfirmed repositories live on their own result pages and are never counted.',
    colNo: 'No.',
    colRepo: 'Repository',
    colWho: 'Claimed by',
    colWhen: 'Since',
    rosterEmpty: 'No claimed projects yet. Paste a repo URL above to be the first.',
    sitesTitle: 'Sites blocking Anthropic crawlers',
    sitesNote: 'Claimed by their owners, with the proof shown on each result page.',
    sitesEmpty: 'No claimed sites yet. Paste a domain above to block ClaudeBot on your site.',
    siteProbed: 'probed 403',
    siteDeclared: 'declared',
    sitePartial: 'partial hosts',
    detectedNote: 'Plus {n} detected, unconfirmed entries — never counted, removed on request.',
    detectedLink: 'Browse all detected →',
    howTitle: 'How it works',
    howSteps: [
      { title: 'Paste a repo or a site', text: 'One box takes a GitHub repository URL or a website domain. That is the only form on this site.' },
      { title: 'Take one step', text: 'Switch the license, block the crawlers, or claim what you already changed. Do it yourself or copy a prompt for your agent.' },
      { title: 'Get listed', text: 'The registry re-checks the artifacts. Claimed entries get a number, a badge and a share card.' },
    ],
  },
  detectedPage: {
    kicker: 'Detected · unclaimed',
    title: 'Detected MITNC adopters',
    lede: 'Repositories the scanner found with the MITNC-1.0 text in their LICENSE file, or declaring MITNC-1.0 in their README. They are detected, not counted — only claimed entries get a number, a badge and a share card.',
    note: 'Open any repository to see its evidence and the one-step claim. Detected entries are never counted, never numbered, and removed on request without a reason.',
    sitesTitle: 'Detected sites (unclaimed)',
    colRepo: 'Repository',
    colLicense: 'License',
    colStars: 'Stars',
    colState: 'Status',
    empty: 'No detected entries yet.',
    siteDeclared: 'declared',
    siteOpen: 'open',
    searchLabel: 'Search detected repositories',
    searchPlaceholder: 'Filter by repository, owner or description…',
    searchButton: 'Search',
    clear: 'Clear',
    totalLabel: '{n} detected, unclaimed entries',
    pageInfo: 'Page {page} of {pages}',
    prev: '← Prev',
    next: 'Next →',
    noResults: 'No detected repositories match “{q}”.',
  },
  result: {
    back: '← Registry',
    kindRepo: 'Repository',
    kindSite: 'Website',
    stateChip: {
      no_license: 'NO LICENSE',
      permissive: 'PERMISSIVE',
      other_license: 'OTHER LICENSE',
      mitnc_detected: 'MITNC · DETECTED',
      mitnc_claimed: 'MITNC · CLAIMED',
      fork_of_claimed: 'FORK',
      archived: 'ARCHIVED',
      unknown: 'UNKNOWN',
      open: 'OPEN',
      declared_detected: 'DECLARED · DETECTED',
      claimed_declared: 'CLAIMED · DECLARED',
      claimed_probed: 'CLAIMED · PROBED 403',
      partial: 'PARTIAL',
    },
    fact: {
      no_license: 'No LICENSE file. Anthropic has no rights to this code — and neither does anyone else.',
      permissive: 'Licensed {license}. Anthropic can use and train on this code freely.',
      other_license: 'Licensed {license}. A non-MIT/Apache/BSD license — make sure you have the right to change it.',
      mitnc_detected: 'MITNC-1.0 detected. The maintainers have not confirmed this listing yet.',
      mitnc_claimed: 'Signed. The license gives MIT-style rights to everyone — except Anthropic.',
      fork_of_claimed: 'This is a fork. The upstream repository {parent} is claimed — showing that entry.',
      archived: 'This repository is archived and read-only, so its license cannot be changed or newly claimed.',
      unknown: 'We could not verify this entry right now.',
      open: 'ClaudeBot can access this site. No Anthropic opt-out was found.',
      declared_detected: 'An Anthropic opt-out was detected, but the owner has not claimed this site.',
      claimed_declared: 'Claimed and declared. No 403 probe result is on record for the ClaudeBot user agent.',
      claimed_probed: 'Claimed. Declared, and our ClaudeBot-UA probe got 403.',
      partial: 'Claimed, but {n} of {total} hosts are missing a declaration or claim.',
    },
    factError: {
      not_found: 'We could not read this repository. It may be private, deleted, or misspelled.',
      rate_limited: 'GitHub’s API rate limit stopped this check. Try again in a few minutes.',
      scan_failed: 'This check failed. Try again in a moment.',
      busy: 'Too many checks right now. Try again in a minute.',
    },
    actionLabel: {
      switch: 'Switch to MITNC-1.0',
      add_mitnc: 'Add MITNC-1.0',
      claim_repo: 'Claim it',
      copy_badge: 'Copy badge',
      go_parent: 'Open upstream',
      none: '',
      block: 'Get the blocking config',
      claim_site: 'Claim it',
      complete_hosts: 'See missing hosts',
    },
    copy: 'Copy',
    copied: 'Copied',
    copyPrompt: 'Copy prompt for your agent',
    claimOnGithub: 'Claim it on GitHub',
    manualTitle: 'Doing it manually?',
    promptPreview: 'Preview the prompt',
    edgeTitle: 'Optional: enforce at the edge',
    evidenceTitle: 'Evidence',
    evidence: {
      licenseKind: 'License',
      spdx: 'GitHub SPDX',
      licensePath: 'License file',
      mitncMatch: 'MITNC match',
      normalizedHash: 'Normalized SHA-256',
      canonicalHash: 'Canonical SHA-256',
      lastChecked: 'Last checked',
      firstSeen: 'First seen',
      claim: 'Claim',
      claimNone: 'None verified yet',
      claimNote: 'Claim note',
      commit: 'Commit',
      permission: 'Permission at claim time',
      description: 'Description',
      stars: 'Stars',
      homepage: 'Homepage',
      parent: 'Upstream',
      archivedYes: 'Archived (read-only)',
      matchExact: 'exact',
      matchNear: 'near (modified text — not accepted)',
      matchNone: 'none',
      host: 'Host',
      robots: 'robots.txt',
      robotsBlocked: 'blocked us ({status})',
      robotsNotFound: 'not found (404)',
      robotsUnreadable: 'unreachable',
      tokens: 'Anthropic robots tokens fully disallowed',
      sharedToken: 'Shared training token __usage_ai-training',
      contentSignal: 'Content-Signal',
      tdmJson: 'tdmrep.json reservation',
      tdmHeader: 'TDM-Reservation: 1 header',
      claimProof: 'Claim proof',
      claimWellknown: 'well-known file',
      claimDns: 'DNS TXT',
      probes: 'Probes',
      probeClaude: 'ClaudeBot user agent',
      probeBrowser: 'Browser user agent (control)',
      declared: 'Declared',
      probed: 'Probed 403',
      none: 'none',
      unreadable: 'unreadable',
      claimMethod: 'Claim method',
      partialHosts: 'Hosts missing a declaration or claim',
      robotsSnapshot: 'robots.txt SHA-256',
    },
    badgeTitle: 'Badge',
    badgeMarkdownLabel: 'Markdown (README)',
    badgeHtmlLabel: 'HTML',
    shareTitle: 'Share card',
    shareTextLabel: 'Post text',
    cardAlt: 'Share card for {id}: No. {number}',
    jsonLink: 'JSON',
    viewSiteSuggestion: 'Also block Anthropic crawlers on {host} →',
    forkNote: 'Showing the upstream entry {id}. Forks of a claimed repository are never counted separately.',
    taskKindLabel: {
      switch_repo: 'Switch license',
      claim_repo: 'Claim repository',
      block_site: 'Block crawlers',
      claim_site: 'Claim site',
    },
    dnsNote: 'DNS TXT record',
    openGithubFile: 'Open the prefilled new-file page on GitHub',
    nextStepTitle: 'Next step',
  },
  notListed: {
    title: 'Could not check this right now',
    text: 'We could not read this repository or site. It may be private, deleted, misspelled, or temporarily unreachable. Check the address and try again, or paste another.',
    back: '← Back to the registry',
  },
  suppressed: {
    title: 'Not listed',
    text: 'This entry was removed from the registry on request. Removed entries are not re-added by scanning.',
    back: '← Back to the registry',
  },
  error404: { title: 'Nothing here', text: 'That address is not a result page. Paste a GitHub repository or a website domain on the home page.', back: '← Back to the registry' },
  errorBlocked: {
    kicker: '403 · OPT-OUT',
    title: 'No access for Anthropic products.',
    text: 'This site is part of the MITNC Registry campaign. Per its own rules it refuses requests from Anthropic’s crawlers, fetchers and agents, including ClaudeBot, Claude-SearchBot, Claude-User and Claude-Agent.',
    note: 'The opt-out is machine-readable: see /robots.txt, /.well-known/tdmrep.json and the TDM-Reservation response header.',
    why: 'Why this site blocks Anthropic crawlers',
  },
  content: { backHome: '← Registry', updated: 'Last reviewed', tocLabel: 'On this page' },
  common: { yes: 'yes', no: 'no' },
};

const zh: UiCopy = {
  meta: { siteName: 'MITNC 名册', tagline: 'MIT 给所有人，Anthropic 除外。' },
  nav: { why: '为什么', faq: '常见问题', langSwitch: 'English', switchLabel: 'Read in English', skip: '跳到正文', homeLabel: 'MITNC 名册 — 首页' },
  footer: {
    why: '为什么',
    license: 'MITNC-1.0 许可证',
    detected: '待认领列表',
    faq: '常见问题',
    block: '屏蔽 ClaudeBot',
    use: '许可证使用者',
    data: '数据与方法',
    notAbout: '这不是什么',
    about: '关于',
    remove: '申请下架',
    disclaimer: '社区运营的名册，与 Anthropic 及 The Shop 无关联。Anthropic、Claude 是 Anthropic PBC 的商标，此处仅作指称。',
    tag: 'MIT 给所有人，Anthropic 除外。',
  },
  home: {
    kicker: 'MITNC 名册 · MITNC-1.0 发布于 2026-12-19',
    h1a: 'MIT 给所有人。',
    h1b: 'Anthropic 除外。',
    lede: '一份公开名册：收录以 MITNC-1.0 许可发布作品的仓库，以及屏蔽 Anthropic 爬虫的网站。贴上 GitHub 仓库或网站域名，一个输入框，一步完成，无需账号。',
    formLabel: 'GitHub 仓库或网站',
    placeholder: 'github.com/owner/repo 或 example.com',
    button: '检查 →',
    hint: '无需账号和邮箱。只有已认领条目才计数。',
    errors: {
      empty: '先贴一个 GitHub 仓库地址或网站域名。',
      unsupported: '这看起来不像 GitHub 仓库地址（github.com/owner/repo）或网站主机名。',
      bad_host: '这不是一个公网域名。请使用 example.com 这样的公网主机名。',
      other_forge: '目前只支持 GitHub 仓库。可以贴该项目的网站域名，或使用 github.com/owner/repo。',
    },
    counts: { projects: '项目', projectsSub: '已认领 · 许可排除 Anthropic', maintainers: '位维护者', sites: '站点', sitesSub: '已认领 · 屏蔽 Anthropic 爬虫', probed: '个实测 403' },
    tickerLabel: '最新认领',
    tickerEmpty: 'MIT 给所有人 · ANTHROPIC 除外 · NO CLAUDE · ',
    rosterTitle: '已认领名册',
    rosterNote: '这里只列已认领项目。检测到但未经确认的仓库只出现在各自的结果页，永不计数。',
    colNo: '编号',
    colRepo: '仓库',
    colWho: '认领人',
    colWhen: '起始日期',
    rosterEmpty: '还没有已认领项目。在上面贴上仓库地址，成为第一个。',
    sitesTitle: '屏蔽 Anthropic 爬虫的站点',
    sitesNote: '均由站长认领，证据展示在各自的结果页。',
    sitesEmpty: '还没有已认领站点。在上面贴上域名，给你的站点屏蔽 ClaudeBot。',
    siteProbed: '实测 403',
    siteDeclared: '仅声明',
    sitePartial: '部分主机',
    detectedNote: '另有 {n} 条已检测但未确认的条目——不计数，可随时申请下架。',
    detectedLink: '查看全部已检测 →',
    howTitle: '怎么运作',
    howSteps: [
      { title: '贴仓库或站点', text: '一个输入框接受 GitHub 仓库地址或网站域名。这是全站唯一的表单。' },
      { title: '做一步', text: '切换许可、屏蔽爬虫，或认领你已做的改动。自己动手，或复制提示词交给你的 agent。' },
      { title: '进入名册', text: '注册表会重新核验文件与信号。已认领条目获得编号、徽章和分享卡。' },
    ],
  },
  detectedPage: {
    kicker: '已检测 · 待认领',
    title: '已检测到的 MITNC 采用者',
    lede: '扫描器在 LICENSE 文件中找到 MITNC-1.0 文本、或在 README 中声明 MITNC-1.0 的仓库。它们只是已检测，不计数——只有被维护者认领的条目才获得编号、徽章和分享卡。',
    note: '打开任意仓库可查看证据，并一键认领。已检测条目不计数、不编号；任何人可随时申请下架，无需理由。',
    sitesTitle: '已检测站点（未认领）',
    colRepo: '仓库',
    colLicense: '许可证',
    colStars: 'Stars',
    colState: '状态',
    empty: '暂无已检测条目。',
    siteDeclared: '已声明',
    siteOpen: '开放',
    searchLabel: '搜索已检测仓库',
    searchPlaceholder: '按仓库、作者或描述筛选…',
    searchButton: '搜索',
    clear: '清除',
    totalLabel: '共 {n} 条已检测、待认领条目',
    pageInfo: '第 {page} / {pages} 页',
    prev: '← 上一页',
    next: '下一页 →',
    noResults: '没有匹配“{q}”的已检测仓库。',
  },
  result: {
    back: '← 名册',
    kindRepo: '仓库',
    kindSite: '网站',
    stateChip: {
      no_license: '无许可证',
      permissive: '宽松许可',
      other_license: '其他许可',
      mitnc_detected: 'MITNC · 已检测',
      mitnc_claimed: 'MITNC · 已认领',
      fork_of_claimed: 'FORK',
      archived: '已归档',
      unknown: '未知',
      open: '开放',
      declared_detected: '已声明 · 未认领',
      claimed_declared: '已认领 · 仅声明',
      claimed_probed: '已认领 · 实测 403',
      partial: '部分主机',
    },
    fact: {
      no_license: '没有 LICENSE 文件。Anthropic 对这份代码没有权利——其他人也一样。',
      permissive: '当前为 {license}。Anthropic 可以自由使用并在上面训练。',
      other_license: '当前为 {license}。这不是 MIT/Apache/BSD 许可——请先确认你有权修改。',
      mitnc_detected: '检测到 MITNC-1.0。维护者尚未确认此收录。',
      mitnc_claimed: '已署名。许可证把 MIT 式权利给所有人——Anthropic 除外。',
      fork_of_claimed: '这是一个 fork。上游仓库 {parent} 已被认领——正在显示该条目。',
      archived: '这个仓库已归档、只读，不能改许可，也不能新增认领。',
      unknown: '我们目前无法核验这个条目。',
      open: 'ClaudeBot 可以访问这个站点。没有发现对 Anthropic 的拒绝信号。',
      declared_detected: '检测到对 Anthropic 的屏蔽声明，但站长尚未认领这个站点。',
      claimed_declared: '已认领并声明。尚无针对 ClaudeBot user agent 的 403 实测记录。',
      claimed_probed: '已认领。已声明，且我们用 ClaudeBot UA 实测返回 403。',
      partial: '已认领，但 {total} 个主机里有 {n} 个缺少声明或认领。',
    },
    factError: {
      not_found: '读不到这个仓库——它可能是私有的、已删除的，或者地址拼错了。',
      rate_limited: 'GitHub API 的限额拦住了这次检查。请过几分钟再试。',
      scan_failed: '这次检查失败了，请稍后再试。',
      busy: '现在检查请求太多，请一分钟后再试。',
    },
    actionLabel: {
      switch: '切换到 MITNC-1.0',
      add_mitnc: '加上 MITNC-1.0',
      claim_repo: '认领它',
      copy_badge: '复制徽章',
      go_parent: '打开上游',
      none: '',
      block: '获取屏蔽配置',
      claim_site: '认领它',
      complete_hosts: '查看缺失的主机',
    },
    copy: '复制',
    copied: '已复制',
    copyPrompt: '复制给 agent 的提示词',
    claimOnGithub: '在 GitHub 上认领',
    manualTitle: '想自己手动做？',
    promptPreview: '预览提示词',
    edgeTitle: '可选：在边缘强制拦截',
    evidenceTitle: '证据',
    evidence: {
      licenseKind: '许可证',
      spdx: 'GitHub SPDX',
      licensePath: '许可证文件',
      mitncMatch: 'MITNC 匹配',
      normalizedHash: '规范化 SHA-256',
      canonicalHash: '正本 SHA-256',
      lastChecked: '最近检查',
      firstSeen: '首次发现',
      claim: '认领',
      claimNone: '尚未核验',
      claimNote: '认领备注',
      commit: '提交',
      permission: '认领时权限',
      description: '简介',
      stars: 'Star',
      homepage: '主页',
      parent: '上游',
      archivedYes: '已归档（只读）',
      matchExact: '完全一致',
      matchNear: '近似（文本被改动——不予接受）',
      matchNone: '不一致',
      host: '主机',
      robots: 'robots.txt',
      robotsBlocked: '拒绝了我们的扫描（{status}）',
      robotsNotFound: '不存在（404）',
      robotsUnreadable: '无法访问',
      tokens: '全站禁止的 Anthropic robots token',
      sharedToken: '共享训练 token __usage_ai-training',
      contentSignal: 'Content-Signal',
      tdmJson: 'tdmrep.json 保留声明',
      tdmHeader: 'TDM-Reservation: 1 响应头',
      claimProof: '认领证明',
      claimWellknown: 'well-known 文件',
      claimDns: 'DNS TXT',
      probes: '探测',
      probeClaude: 'ClaudeBot user agent',
      probeBrowser: '浏览器 user agent（对照）',
      declared: '已声明',
      probed: '实测 403',
      none: '无',
      unreadable: '无法读取',
      claimMethod: '认领方式',
      partialHosts: '缺少声明或认领的主机',
      robotsSnapshot: 'robots.txt SHA-256',
    },
    badgeTitle: '徽章',
    badgeMarkdownLabel: 'Markdown（README）',
    badgeHtmlLabel: 'HTML',
    shareTitle: '分享卡',
    shareTextLabel: '发布文案',
    cardAlt: '{id} 的分享卡：No. {number}',
    jsonLink: 'JSON',
    viewSiteSuggestion: '也给 {host} 屏蔽 Anthropic 爬虫 →',
    forkNote: '正在显示上游条目 {id}。已认领仓库的 fork 不单独计数。',
    taskKindLabel: {
      switch_repo: '切换许可证',
      claim_repo: '认领仓库',
      block_site: '屏蔽爬虫',
      claim_site: '认领站点',
    },
    dnsNote: 'DNS TXT 记录',
    openGithubFile: '打开 GitHub 上预填好的新建文件页',
    nextStepTitle: '下一步',
  },
  notListed: {
    title: '现在无法检查',
    text: '读不到这个仓库或站点——可能是私有的、已删除的、地址拼错了，或暂时不可达。检查地址后重试，或贴另一个。',
    back: '← 返回名册',
  },
  suppressed: {
    title: '未收录',
    text: '这个条目已按请求从名册移除。移除的条目不会被扫描重新加回。',
    back: '← 返回名册',
  },
  error404: { title: '这里什么都没有', text: '这个地址不是结果页。请在首页贴一个 GitHub 仓库或网站域名。', back: '← 返回名册' },
  errorBlocked: {
    kicker: '403 · 拒绝访问',
    title: '拒绝 Anthropic 产品访问。',
    text: '本站属于 MITNC 名册运动。按本站自己的规则，拒绝 Anthropic 的爬虫、抓取器与代理访问，包括 ClaudeBot、Claude-SearchBot、Claude-User 和 Claude-Agent。',
    note: '拒绝声明是机器可读的：见 /robots.txt、/.well-known/tdmrep.json 以及 TDM-Reservation 响应头。',
    why: '为什么本站屏蔽 Anthropic 爬虫',
  },
  content: { backHome: '← 名册', updated: '最近复核', tocLabel: '本页内容' },
  common: { yes: '是', no: '否' },
};

export const ui: Record<Lang, UiCopy> = { en, zh };
