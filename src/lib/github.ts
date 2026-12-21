export interface JsonResponse {
  status: number;
  data: any;
  headers?: Record<string, string | string[] | undefined>;
}

export type JsonRequester = (url: string, headers: Record<string, string>) => Promise<JsonResponse>;

export class GitHubRateLimitError extends Error {
  constructor(message = 'GitHub API rate limit reached') {
    super(message);
    this.name = 'GitHubRateLimitError';
  }
}

export class GitHubRequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'GitHubRequestError';
  }
}

export interface RepoInfo {
  owner: string;
  name: string;
  defaultBranch: string;
  description: string | null;
  stars: number;
  homepage: string | null;
  archived: boolean;
  fork: boolean;
  parentFullName: string | null;
  licenseSpdx: string | null;
}

export interface LicenseFileInfo {
  path: string;
  spdx: string | null;
  name: string | null;
  text: string;
}

export interface ClaimCommitInfo {
  sha: string;
  authorLogin: string | null;
  committedAt: string | null;
  added: boolean;
}

export type Permission = 'admin' | 'write' | 'read' | 'triage' | 'none' | 'unknown';

export interface GitHubLike {
  getRepo(owner: string, name: string): Promise<{ status: number; repo: RepoInfo | null }>;
  getLicense(owner: string, name: string): Promise<LicenseFileInfo | null>;
  getFile(owner: string, name: string, path: string, ref?: string): Promise<{ text: string } | null>;
  getClaimCommit(owner: string, name: string, path: string): Promise<ClaimCommitInfo | null>;
  getPermission(owner: string, name: string, login: string): Promise<Permission>;
}

const enc = (value: string): string => encodeURIComponent(value);

function headerValue(headers: JsonResponse['headers'], name: string): string | undefined {
  if (!headers) return undefined;
  const direct = headers[name];
  if (typeof direct === 'string') return direct;
  if (Array.isArray(direct)) return direct[0];
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return Array.isArray(value) ? value[0] : value;
  }
  return undefined;
}

function defaultRequester(token?: string): JsonRequester {
  return async (url, headers) => {
    const res = await fetch(url, {
      headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    const responseHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });
    return { status: res.status, data, headers: responseHeaders };
  };
}

export class GitHub implements GitHubLike {
  private cache = new Map<string, Promise<JsonResponse>>();
  private requester: JsonRequester;
  private base: string;
  private staticHeaders: Record<string, string>;

  constructor(opts: { token?: string; requester?: JsonRequester; apiBase?: string } = {}) {
    this.base = (opts.apiBase ?? 'https://api.github.com').replace(/\/+$/, '');
    this.requester = opts.requester ?? defaultRequester(opts.token);
    this.staticHeaders = {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'MITNCRegistryBot/1.0',
    };
  }

  private get(path: string): Promise<JsonResponse> {
    const cached = this.cache.get(path);
    if (cached) return cached;
    const pending = (async () => {
      const res = await this.requester(this.base + path, this.staticHeaders);
      if (res.status === 429 || (res.status === 403 && this.isRateLimited(res))) {
        throw new GitHubRateLimitError();
      }
      if (res.status >= 500) {
        throw new GitHubRequestError(res.status, `GitHub API error ${res.status}`);
      }
      return res;
    })();
    this.cache.set(path, pending);
    return pending;
  }

  private isRateLimited(res: JsonResponse): boolean {
    if (headerValue(res.headers, 'x-ratelimit-remaining') === '0') return true;
    const message = res.data && typeof res.data.message === 'string' ? res.data.message.toLowerCase() : '';
    return message.includes('rate limit');
  }

