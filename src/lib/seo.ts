import type { Lang } from './lang';
import type { StaticPage } from '../content/types';
import type { RegistryIndex } from './index-data';
import type { RegistryFile, RepoEntry, SiteEntry } from './registry';

const BASE_WEBSITE_NAME = 'MITNC Registry';

export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Public page URL for a language. English is the unadorned path; Chinese adds ?lang=zh. */
export function pageUrl(base: string, path: string, lang: Lang): string {
  const clean = base.replace(/\/+$/, '');
  return lang === 'zh' ? `${clean}${path}?lang=zh` : `${clean}${path}`;
}

export function websiteNode(base: string): Record<string, unknown> {
  const clean = base.replace(/\/+$/, '');
  return {
    '@type': 'WebSite',
    '@id': `${clean}/#website`,
    name: BASE_WEBSITE_NAME,
    alternateName: ['MITNC 名册', 'MITNC Registry of Refusal'],
    url: `${clean}/`,
    description:
      'Community-run public registry of MITNC-1.0 ("MIT + NO CLAUDE") repositories and of websites that block Anthropic crawlers.',
    inLanguage: ['en', 'zh-CN'],
  };
}

export function homeJsonLd(base: string, reg: RegistryFile, lang: Lang): Array<Record<string, unknown>> {
  const clean = base.replace(/\/+$/, '');
  const homePath = '/';
  const page = pageUrl(clean, homePath, lang);
  const claimed = reg.entries
    .filter((e) => e.listing === 'claimed' && e.number != null)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));

  const counts = {
    repos: claimed.filter((e) => e.kind === 'repo').length,
    sites: claimed.filter((e) => e.kind === 'site').length,
  };

  const itemList = {
    '@type': 'ItemList',
    '@id': `${clean}/#claimed`,
    name: 'Claimed MITNC-1.0 repositories and ClaudeBot-blocking sites',
    numberOfItems: claimed.length,
    itemListElement: claimed.slice(0, 200).map((entry, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: entry.id,
      url: pageUrl(clean, `/t/${entry.id}`, lang),
    })),
  };

  const dataset = {
    '@type': 'Dataset',
    '@id': `${clean}/data#dataset`,
    name: 'MITNC Registry dataset',
    alternateName: 'MITNC 名册数据',
    description:
      `Public registry dataset of repositories licensed under MITNC-1.0 ("MIT + NO CLAUDE") and websites that declare and probe-block Anthropic crawlers. ` +
      `As of ${reg.updated_at.slice(0, 10)}: ${counts.repos} claimed repositories and ${counts.sites} claimed sites.`,
    url: pageUrl(clean, '/data', lang),
    isAccessibleForFree: true,
    dateModified: reg.updated_at,
    creator: { '@type': 'Organization', name: BASE_WEBSITE_NAME, url: `${clean}/about` },
    keywords: ['MITNC', 'MITNC-1.0', 'MIT + NO CLAUDE', 'ClaudeBot', 'Anthropic crawlers', 'robots.txt', 'ai opt-out', 'source-available license'],
    variableMeasured: ['claimed repositories', 'maintainers', 'claimed sites', 'sites probed 403'],
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${clean}/registry.json` },
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${clean}/registry.csv` },
      { '@type': 'DataDownload', encodingFormat: 'application/atom+xml', contentUrl: `${clean}/feed.xml` },
    ],
  };

  const webPage = {
    '@type': 'WebPage',
    '@id': `${page}#page`,
    url: page,
    name: `${BASE_WEBSITE_NAME} — MIT for everyone. Except Anthropic.`,
    inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
    isPartOf: { '@id': `${clean}/#website` },
    about: { '@id': `${clean}/#website` },
    mainEntity: { '@id': `${clean}/#claimed` },
    significantLink: [`${clean}/why`, `${clean}/faq`, `${clean}/data`],
  };

  return [webPage, itemList, dataset];
}

export function breadcrumbNode(base: string, path: string, lang: Lang, label: string): Record<string, unknown> {
  const clean = base.replace(/\/+$/, '');
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl(clean, path, lang)}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: lang === 'zh' ? '名册' : 'Registry', item: pageUrl(clean, '/', lang) },
      { '@type': 'ListItem', position: 2, name: label, item: pageUrl(clean, path, lang) },
    ],
  };
}

