import { STATIC_PAGES } from '../content/types';
import type { RegistryFile } from './registry';

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!);
}

/**
 * Sitemap of public pages with hreflang alternates. English lives at the bare
 * path; Chinese lives at ?lang=zh. Both versions are listed, each with the
 * same en / zh-CN / x-default alternate set.
 */
export function buildSitemapXml(origin: string, reg: RegistryFile): string {
  const base = origin.replace(/\/+$/, '');
  const urls: Array<{ path: string; lastmod?: string }> = [
    { path: '/', lastmod: reg.updated_at.slice(0, 10) },
    { path: '/detected', lastmod: reg.updated_at.slice(0, 10) },
    ...STATIC_PAGES.map((page) => ({ path: page.path })),
  ];
  for (const entry of reg.entries) {
    if (entry.kind === 'repo' && !entry.readable) continue;
    if (entry.kind === 'site') {
      const primary = entry.hosts.find((h) => h.host === entry.id);
      if (!primary || primary.unreadable) continue;
    }
    urls.push({ path: `/t/${entry.id}`, lastmod: entry.last_verified_at.slice(0, 10) });
  }

  const blocks: string[] = [];
  for (const url of urls) {
    const en = `${base}${url.path}`;
    const zh = `${base}${url.path}?lang=zh`;
    const alternates = [
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(en)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${escapeXml(zh)}"/>`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(en)}"/>`,
    ].join('\n');
    for (const loc of [en, zh]) {
      const lastmod = url.lastmod ? `\n    <lastmod>${escapeXml(url.lastmod)}</lastmod>` : '';
      blocks.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod}\n${alternates}\n  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${blocks.join('\n')}\n</urlset>\n`;
}
