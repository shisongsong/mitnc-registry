export const ANTHROPIC_ROBOTS_TOKENS = ['ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Claude-Agent'] as const;
export type AnthropicRobotsToken = (typeof ANTHROPIC_ROBOTS_TOKENS)[number];

/** Tokens that govern crawlers Anthropic documents as honouring robots.txt. */
export const ANTHROPIC_CRAWLER_TOKENS: AnthropicRobotsToken[] = ['ClaudeBot', 'Claude-SearchBot', 'Claude-User'];

/** IETF AIPREF draft training-preference token honoured by Anthropic since 2026-10-30. */
export const SHARED_TRAINING_TOKEN = '__usage_ai-training';

export interface RobotsRule {
  allow: boolean;
  pattern: string;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

export interface ParsedRobots {
  groups: RobotsGroup[];
  contentSignal: Record<string, string> | null;
}

export interface RobotsAnalysis {
  /** Every Anthropic token: true when the group(s) for that token disallow the whole site. */
  tokens: Record<AnthropicRobotsToken, boolean>;
  sharedTrainingBlocked: boolean;
  contentSignal: Record<string, string> | null;
  wildcardBlocksAll: boolean;
  /** True when at least one crawler Anthropic documents as robots-compliant is fully disallowed. */
  declared: boolean;
}

function escapeRegex(value: string): string {
  return value.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

function compilePattern(pattern: string): RegExp {
  let body = pattern;
  let tail = '';
  if (body.endsWith('$')) {
    tail = '$';
    body = body.slice(0, -1);
  }
  const source = body.split('*').map(escapeRegex).join('.*');
  return new RegExp(`^${source}${tail}`);
}

export function parseRobots(text: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let currentHasRules = false;
  let contentSignal: Record<string, string> | null = null;

  const lines = (text ?? '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  for (const rawLine of lines) {
    const hashIndex = rawLine.indexOf('#');
    const line = (hashIndex >= 0 ? rawLine.slice(0, hashIndex) : rawLine).trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === 'user-agent') {
      if (!value) continue;
      if (!current || currentHasRules) {
        current = { agents: [], rules: [] };
        groups.push(current);
        currentHasRules = false;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }

    if (field === 'content-signal') {
      const parsed: Record<string, string> = { ...(contentSignal ?? {}) };
      for (const part of value.split(',')) {
        const eq = part.indexOf('=');
        if (eq < 0) continue;
        const key = part.slice(0, eq).trim().toLowerCase();
        const val = part.slice(eq + 1).trim().toLowerCase();
        if (key && val) parsed[key] = val;
      }
      if (Object.keys(parsed).length > 0) contentSignal = parsed;
      continue;
    }

    if (field === 'allow' || field === 'disallow') {
      if (!current) continue;
      currentHasRules = true;
      // An empty value carries no restriction.
      if (!value) continue;
      current.rules.push({ allow: field === 'allow', pattern: value });
      continue;
    }
    // crawl-delay and unknown fields are recorded as "has rules" only when they are rules; ignored here.
  }

  return { groups, contentSignal };
}

function matchGroupsForAgent(groups: RobotsGroup[], token: string): RobotsRule[] {
  const wanted = token.toLowerCase();
  const exact = groups.filter((group) => group.agents.includes(wanted));
  if (exact.length > 0) return exact.flatMap((group) => group.rules);
  const wildcard = groups.filter((group) => group.agents.includes('*'));
  return wildcard.flatMap((group) => group.rules);
}

/** RFC 9309 path matching: longest matching pattern wins, allow wins ties. */
export function isPathAllowed(robots: ParsedRobots, token: string, path: string): boolean {
  const rules = matchGroupsForAgent(robots.groups, token);
  let best: { length: number; allow: boolean } | null = null;
  for (const rule of rules) {
    if (!rule.pattern) continue;
    let matches = false;
    try {
      matches = compilePattern(rule.pattern).test(path);
    } catch {
      matches = false;
    }
    if (!matches) continue;
    if (!best || rule.pattern.length > best.length || (rule.pattern.length === best.length && rule.allow && !best.allow)) {
      best = { length: rule.pattern.length, allow: rule.allow };
    }
  }
  return best ? best.allow : true;
}

export function tokenBlocksAll(robots: ParsedRobots, token: string): boolean {
  return !isPathAllowed(robots, token, '/');
}

export function analyzeRobots(text: string): RobotsAnalysis {
  const robots = parseRobots(text);
  const tokens = {} as Record<AnthropicRobotsToken, boolean>;
  for (const token of ANTHROPIC_ROBOTS_TOKENS) {
    tokens[token] = tokenBlocksAll(robots, token);
  }
  const sharedTrainingBlocked = tokenBlocksAll(robots, SHARED_TRAINING_TOKEN);
  const wildcardBlocksAll = tokenBlocksAll(robots, '*');
  const declared = ANTHROPIC_CRAWLER_TOKENS.some((token) => tokens[token]);
  return {
    tokens,
    sharedTrainingBlocked,
    contentSignal: robots.contentSignal,
    wildcardBlocksAll,
    declared,
  };
}

/** robots.txt snippet recommended by the registry (appended to an existing file). */
export function recommendedRobotsSnippet(): string {
  return [
    '# MITNC Registry: no access or crawling by Anthropic products',
    'User-agent: ClaudeBot',
    'User-agent: Claude-SearchBot',
    'User-agent: Claude-User',
    'User-agent: Claude-Agent',
    'Disallow: /',
    '',
    '# Shared AI-training opt-out (IETF AIPREF draft token)',
    'User-agent: __usage_ai-training',
    'Disallow: /',
    '',
  ].join('\n');
}

export function operatorRobotsTxt(sitemapUrl?: string): string {
  const lines = [
    '# MITNC Registry: no access or crawling by Anthropic products',
    'User-agent: ClaudeBot',
    'User-agent: Claude-SearchBot',
    'User-agent: Claude-User',
    'User-agent: Claude-Agent',
    'Disallow: /',
    '',
    '# Shared AI-training opt-out (IETF AIPREF draft token)',
    'User-agent: __usage_ai-training',
    'Disallow: /',
    '',
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    '',
  ];
  if (sitemapUrl) lines.push(`Sitemap: ${sitemapUrl}`, '');
  return lines.join('\n');
}
