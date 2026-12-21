import type { SafeFetch, SafeFetchOptions, FetchResult } from './safe-fetch';

/**
 * Fetch adapter for Cloudflare Workers (and any runtime with WHATWG fetch but
 * no node:http / node:dns). Keeps the same guards as the Node implementation
 * where they apply on Workers: http(s) only, ports 80/443, hostname shape,
 * same-host (or www-toggle) redirects only, redirect/timeout/size caps.
 * Private-network SSRF is not a concern on Workers (no access to internal
 * networks), so there is no DNS-pinning step here.
 */
export const WORKER_DEFAULT_UA = 'MITNCRegistryBot/1.0 (+https://lets.openanthropic.com/bot)';

function bareHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

export function sameSiteHost(fromHost: string, toHost: string): boolean {
  return bareHost(fromHost) === bareHost(toHost);
}

function isIpLiteral(host: string): boolean {
  return /^\[.*\]$/.test(host) || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
}

const HOST_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

async function readCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error('blocked: too_large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export function createWorkerFetch(fetchImpl: typeof fetch = fetch): SafeFetch {
  return async (rawUrl: string, opts: SafeFetchOptions = {}): Promise<FetchResult> => {
    const maxRedirects = opts.maxRedirects ?? 2;
    const maxBytes = opts.maxBytes ?? 1_000_000;
    const timeoutMs = opts.timeoutMs ?? 6000;
    let current: URL;
    try {
      current = new URL(rawUrl);
    } catch {
      throw new Error('blocked: invalid_url');
    }

    for (let hop = 0; hop <= maxRedirects; hop++) {
      if (current.protocol !== 'http:' && current.protocol !== 'https:') throw new Error('blocked: protocol');
      if (current.username || current.password) throw new Error('blocked: credentials');
      const host = current.hostname.toLowerCase();
      if (isIpLiteral(host) || !HOST_RE.test(host) || host === 'localhost') throw new Error('blocked: bad_host');
      const port = current.port ? Number(current.port) : current.protocol === 'https:' ? 443 : 80;
      if (port !== 80 && port !== 443) throw new Error('blocked: port');

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let res: Response;
      try {
        res = await fetchImpl(current.toString(), {
          method: opts.method ?? 'GET',
          headers: {
            'user-agent': opts.userAgent ?? WORKER_DEFAULT_UA,
            accept: opts.headers?.accept ?? '*/*',
            ...(opts.headers ?? {}),
          },
          redirect: 'manual',
          signal: controller.signal,
        });
      } catch (err) {
        if (controller.signal.aborted) throw new Error(`timeout after ${timeoutMs}ms`);
        throw err;
      } finally {
        clearTimeout(timer);
      }

      const location = res.headers.get('location');
      if ([301, 302, 303, 307, 308].includes(res.status) && location) {
        if (hop === maxRedirects) throw new Error('blocked: too_many_redirects');
        const next = new URL(location, current);
        if (!sameSiteHost(host, next.hostname)) throw new Error('blocked: cross_host_redirect');
        // Drain/cancel the redirect body before continuing.
        await res.body?.cancel().catch(() => undefined);
        current = next;
        continue;
      }

      const bodyBytes = await readCapped(res, maxBytes);
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      return {
        status: res.status,
        headers,
        body: new TextDecoder().decode(bodyBytes),
        url: current.toString(),
      };
    }
    throw new Error('blocked: too_many_redirects');
  };
}

/** Split a DNS TXT answer (`"a" "b"` or `raw`) into chunks. */
export function splitDnsTxt(data: string): string[] {
  const chunks: string[] = [];
  const re = /"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(data))) {
    chunks.push(match[1]!.replace(/\\(.)/g, '$1'));
  }
  return chunks.length > 0 ? chunks : [data.trim()];
}

/** DNS TXT lookups over DNS-over-HTTPS (Cloudflare's JSON API). */
export function createDohResolveTxt(
  fetchImpl: typeof fetch = fetch,
  endpoint = 'https://cloudflare-dns.com/dns-query',
): (hostname: string) => Promise<string[][]> {
  return async (hostname: string) => {
    const url = `${endpoint}?name=${encodeURIComponent(hostname)}&type=TXT`;
    const res = await fetchImpl(url, { headers: { accept: 'application/dns-json' } });
    if (!res.ok) throw new Error(`doh_status_${res.status}`);
    const data = (await res.json()) as { Answer?: Array<{ type?: number; data?: string }> };
    const answers = Array.isArray(data.Answer) ? data.Answer : [];
    return answers.filter((a) => a.type === 16 && typeof a.data === 'string').map((a) => splitDnsTxt(a.data!));
  };
}
