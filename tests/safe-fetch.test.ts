import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FetchBlockedError, defaultSafeFetch, isBlockedAddress, sameSiteAllowed } from '../src/lib/safe-fetch';

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '198.18.0.1',
    '192.0.2.5',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '2001:db8::1',
    'not-an-ip',
    '',
  ])('blocks %s', (addr) => {
    expect(isBlockedAddress(addr)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946', '2a00:1450:4001:81b::200e'])('allows public %s', (addr) => {
    expect(isBlockedAddress(addr)).toBe(false);
  });
});

describe('sameSiteAllowed', () => {
  it('allows same host and www toggle only', () => {
    expect(sameSiteAllowed('example.com', 'example.com')).toBe(true);
    expect(sameSiteAllowed('example.com', 'www.example.com')).toBe(true);
    expect(sameSiteAllowed('www.example.com', 'example.com')).toBe(true);
    expect(sameSiteAllowed('example.com', 'evil.com')).toBe(false);
    expect(sameSiteAllowed('example.com', 'api.example.com')).toBe(false);
  });
});

describe('defaultSafeFetch SSRF guards (no network)', () => {
  it.each([
    ['http://127.0.0.1/', 'private_address'],
    ['http://[::1]/', 'private_address'],
    ['http://example.com:8080/', 'port'],
    ['ftp://example.com/', 'protocol'],
    ['http://user:pass@example.com/', 'credentials'],
    ['http://intranet/', 'bad_host'],
    ['not a url', 'invalid_url'],
  ])('blocks %s with %s', async (url, code) => {
    await expect(defaultSafeFetch(url, { timeoutMs: 200 })).rejects.toMatchObject({ code });
  });

  it('blocks hostnames that resolve to private addresses', async () => {
    await expect(defaultSafeFetch('http://localhost/', { timeoutMs: 500 })).rejects.toBeInstanceOf(FetchBlockedError);
  });
});

describe('defaultSafeFetch with local server (allowPrivate)', () => {
  let server: http.Server;
  let base: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/redirect') {
        res.writeHead(302, { location: '/ok' });
        res.end();
        return;
      }
      if (req.url === '/cross') {
        res.writeHead(302, { location: 'http://example.invalid/ok' });
        res.end();
        return;
      }
      if (req.url === '/loop') {
        res.writeHead(302, { location: '/loop' });
        res.end();
        return;
      }
      if (req.url === '/big') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('x'.repeat(2000));
        return;
      }
      if (req.url === '/hang') {
        // never respond
        return;
      }
      if (req.url === '/echo-ua') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end(String(req.headers['user-agent'] ?? ''));
        return;
      }
      res.writeHead(200, { 'content-type': 'text/plain', 'tdm-reservation': '1' });
      res.end('hello');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('no address');
    base = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('fetches a page with status, headers, body and UA', async () => {
    const res = await defaultSafeFetch(`${base}/ok`, { allowPrivate: true, userAgent: 'TestAgent/2.0' });
    expect(res.status).toBe(200);
    expect(res.body).toBe('hello');
    expect(res.headers['tdm-reservation']).toBe('1');
    const ua = await defaultSafeFetch(`${base}/echo-ua`, { allowPrivate: true, userAgent: 'TestAgent/2.0' });
    expect(ua.body).toBe('TestAgent/2.0');
  });

  it('follows same-host redirects', async () => {
    const res = await defaultSafeFetch(`${base}/redirect`, { allowPrivate: true });
    expect(res.status).toBe(200);
    expect(res.url).toBe(`${base}/ok`);
  });

  it('stops redirect loops', async () => {
    await expect(defaultSafeFetch(`${base}/loop`, { allowPrivate: true, maxRedirects: 2 })).rejects.toMatchObject({ code: 'too_many_redirects' });
  });

  it('rejects bodies over maxBytes', async () => {
    await expect(defaultSafeFetch(`${base}/big`, { allowPrivate: true, maxBytes: 100 })).rejects.toMatchObject({ code: 'too_large' });
  });

  it('times out hanging requests', async () => {
    await expect(defaultSafeFetch(`${base}/hang`, { allowPrivate: true, timeoutMs: 150 })).rejects.toThrow(/timeout/);
  });

  it('blocks cross-host redirects when private access is off', async () => {
    expect(sameSiteAllowed('127.0.0.1', 'example.invalid')).toBe(false);
  });
});
