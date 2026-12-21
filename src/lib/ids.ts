import { domainToASCII } from 'node:url';

export type ParsedInput =
  | { kind: 'repo'; id: string; owner: string; name: string }
  | { kind: 'site'; id: string; host: string }
  | { kind: 'invalid'; reason: 'empty' | 'unsupported' | 'bad_host' | 'other_forge' };

export type ParsedResultId =
  | { kind: 'repo'; id: string; owner: string; name: string }
  | { kind: 'site'; id: string; host: string };

const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;
const HOST_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const GITHUB_HOSTS = new Set(['github.com', 'www.github.com']);
const OTHER_FORGES = new Set(['gitlab.com', 'www.gitlab.com', 'codeberg.org', 'www.codeberg.org', 'bitbucket.org', 'www.bitbucket.org', 'sr.ht', 'git.sr.ht']);

export function normalizeHost(rawHost: string): string | null {
  let host = rawHost.trim().toLowerCase();
  if (!host) return null;
  host = host.replace(/\.$/, '');
  if (host.includes(':') || host.includes('/') || host.includes('@')) return null;
  let ascii: string;
  try {
    ascii = domainToASCII(host);
  } catch {
    return null;
  }
  if (!ascii) return null;
  ascii = ascii.toLowerCase();
  if (ascii === 'localhost' || ascii.endsWith('.local') || ascii.endsWith('.internal') || ascii.endsWith('.localhost') || ascii.endsWith('.home.arpa')) {
    return null;
  }
  if (!HOST_RE.test(ascii)) return null;
  return ascii;
}

export function makeRepoId(owner: string, name: string): string {
  return `github.com/${owner.toLowerCase()}/${name.toLowerCase()}`;
}

function repoFromSegments(segments: string[]): ParsedInput {
  if (segments.length < 2) return { kind: 'invalid', reason: 'unsupported' };
  let owner = segments[0] ?? '';
  let name = segments[1] ?? '';
  try {
    owner = decodeURIComponent(owner);
    name = decodeURIComponent(name);
  } catch {
    return { kind: 'invalid', reason: 'unsupported' };
  }
  if (name.toLowerCase().endsWith('.git')) name = name.slice(0, -4);
  if (!OWNER_RE.test(owner) || !REPO_RE.test(name) || name === '.' || name === '..') {
    return { kind: 'invalid', reason: 'unsupported' };
  }
  return { kind: 'repo', id: makeRepoId(owner, name), owner, name };
}

export function parseInput(raw: string): ParsedInput {
  let text = (raw ?? '').trim();
  if (!text) return { kind: 'invalid', reason: 'empty' };
  if (text.length > 512) return { kind: 'invalid', reason: 'unsupported' };

  // git@github.com:owner/repo(.git)
  const ssh = /^git@github\.com:(.+)$/i.exec(text);
  if (ssh) {
    text = `https://github.com/${ssh[1]}`;
  } else if (text.startsWith('git@') || text.startsWith('ssh://')) {
    return { kind: 'invalid', reason: 'other_forge' };
  }

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { kind: 'invalid', reason: 'unsupported' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'invalid', reason: 'unsupported' };
  if (url.username || url.password) return { kind: 'invalid', reason: 'unsupported' };

  const hostname = url.hostname.toLowerCase();
  const segments = url.pathname.split('/').filter((s) => s.length > 0);

  if (GITHUB_HOSTS.has(hostname)) {
    if (segments.length === 1 && /^[A-Za-z0-9-]+$/.test(segments[0]!) && segments[0]!.toLowerCase() !== 'github.com') {
      // e.g. github.com/foo — ambiguous, not a site either
      return { kind: 'invalid', reason: 'unsupported' };
    }
    return repoFromSegments(segments);
  }

  if (OTHER_FORGES.has(hostname) && segments.length >= 2) {
    return { kind: 'invalid', reason: 'other_forge' };
  }

  const host = normalizeHost(url.hostname);
  if (!host) return { kind: 'invalid', reason: 'bad_host' };
  return { kind: 'site', id: host, host };
}

export function parseResultId(rawId: string): ParsedResultId | null {
  let id = (rawId ?? '').trim().replace(/^\/+|\/+$/g, '');
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  if (!id || id.length > 300) return null;

  const parts = id.split('/');
  if (parts.length === 3 && GITHUB_HOSTS.has(parts[0]!.toLowerCase())) {
    const parsed = repoFromSegments([parts[1]!, parts[2]!]);
    if (parsed.kind === 'repo') return parsed;
    return null;
  }
  if (parts.length === 1 && id.toLowerCase() !== 'github.com' && id.toLowerCase() !== 'www.github.com') {
    const host = normalizeHost(id);
    if (host) return { kind: 'site', id: host, host };
  }
  return null;
}

export function buildResultPath(id: string): string {
  return `/t/${id}`;
}

export function buildResultUrl(origin: string, id: string, ext: '' | '.json' = ''): string {
  return `${origin.replace(/\/+$/, '')}/t/${id}${ext}`;
}

export function buildNewFileUrl(owner: string, repo: string, branch: string, filename: string, content: string): string {
  const safeBranch = branch.split('/').map(encodeURIComponent).join('/');
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/new/${safeBranch}?filename=${encodeURIComponent(filename)}&value=${encodeURIComponent(content)}`;
}
