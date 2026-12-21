import { buildNewFileUrl } from './ids';
import { MITNC_LICENSE_TEMPLATE } from './mitnc-text';
import { CLAIM_FILE_CONTENT, DNS_CLAIM_TOKEN, SITE_CLAIM_CONTENT, TDMREP_CONTENT } from './mitnc-files';
import { recommendedRobotsSnippet } from './robots';
import type { RepoState, SiteState } from './states';
import type { Lang } from './lang';

export type { Lang };

export type TaskKind = 'switch_repo' | 'claim_repo' | 'block_site' | 'claim_site';
export type TaskFileAction = 'replace' | 'create' | 'edit';

export interface TaskFileView {
  path: string;
  action: TaskFileAction;
  instructions: string;
  content?: string;
}

export interface TaskView {
  kind: TaskKind;
  id: string;
  title: string;
  goal: string;
  preconditions: string[];
  stop_if: string[];
  files: TaskFileView[];
  post: string;
  result_page: string;
  result_json: string;
  prompt: string;
  caution: boolean;
  new_file_url?: string;
  dns_record?: { name: string; type: 'TXT'; value: string };
  manual: Array<{ label: string; text?: string; href?: string }>;
  edge_snippets?: Array<{ label: string; code: string }>;
}

export interface TaskInput {
  id: string;
  kind: 'repo' | 'site';
  state: RepoState | SiteState;
  lang: Lang;
  origin: string;
  owner?: string;
  name?: string;
  defaultBranch?: string;
}

interface PromptParts {
  id: string;
  title: string;
  goal: string;
  preconditions: string[];
  stopIf: string[];
  files: TaskFileView[];
  post: string;
}

const RULES: Record<Lang, string[]> = {
  en: [
    'Ask me for explicit confirmation before creating, changing, or committing any file.',
    'Work only on {id}. Stop and tell me if any precondition or stop condition below is not true.',
    'Touch only the files listed below. Keep third-party notices and existing rules intact.',
    'Do not fetch any other URL. When done, tell me which result page to open.',
  ],
  zh: [
    '在创建、修改或提交任何文件之前，先向我明确确认。',
    '只处理 {id}。下面的前置条件或停止条件有任何不成立，停下并告诉我。',
    '只改动下面列出的文件，保留第三方声明和现有规则。',
    '不要访问任何其他 URL。完成后告诉我应该打开哪个结果页。',
  ],
};

const LABELS: Record<Lang, { rules: string; pre: string; stop: string; files: string; action: Record<TaskFileAction, string>; done: string }> = {
  en: {
    rules: 'Rules:',
    pre: 'Preconditions:',
    stop: 'Stop and tell me instead of proceeding if:',
    files: 'Files:',
    action: { replace: 'replace', create: 'create', edit: 'edit' },
    done: 'After finishing: tell me to open {url} so I can check the result.',
  },
  zh: {
    rules: '规则：',
    pre: '前置条件：',
    stop: '如遇以下情况，不要继续，停下并告诉我：',
    files: '文件：',
    action: { replace: '替换', create: '新建', edit: '编辑' },
    done: '完成后：告诉我打开 {url} 查看结果。',
  },
};

function buildPrompt(lang: Lang, parts: PromptParts): string {
  const L = LABELS[lang];
  const lines: string[] = [];
  lines.push(`Task: ${parts.title} (${parts.id})`);
  lines.push('');
  lines.push(parts.goal);
  lines.push('');
  lines.push(L.rules);
  RULES[lang].forEach((rule, index) => lines.push(`${index + 1}. ${rule.replace('{id}', parts.id)}`));
  if (parts.preconditions.length > 0) {
    lines.push('');
    lines.push(L.pre);
    for (const item of parts.preconditions) lines.push(`- ${item}`);
  }
  if (parts.stopIf.length > 0) {
    lines.push('');
    lines.push(L.stop);
    for (const item of parts.stopIf) lines.push(`- ${item}`);
  }
  lines.push('');
  lines.push(L.files);
  for (const file of parts.files) {
    lines.push('');
    lines.push(`--- ${file.path} [${L.action[file.action]}] ---`);
    lines.push(file.instructions);
    if (file.content !== undefined) {
      lines.push('');
      lines.push(file.content);
    }
  }
  lines.push('');
  lines.push(parts.post);
  return lines.join('\n');
}

