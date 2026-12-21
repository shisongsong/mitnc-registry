import { describe, expect, it } from 'vitest';
import { WORKER_DEFAULT_UA, createDohResolveTxt, createWorkerFetch, splitDnsTxt } from '../src/lib/worker-fetch';
import { DEFAULT_SCANNER_UA } from '../src/lib/safe-fetch';

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;

function fakeFetch(handler: Handler): typeof fetch {
  return ((input: string | URL | Request, init?: RequestInit) => Promise.resolve(handler(String(input), init))) as unknown as typeof fetch;
}

describe('scanner user agents', () => {
  it('never contains words matched by common Anthropic guards', () => {
    for (const ua of [DEFAULT_SCANNER_UA, WORKER_DEFAULT_UA]) {
      expect(ua).toBe('MITNCRegistryBot/1.0');
      expect(ua).not.toMatch(/anthropic|claude/i);
    }
  });
});

describe('createWorkerFetch', () => {
  it('returns status, headers, body and request url', async () => {
    let seenUA: string | null = null;
    const fetchFn = createWorkerFetch(
      fakeFetch((url, init) => {
        seenUA = new Headers(init?.headers).get('user-agent');
        expect(url).toBe('https://example.com/robots.txt');
        return new Response('User-agent: ClaudeBot\nDisallow: /\n', { status: 200, headers: { 'x-test': '1' } });
      }),
    );
    const res = await fetchFn('https://example.com/robots.txt', { userAgent: 'TestBot/1.0', headers: { accept: 'text/plain' } });
    expect(res.status).toBe(200);
    expect(res.body).toContain('ClaudeBot');
    expect(res.headers['x-test']).toBe('1');
    expect(res.url).toBe('https://example.com/robots.txt');
    expect(seenUA).toBe('TestBot/1.0');
  });

  it('follows same-host and www-toggle redirects, then stops', async () => {
    const fetchFn = createWorkerFetch(
      fakeFetch((url) => {
        if (url === 'https://example.com/a') return new Response(null, { status: 301, headers: { location: 'https://www.example.com/a' } });
        if (url === 'https://www.example.com/a') return new Response(null, { status: 302, headers: { location: '/final' } });
        return new Response('<html>ok</html>', { status: 200 });
      }),
    );
    const res = await fetchFn('https://example.com/a');
    expect(res.status).toBe(200);
    expect(res.url).toBe('https://www.example.com/final');
  });

  it.each([
    ['ftp://example.com/', /protocol/],
    ['https://user:pw@example.com/', /credentials/],
    ['http://example.com:8080/', /port/],
    ['http://localhost/', /bad_host/],
    ['http://127.0.0.1/', /bad_host/],
    ['http://[::1]/', /bad_host/],
    ['http://intranet/', /bad_host/],
    ['not a url', /invalid_url/],
  ])('blocks %s', async (url, error) => {
    const fetchFn = createWorkerFetch(fakeFetch(() => new Response('never')));
    await expect(fetchFn(url)).rejects.toThrow(error);
  });

  it('rejects cross-host redirects and redirect loops', async () => {
    const cross = createWorkerFetch(fakeFetch(() => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } })));
    await expect(cross('https://example.com/')).rejects.toThrow(/cross_host_redirect/);
    const loop = createWorkerFetch(fakeFetch(() => new Response(null, { status: 302, headers: { location: '/again' } })));
    await expect(loop('https://example.com/')).rejects.toThrow(/too_many_redirects/);
    const noRedirects = createWorkerFetch(fakeFetch(() => new Response(null, { status: 302, headers: { location: '/again' } })));
    await expect(noRedirects('https://example.com/', { maxRedirects: 0 })).rejects.toThrow(/too_many_redirects/);
  });

  it('enforces the body size cap', async () => {
    const big = createWorkerFetch(fakeFetch(() => new Response('x'.repeat(5000), { status: 200 })));
    await expect(big('https://example.com/', { maxBytes: 100 })).rejects.toThrow(/too_large/);
  });

  it('aborts slow requests', async () => {
    const hanging = createWorkerFetch(
      fakeFetch(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
          }),
      ),
    );
    await expect(hanging('https://example.com/', { timeoutMs: 60 })).rejects.toThrow(/timeout/);
  });
});

describe('DNS-over-HTTPS resolver', () => {
  it('parses DNS JSON TXT answers into chunks', async () => {
    let seen = '';
    const resolveTxt = createDohResolveTxt(
      fakeFetch((url, init) => {
        seen = url;
        expect(new Headers(init?.headers).get('accept')).toBe('application/dns-json');
        return new Response(
          JSON.stringify({
            Status: 0,
            Answer: [
              { name: '_mitnc.example.com', type: 16, data: '"v=mitnc1"' },
              { name: '_mitnc.example.com', type: 16, data: '"v=mi" "tnc1"' },
              { name: '_mitnc.example.com', type: 5, data: 'ignored-cname' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/dns-json' } },
        );
      }),
    );
    const records = await resolveTxt('_mitnc.example.com');
    expect(seen).toContain('name=_mitnc.example.com');
    expect(seen).toContain('type=TXT');
    expect(records).toEqual([['v=mitnc1'], ['v=mi', 'tnc1']]);
  });

  it('throws on DoH HTTP errors', async () => {
    const resolveTxt = createDohResolveTxt(fakeFetch(() => new Response('nope', { status: 503 })));
    await expect(resolveTxt('_mitnc.example.com')).rejects.toThrow(/doh_status_503/);
  });

  it('splits escaped TXT chunks', () => {
    expect(splitDnsTxt('"v=mitnc1"')).toEqual(['v=mitnc1']);
    expect(splitDnsTxt('v=mitnc1')).toEqual(['v=mitnc1']);
    expect(splitDnsTxt('"a\\"b" "c"')).toEqual(['a"b', 'c']);
  });
});
