import { STATIC_PAGES } from '../content/types';
import type { RegistryFile } from './registry';

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!);
}

/** Sitemap of public pages: home, static pages and stored entries we can vouch for. */
export function buildSitemapXml(origin: string, reg: RegistryFile): string {
  const base = origin.replace(/\/+$/, '');
  const urls: Array<{ loc: string; lastmod?: string }> = [{ loc: `${base}/` }];
  for (const page of STATIC_PAGES) urls.push({ loc: `${base}${page.path}` });
  for (const entry of reg.entries) {
    if (entry.kind === 'repo' && !entry.readable) continue;
    if (entry.kind === 'site') {
      const primary = entry.hosts.find((h) => h.host === entry.id);
      if (!primary || primary.unreadable) continue;
    }
    urls.push({ loc: `${base}/t/${entry.id}`, lastmod: entry.last_verified_at.slice(0, 10) });
  }
  const body = urls
    .map((url) => `  <url>\n    <loc>${escapeXml(url.loc)}</loc>${url.lastmod ? `\n    <lastmod>${escapeXml(url.lastmod)}</lastmod>` : ''}\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