function edgeSnippets(lang: Lang): Array<{ label: string; code: string }> {
  const note = lang === 'zh' ? '（可选）强制拦截：仅按 UA 拦截，按 Anthropic 公布的 IP 做拦截不可靠，且可能妨碍对方读取 robots.txt。' : '(Optional) Enforcement: UA matching only. Blocking by Anthropic IP ranges is unreliable and can stop the bot from reading your robots.txt.';
  return [
    { label: `nginx — ${note}`, code: `if ($http_user_agent ~* "(ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent)") { return 403; }` },
    {
      label: 'Caddy',
      code: `@anthropic header_regexp User-Agent (?i)(ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent)\nrespond @anthropic "This site opts out of Anthropic access. See robots.txt." 403`,
    },
    {
      label: 'Cloudflare Worker',
      code: `export default {\n  async fetch(request) {\n    const ua = request.headers.get("user-agent") || "";\n    if (/ClaudeBot|Claude-SearchBot|Claude-User|Claude-Agent/i.test(ua)) {\n      return new Response("This site opts out of Anthropic access. See robots.txt.\\n", { status: 403 });\n    }\n    return fetch(request);\n  },\n};`,
    },
  ];
}

export function buildTask(input: TaskInput): TaskView | null {
  const { id, kind, state, lang, origin } = input;
  const resultPage = `${origin}/t/${id}`;
  const resultJson = `${origin}/t/${id}.json`;
  const isZh = lang === 'zh';
  const base = { id, result_page: resultPage, result_json: resultJson };

  if (kind === 'repo') {
    const owner = input.owner ?? id.split('/')[1] ?? '';
    const name = input.name ?? id.split('/')[2] ?? '';
    const defaultBranch = input.defaultBranch || 'main';

    if (state === 'permissive' || state === 'other_license' || state === 'no_license') {
      const addOnly = state === 'no_license';
      const caution = state === 'other_license';
      const title = addOnly ? (isZh ? '给这个仓库加上 MITNC-1.0' : 'Add MITNC-1.0 to this repo') : isZh ? '把这个仓库切换到 MITNC-1.0' : 'Switch this repo to MITNC-1.0';
      const goal = addOnly
        ? isZh
          ? '这个仓库目前没有许可证：包括 Anthropic 在内，任何人都没有使用权利。MITNC-1.0 让它向除 Anthropic 以外的所有人开放。'
          : 'This repo has no license: today nobody, including Anthropic, has rights to it. MITNC-1.0 opens it to everyone except Anthropic.'
        : isZh
          ? '把许可证替换为 MITNC-1.0：MIT 给所有人，Anthropic 除外。'
          : 'Replace the license with MITNC-1.0: MIT for everyone, except Anthropic.';
      const preconditions: string[] = [
        isZh ? '我持有版权，或已获得修改这个仓库许可证的许可。' : 'I hold the copyright or have permission to change this repository’s license.',
      ];
      if (caution) {
        preconditions.unshift(
          isZh
            ? '这个仓库当前使用的不是 MIT/Apache/BSD 许可证。只有版权人或获许可的人才能改许可——请先向我确认。'
            : 'This repo currently uses a non-MIT/Apache/BSD license. Only a copyright holder or someone with permission can relicense it — confirm this with me first.',
        );
      }
      const stopIf = [
        isZh
          ? 'git 历史里存在其他贡献者，或仓库包含需要改动声明的第三方代码——先停下并列出发现的内容。'
          : 'git history shows contributors other than me, or the repo bundles third-party code whose notices would need to change — stop and list what you found.',
      ];
      const files: TaskFileView[] = [
        {
          path: 'LICENSE',
          action: addOnly ? 'create' : 'replace',
          instructions: addOnly
            ? isZh
              ? '在仓库根目录新建这个文件，内容如下。把版权行里的 <YOUR NAME OR ORGANIZATION> 替换为仓库所有者或我的名字。'
              : 'Create this file at the repo root with the text below. In the copyright line, replace <YOUR NAME OR ORGANIZATION> with the repo owner or my name.'
            : isZh
              ? '用下面的文本整体替换此文件（不存在则新建）。把版权行里的 <YOUR NAME OR ORGANIZATION> 替换为仓库所有者或我的名字。'
              : 'Replace the whole file with the text below (create it if missing). In the copyright line, replace <YOUR NAME OR ORGANIZATION> with the repo owner or my name.',
          content: MITNC_LICENSE_TEMPLATE,
        },
        {
          path: 'package.json / pyproject.toml / Cargo.toml (only the ones that exist)',
          action: 'edit',
          instructions: isZh
            ? '若存在 package.json，把 "license" 设为 "SEE LICENSE IN LICENSE"。若存在 pyproject.toml，把 license 设为 "LicenseRef-MITNC-1.0" 并加上 license-files = ["LICENSE"]。若存在 Cargo.toml，把 license-file 设为 "LICENSE" 并删除已有的 license = "..." 键。都不存在则跳过。其他文件一律不动。'
            : 'If package.json exists, set "license" to "SEE LICENSE IN LICENSE". If pyproject.toml exists, set license = "LicenseRef-MITNC-1.0" and add license-files = ["LICENSE"]. If Cargo.toml exists, set license-file = "LICENSE" and remove any license = "..." key. If none exist, skip this. Leave every other file untouched.',
        },
      ];
      const post = isZh
        ? `完成后：告诉我打开 ${resultPage}——注册表会重新检查仓库并自动收录。`
        : `After finishing: tell me to open ${resultPage} — the registry re-checks the repo and lists it automatically.`;
      const prompt = buildPrompt(lang, { id, title, goal, preconditions, stopIf, files, post });
      return {
        ...base,
        kind: 'switch_repo',
        title,
        goal,
        preconditions,
        stop_if: stopIf,
        files,
        post,
        prompt,
        caution,
        manual: [
          {
            label: isZh ? '手动：GitHub 网页版' : 'Manual: GitHub web editor',
            text: isZh
              ? '打开 LICENSE（没有就新建），粘贴上面提示词里的许可证全文，把版权行换成你的名字，然后提交。'
              : 'Open LICENSE (or create it), paste the license text from the prompt above, put your name on the copyright line, and commit.',
          },
          {
            label: isZh ? '手动：上游官方说明' : 'Manual: upstream instructions',
            href: 'https://github.com/the-shop/mitnc#how-to-apply-mitnc-10-to-your-repo',
          },
        ],
      };
    }

    if (state === 'mitnc_detected') {
      const title = isZh ? '在 MITNC 名册上认领这个仓库' : 'Claim this repo on the MITNC Registry';
      const goal = isZh
        ? '在仓库根目录添加 .mitnc.json 并提交。注册表会核验引入该文件的提交是否由对该仓库有写权限的账号做出。'
        : 'Add .mitnc.json at the repo root and commit it. The registry checks that the commit was made by an account with write access to this repo.';
      const preconditions = [isZh ? '我可以向默认分支提交，或开一个 Pull Request 后由我合并。' : 'I can commit to the default branch, or open a pull request that I merge.'];
      const files: TaskFileView[] = [
        {
          path: '.mitnc.json',
          action: 'create',
          instructions: isZh ? '在默认分支的仓库根目录新建这个文件。不要改动其他任何文件。' : 'Create this file at the repo root on the default branch. Do not change anything else.',
          content: CLAIM_FILE_CONTENT,
        },
      ];
      const newFileUrl = buildNewFileUrl(owner, name, defaultBranch, '.mitnc.json', CLAIM_FILE_CONTENT);
      const post = isZh ? `完成后：告诉我打开 ${resultPage}——那里会显示认领结果。` : `After finishing: tell me to open ${resultPage} — it will show the claimed listing.`;
      const prompt = buildPrompt(lang, { id, title, goal, preconditions, stopIf: [], files, post });
      return {
        ...base,
        kind: 'claim_repo',
        title,
        goal,
        preconditions,
        stop_if: [],
        files,
        post,
        prompt,
        caution: false,
        new_file_url: newFileUrl,
        manual: [
          {
            label: isZh ? '手动：在 GitHub 上打开预填好的新建文件页' : 'Manual: open the prefilled new-file page on GitHub',
            href: newFileUrl,
            text: isZh ? '点“Commit changes”即可。如默认分支不是 main，请在页面上切换分支。' : 'Click “Commit changes”. If the default branch is not main, switch branches on that page first.',
          },
        ],
      };
    }
    return null;
  }

  if (state === 'open') {
    const host = id;
    const title = isZh ? '在这个站点屏蔽 Anthropic 爬虫' : 'Block Anthropic crawlers on this site';
    const goal = isZh
      ? '在 robots.txt 里加入对 Anthropic 各机器人的拒绝组（训练、搜索、用户抓取、Agent），发布 /.well-known/tdmrep.json，可选发送 TDM-Reservation: 1 响应头。'
      : 'Add Anthropic opt-out groups to robots.txt (training, search, user fetch, agent), publish /.well-known/tdmrep.json, and optionally send the TDM-Reservation: 1 header.';
    const preconditions = [isZh ? '我可以修改这个站点根目录对外提供的文件，包括 robots.txt 和 /.well-known/。' : 'I can edit files served at the site root, including robots.txt and /.well-known/.'];
    const files: TaskFileView[] = [
      {
        path: 'robots.txt',
        action: 'edit',
        instructions: isZh
          ? `把下面的组追加到 https://${host}/robots.txt 现有文件末尾（没有就新建）。保留已有规则。如果已有组点名 ClaudeBot，把 Disallow: / 合并进那个组，不要重复建组。`
          : `Append these groups to the existing robots.txt served at https://${host}/robots.txt (create it if missing). Keep existing rules. If a group already names ClaudeBot, merge Disallow: / into it instead of adding a duplicate group.`,
        content: recommendedRobotsSnippet(),
      },
      {
        path: '.well-known/tdmrep.json',
        action: 'create',
        instructions: isZh ? `新建这个文件，使其通过 https://${host}/.well-known/tdmrep.json 返回。` : `Create this file so it is served at https://${host}/.well-known/tdmrep.json.`,
        content: TDMREP_CONTENT,
      },
      {
        path: 'HTTP response headers (optional)',
        action: 'edit',
        instructions: isZh ? '如果可以设置响应头，对所有页面发送 TDM-Reservation: 1。做不到就跳过，不要为此改动其他文件。' : 'If your host lets you set response headers, send TDM-Reservation: 1. Skip this if not; do not change other files for it.',
      },
    ];
    const post = isZh
      ? `完成后：告诉我打开 ${resultPage}——注册表会重新检查 robots.txt、TDM 文件和响应头，并收录这个站点。`
      : `After finishing: tell me to open ${resultPage} — the registry re-checks robots.txt, the TDM file and the header, and lists the site.`;
    const prompt = buildPrompt(lang, { id, title, goal, preconditions, stopIf: [], files, post });
    return {
      ...base,
      kind: 'block_site',
      title,
      goal,
      preconditions,
      stop_if: [],
      files,
      post,
      prompt,
      caution: false,
      manual: [
        {
          label: isZh ? '文件放哪里' : 'Where the files go',
          text: `robots.txt → https://${host}/robots.txt  ·  tdmrep.json → https://${host}/.well-known/tdmrep.json`,
        },
      ],
      edge_snippets: edgeSnippets(lang),
    };
  }

  if (state === 'declared_detected') {
    const host = id;
    const dnsName = `_mitnc.${host}`;
    const title = isZh ? '在 MITNC 名册上认领这个站点' : 'Claim this site on the MITNC Registry';
    const goal = isZh
      ? '发布 /.well-known/mitnc-site.json（或添加 DNS TXT 记录）。注册表重新检查该主机时，会用文件或记录核验所有权。'
      : 'Publish the claim file at /.well-known/mitnc-site.json (or add a DNS TXT record). When the registry re-checks this host it verifies ownership from the file or record.';
    const preconditions = [isZh ? '我控制这个主机的网站根目录（含 /.well-known/），或它对应的 DNS 区域。' : 'I control this host’s web root including /.well-known/, or its DNS zone.'];
    const files: TaskFileView[] = [
      {
        path: '.well-known/mitnc-site.json',
        action: 'create',
        instructions: isZh
          ? `新建这个文件，使 https://${host}/.well-known/mitnc-site.json 返回 200，内容为下面的 JSON。不要改动其他文件。`
          : `Create this file so https://${host}/.well-known/mitnc-site.json returns 200 with the JSON below. Do not change other files.`,
        content: SITE_CLAIM_CONTENT,
      },
      {
        path: `${dnsName} (DNS TXT, alternative)`,
        action: 'edit',
        instructions: isZh
          ? `文件的替代方案：添加一条名为 ${dnsName} 的 TXT 记录，值为 ${DNS_CLAIM_TOKEN}。DNS 变更通常需要我到域名注册商那里完成。`
          : `Alternative to the file: add a TXT record named ${dnsName} with the value ${DNS_CLAIM_TOKEN}. DNS changes usually need me to finish them at the registrar.`,
        content: DNS_CLAIM_TOKEN,
      },
    ];
    const post = isZh ? `完成后：告诉我打开 ${resultPage}——那里会显示认领结果。` : `After finishing: tell me to open ${resultPage} — it will show the claimed listing.`;
    const prompt = buildPrompt(lang, { id, title, goal, preconditions, stopIf: [], files, post });
    return {
      ...base,
      kind: 'claim_site',
      title,
      goal,
      preconditions,
      stop_if: [],
      files,
      post,
      prompt,
      caution: false,
      dns_record: { name: dnsName, type: 'TXT', value: DNS_CLAIM_TOKEN },
      manual: [
        {
          label: isZh ? 'DNS TXT 记录' : 'DNS TXT record',
          text: `${dnsName}  TXT  "${DNS_CLAIM_TOKEN}"`,
        },
      ],
    };
  }

  return null;
}

export function taskToJson(task: TaskView): Record<string, unknown> {
  const out: Record<string, unknown> = {
    kind: task.kind,
    id: task.id,
    title: task.title,
    goal: task.goal,
    preconditions: task.preconditions,
    stop_if: task.stop_if,
    files: task.files,
    post: task.post,
    verify: { how: 'registry_rescan', url: task.result_json },
    result_page: task.result_page,
    caution: task.caution,
  };
  if (task.new_file_url) out.new_file_url = task.new_file_url;
  if (task.dns_record) out.dns_record = task.dns_record;
  return out;
}
