export type StaticPageKey = 'why' | 'mitnc-1-0' | 'faq' | 'block-claudebot' | 'use' | 'what-this-is-not' | 'data' | 'about';

export const STATIC_PAGES: Array<{ key: StaticPageKey; path: string }> = [
  { key: 'why', path: '/why' },
  { key: 'mitnc-1-0', path: '/mitnc-1-0' },
  { key: 'faq', path: '/faq' },
  { key: 'block-claudebot', path: '/block-claudebot' },
  { key: 'use', path: '/use' },
  { key: 'what-this-is-not', path: '/what-this-is-not' },
  { key: 'data', path: '/data' },
  { key: 'about', path: '/about' },
];

export type Block =
  | { t: 'h2'; text: string }
  | { t: 'p'; html: string }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; items: string[] }
  | { t: 'code'; text: string }
  | { t: 'note'; html: string }
  | { t: 'table'; head: string[]; rows: string[][] };

export interface StaticPage {
  key: StaticPageKey;
  path: string;
  title: string;
  lede: string;
  blocks: Block[];
}

export interface PageContext {
  origin: string;
  siteRepoUrl: string;
  signingPublicKeyPem?: string;
  registryUpdatedAt?: string;
}

export function pagePath(key: StaticPageKey): string {
  return `/${key}`;
}
