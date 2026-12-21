import http from 'node:http';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface FetchResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  url: string;
}

export class FetchBlockedError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? `blocked: ${code}`);
    this.name = 'FetchBlockedError';
  }
}

export interface SafeFetchOptions {
  method?: 'GET' | 'HEAD';
  userAgent?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  allowPrivate?: boolean;
}

export type SafeFetch = (url: string, opts?: SafeFetchOptions) => Promise<FetchResult>;

export const DEFAULT_TIMEOUT_MS = 6000;
export const DEFAULT_MAX_BYTES = 1_000_000;
export const DEFAULT_MAX_REDIRECTS = 2;
// No origin URL in the UA: some sites' Anthropic guards match /anthropic/i on the UA.
export const DEFAULT_SCANNER_UA = 'MITNCRegistryBot/1.0';

function ipv4Blocked(address: string): boolean {
  const parts = address.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts as [number, number, number, number];
  if (a === 0) return true; // "this" network
  if (a === 10) return true; // private
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 0 && c === 0) return true; // IETF protocol assignments
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 168) return true; // private
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

/** True for any address that is not publicly routable unicast (or not an IP at all). */
export function isBlockedAddress(address: string): boolean {
  if (typeof address !== 'string' || !address.trim()) return true;
  let addr = address.trim().toLowerCase();
  if (addr.startsWith('[') && addr.endsWith(']')) addr = addr.slice(1, -1);
  const zone = addr.indexOf('%');
  if (zone >= 0) addr = addr.slice(0, zone);

  const version = isIP(addr);
  if (version === 4) return ipv4Blocked(addr);
  if (version !== 6) return true;

  if (addr === '::' || addr === '::1') return true;
  const mappedDotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(addr);
  if (mappedDotted) return ipv4Blocked(mappedDotted[1]!);
  const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(addr);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1]!, 16);
    const lo = parseInt(mappedHex[2]!, 16);
    return ipv4Blocked([hi >> 8, hi & 0xff, lo >> 8, lo & 0xff].join('.'));
  }
  const segments = addr.split(':');
  const first = parseInt(segments[0] || '0', 16);
  if (Number.isNaN(first)) return true;
  if ((first & 0xfe00) === 0xfc00) return true; // unique local fc00::/7
  if ((first & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
  if ((first & 0xff00) === 0xff00) return true; // multicast ff00::/8
  if (addr.startsWith('2001:db8:')) return true; // documentation
  if (addr.startsWith('100::')) return true; // discard-only
  if (addr.startsWith('2001:10:') || addr.startsWith('2001:2:')) return true;
  return false;
}

function stripBrackets(hostname: string): string {
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
}

function bareHost(hostname: string): string {
  return stripBrackets(hostname).toLowerCase().replace(/^www\./, '');
}

/** Redirects may only stay on the same host or toggle its www. prefix. */
export function sameSiteAllowed(fromHost: string, toHost: string): boolean {
  return bareHost(fromHost) === bareHost(toHost);
}

async function resolvePublic(hostname: string, allowPrivate: boolean): Promise<{ address: string; family: number }[]> {
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (records.length === 0) throw new FetchBlockedError('dns_empty');
  if (!allowPrivate) {
    for (const record of records) {
      if (isBlockedAddress(record.address)) throw new FetchBlockedError('private_address');
    }
  }
  return records.map((r) => ({ address: r.address, family: r.family }));
}

function guardedLookup(allowPrivate: boolean) {
  return (hostname: string, options: unknown, callback: (err: NodeJS.ErrnoException | null, address?: unknown, family?: number) => void): void => {
    resolvePublic(hostname, allowPrivate)
      .then((records) => {
        const opts = (options ?? {}) as { all?: boolean };
        if (opts.all) callback(null, records);
        else callback(null, records[0]!.address, records[0]!.family);
      })
      .catch((err: unknown) => {
        callback(err instanceof Error ? err : new Error('dns_error'));
      });
  };
}

function requestOnce(url: URL, opts: SafeFetchOptions, allowPrivate: boolean): Promise<FetchResult> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === 'https:' ? https : http;
    const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
    let settled = false;
    let timer: NodeJS.Timeout | undefined;

    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      fn();
    };

    const req = mod.request(
      {
        protocol: url.protocol,
        hostname: stripBrackets(url.hostname),
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: opts.method ?? 'GET',
        headers: {
          'user-agent': opts.userAgent ?? DEFAULT_SCANNER_UA,
          accept: '*/*',
          'accept-encoding': 'identity',
          ...(opts.headers ?? {}),
        },
        lookup: guardedLookup(allowPrivate) as never,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            res.destroy();
            finish(() => reject(new FetchBlockedError('too_large')));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          finish(() =>
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              body: Buffer.concat(chunks).toString('utf8'),
              url: url.toString(),
            }),
          );
        });
        res.on('error', (err) => finish(() => reject(err)));
      },
    );

    timer = setTimeout(() => {
      req.destroy(new Error(`timeout after ${timeoutMs}ms`));
    }, timeoutMs);
    req.on('error', (err) => finish(() => reject(err)));
    req.end();
  });
}

export const defaultSafeFetch: SafeFetch = async (rawUrl, opts = {}) => {
  const allowPrivate = opts.allowPrivate ?? false;
  const maxRedirects = opts.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    throw new FetchBlockedError('invalid_url');
  }

  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (current.protocol !== 'http:' && current.protocol !== 'https:') throw new FetchBlockedError('protocol');
    if (current.username || current.password) throw new FetchBlockedError('credentials');

    const host = stripBrackets(current.hostname).toLowerCase();
    const ipVersion = isIP(host);
    if (ipVersion) {
      if (!allowPrivate && isBlockedAddress(host)) throw new FetchBlockedError('private_address');
    } else if (!allowPrivate && !host.includes('.')) {
      throw new FetchBlockedError('bad_host');
    }

    const port = current.port ? Number(current.port) : current.protocol === 'https:' ? 443 : 80;
    if (!allowPrivate && port !== 80 && port !== 443) throw new FetchBlockedError('port');

    const res = await requestOnce(current, opts, allowPrivate);
    const location = res.headers.location;
    const isRedirect = [301, 302, 303, 307, 308].includes(res.status) && typeof location === 'string' && location.length > 0;
    if (!isRedirect) return res;
    if (hop === maxRedirects) throw new FetchBlockedError('too_many_redirects');

    const next = new URL(location, current);
    if (!allowPrivate && !sameSiteAllowed(host, stripBrackets(next.hostname))) throw new FetchBlockedError('cross_host_redirect');
    current = next;
  }

  throw new FetchBlockedError('too_many_redirects');
};