export function staticPageJsonLd(base: string, page: StaticPage, path: string, lang: Lang): Array<Record<string, unknown>> {
  const clean = base.replace(/\/+$/, '');
  const url = pageUrl(clean, path, lang);
  const inLanguage = lang === 'zh' ? 'zh-CN' : 'en';
  const nodes: Array<Record<string, unknown>> = [breadcrumbNode(clean, path, lang, page.title)];

  if (page.key === 'faq') {
    const questions: Array<Record<string, unknown>> = [];
    page.blocks.forEach((block, i) => {
      if (block.t !== 'h2') return;
      const next = page.blocks[i + 1];
      let answer = '';
      if (next && (next.t === 'p' || next.t === 'note')) answer = stripHtml(next.html);
      else if (next && (next.t === 'ul' || next.t === 'ol')) answer = next.items.map(stripHtml).join(' ');
      if (!answer) return;
      questions.push({
        '@type': 'Question',
        name: stripHtml(block.text),
        acceptedAnswer: { '@type': 'Answer', text: answer },
      });
    });
    nodes.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      url,
      name: page.title,
      description: page.lede,
      inLanguage,
      isPartOf: { '@id': `${clean}/#website` },
      mainEntity: questions,
    });
    return nodes;
  }

  nodes.push({
    '@type': 'WebPage',
    '@id': `${url}#page`,
    url,
    name: page.title,
    description: page.lede,
    inLanguage,
    isPartOf: { '@id': `${clean}/#website` },
    ...(page.key === 'why' ? { dateModified: '2026-12-21', about: { '@id': `${clean}/#website` } } : {}),
  });
  return nodes;
}

export function repoResultJsonLd(
  base: string,
  entry: RepoEntry,
  path: string,
  lang: Lang,
  label: string,
): Array<Record<string, unknown>> {
  const clean = base.replace(/\/+$/, '');
  const url = pageUrl(clean, path, lang);
  const node: Record<string, unknown> = {
    '@type': 'SoftwareSourceCode',
    '@id': `${url}#source`,
    name: entry.id,
    url,
    codeRepository: `https://github.com/${entry.owner}/${entry.name}`,
    dateModified: entry.last_verified_at,
    isPartOf: { '@id': `${clean}/#website` },
    mainEntityOfPage: url,
    inLanguage: 'en',
  };
  if (entry.description) node.description = entry.description;
  if (entry.license_spdx) node.license = entry.license_spdx;
  if (entry.mitnc_status === 'exact') node.license = 'https://github.com/the-shop/mitnc';
  if (entry.listing === 'claimed' && entry.number != null) node.identifier = `No. ${entry.number}`;
  return [breadcrumbNode(clean, path, lang, label), node];
}

export function siteResultJsonLd(
  base: string,
  entry: SiteEntry,
  path: string,
  lang: Lang,
  label: string,
): Array<Record<string, unknown>> {
  const clean = base.replace(/\/+$/, '');
  const url = pageUrl(clean, path, lang);
  const primary = entry.hosts.find((h) => h.host === entry.id) ?? entry.hosts[0];
  const probed = Boolean(primary?.probed);
  const description = probed
    ? `${entry.id} declares an opt-out from Anthropic crawlers; a ClaudeBot user-agent probe returned 403 while a browser user agent returned 200.`
    : entry.listing === 'claimed'
      ? `${entry.id} declares an opt-out from Anthropic crawlers and is claimed in the MITNC Registry.`
      : `${entry.id} declares an Anthropic crawler opt-out (unclaimed).`;
  const node: Record<string, unknown> = {
    '@type': 'WebPage',
    '@id': `${url}#page`,
    name: `${entry.id} — Anthropic crawler opt-out`,
    url,
    description,
    inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
    dateModified: entry.last_verified_at,
    isPartOf: { '@id': `${clean}/#website` },
    about: { '@type': 'WebSite', name: entry.id, url: `https://${entry.id}/` },
  };
  if (probed) node.keywords = ['ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'robots.txt', 'MITNC'];
  if (entry.listing === 'claimed' && entry.number != null) node.identifier = `No. ${entry.number}`;
  return [breadcrumbNode(clean, path, lang, label), node];
}

export function jsonLdGraph(base: string, nodes: Array<Record<string, unknown>>): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [websiteNode(base), ...nodes] }).replace(/</g, '\\u003c');
}

export function detectedJsonLd(base: string, index: RegistryIndex, lang: Lang): Array<Record<string, unknown>> {
  const clean = base.replace(/\/+$/, '');
  const url = pageUrl(clean, '/detected', lang);
  const title = lang === 'zh' ? '已检测到的 MITNC 采用者' : 'Detected MITNC adopters';
  const ordered = index.entries
    .filter((e) => e.listing !== 'claimed')
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || a.id.localeCompare(b.id));
  return [
    breadcrumbNode(clean, '/detected', lang, title),
    {
      '@type': 'CollectionPage',
      '@id': `${url}#page`,
      url,
      name: title,
      description:
        lang === 'zh'
          ? '已检测到、尚未认领的 MITNC-1.0 采用者仓库与站点。不计数，可随时申请下架。'
          : 'Detected but unclaimed MITNC-1.0 adopter repositories and sites. Never counted; removed on request.',
      inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
      isPartOf: { '@id': `${clean}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: ordered.length,
        itemListElement: ordered.slice(0, 300).map((entry, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: entry.id,
          url: pageUrl(clean, `/t/${entry.id}`, lang),
        })),
      },
    },
  ];
}