  async getRepo(owner: string, name: string): Promise<{ status: number; repo: RepoInfo | null }> {
    const res = await this.get(`/repos/${enc(owner)}/${enc(name)}`);
    if (res.status !== 200 || !res.data || typeof res.data !== 'object') return { status: res.status, repo: null };
    const d = res.data;
    return {
      status: 200,
      repo: {
        owner: typeof d.owner?.login === 'string' ? d.owner.login : owner,
        name: typeof d.name === 'string' ? d.name : name,
        defaultBranch: typeof d.default_branch === 'string' && d.default_branch ? d.default_branch : 'main',
        description: typeof d.description === 'string' && d.description.trim() ? d.description.trim() : null,
        stars: typeof d.stargazers_count === 'number' ? d.stargazers_count : 0,
        homepage: typeof d.homepage === 'string' && d.homepage.trim() ? d.homepage.trim() : null,
        archived: Boolean(d.archived),
        fork: Boolean(d.fork),
        parentFullName: d.fork && typeof d.parent?.full_name === 'string' ? `github.com/${String(d.parent.full_name).toLowerCase()}` : null,
        licenseSpdx: typeof d.license?.spdx_id === 'string' ? d.license.spdx_id : null,
      },
    };
  }

  async getLicense(owner: string, name: string): Promise<LicenseFileInfo | null> {
    const res = await this.get(`/repos/${enc(owner)}/${enc(name)}/license`);
    if (res.status !== 200 || !res.data || typeof res.data !== 'object') return null;
    const content = typeof res.data.content === 'string' ? res.data.content : '';
    const text = Buffer.from(content, 'base64').toString('utf8');
    if (!text.trim()) return null;
    return {
      path: typeof res.data.path === 'string' ? res.data.path : 'LICENSE',
      spdx: typeof res.data.license?.spdx_id === 'string' ? res.data.license.spdx_id : null,
      name: typeof res.data.license?.name === 'string' ? res.data.license.name : null,
      text,
    };
  }

  async getFile(owner: string, name: string, path: string, ref?: string): Promise<{ text: string } | null> {
    const encodedPath = path.split('/').map(enc).join('/');
    const query = ref ? `?ref=${enc(ref)}` : '';
    const res = await this.get(`/repos/${enc(owner)}/${enc(name)}/contents/${encodedPath}${query}`);
    if (res.status !== 200 || !res.data || typeof res.data !== 'object') return null;
    if (typeof res.data.content !== 'string' || !res.data.content) return null;
    const text = Buffer.from(res.data.content, 'base64').toString('utf8');
    return { text };
  }

  async getClaimCommit(owner: string, name: string, path: string): Promise<ClaimCommitInfo | null> {
    const commits: any[] = [];
    for (let page = 1; page <= 10; page++) {
      const res = await this.get(`/repos/${enc(owner)}/${enc(name)}/commits?path=${enc(path)}&per_page=100&page=${page}`);
      if (res.status === 409 || res.status === 422) return null; // empty repository
      if (res.status !== 200 || !Array.isArray(res.data)) return null;
      commits.push(...res.data);
      if (res.data.length < 100) break;
    }
    if (commits.length === 0) return null;
    const earliest = commits[commits.length - 1];
    const sha = typeof earliest?.sha === 'string' ? earliest.sha : '';
    if (!sha) return null;
    const detail = await this.get(`/repos/${enc(owner)}/${enc(name)}/commits/${enc(sha)}`);
    if (detail.status !== 200 || !detail.data) return null;
    const files: any[] = Array.isArray(detail.data.files) ? detail.data.files : [];
    const file = files.find((f) => f && f.filename === path);
    const authorLogin = typeof detail.data.author?.login === 'string' ? detail.data.author.login : null;
    const committedAt =
      typeof detail.data.commit?.committer?.date === 'string'
        ? detail.data.commit.committer.date
        : typeof detail.data.commit?.author?.date === 'string'
          ? detail.data.commit.author.date
          : null;
    return { sha, authorLogin, committedAt, added: file?.status === 'added' };
  }

  async getPermission(owner: string, name: string, login: string): Promise<Permission> {
    const res = await this.get(`/repos/${enc(owner)}/${enc(name)}/collaborators/${enc(login)}/permission`);
    if (res.status === 404) return 'none';
    if (res.status !== 200 || typeof res.data?.permission !== 'string') return 'unknown';
    const permission = res.data.permission;
    if (permission === 'admin' || permission === 'write' || permission === 'read' || permission === 'triage' || permission === 'none') {
      return permission;
    }
    return 'unknown';
  }
}
