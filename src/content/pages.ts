import type { Lang } from '../lib/lang';
import type { PageContext, StaticPage, StaticPageKey } from './types';
import { buildPagesEn } from './pages.en';
import { buildPagesZh } from './pages.zh';

function substitute(value: string, ctx: PageContext): string {
  return value
    .replaceAll('{origin}', ctx.origin.replace(/\/+$/, ''))
    .replaceAll('{siteRepoUrl}', ctx.siteRepoUrl.replace(/\/+$/, ''));
}

function applyContext(page: StaticPage, ctx: PageContext, lang: Lang): StaticPage {
  const sub = <T extends string>(s: T): T => substitute(s, ctx) as T;
  const blocks = page.blocks.map((block) => {
    switch (block.t) {
      case 'p':
      case 'note':
        return { ...block, html: sub(block.html) };
      case 'ul':
      case 'ol':
        return { ...block, items: block.items.map(sub) };
      case 'table':
        return { ...block, head: block.head.map(sub), rows: block.rows.map((row) => row.map(sub)) };
      default:
        return block;
    }
  });

  if (page.key === 'about') {
    blocks.push(
      ctx.signingPublicKeyPem
        ? { t: 'p', html: lang === 'zh' ? '本实例启用了快照签名。公钥如下：' : 'Snapshot signing is enabled on this instance. The public key is:' }
        : {
            t: 'p',
            html:
              lang === 'zh'
                ? '本实例目前未启用快照签名（未配置签名密钥）。未签名的快照仍逐字节保存在 <code>/snapshots/</code> 下，可从任意镜像比对。'
                : 'Snapshot signing is not enabled on this instance (no signing key configured). Unsigned snapshots are still stored byte-for-byte under <code>/snapshots/</code> and can be compared across mirrors.',
          },
    );
    if (ctx.signingPublicKeyPem) {
      blocks.push({ t: 'code', text: ctx.signingPublicKeyPem.trim() });
      blocks.push({
        t: 'p',
        html:
          lang === 'zh'
            ? '验证方式：<code>openssl pkeyutl -verify -pubin -inkey pub.pem -rawin -in snapshots/YYYY-MM-DD.json -sigfile &lt;(base64 -d snapshots/YYYY-MM-DD.json.sig)</code>，或使用仓库中的 <code>verifySnapshot</code>。'
            : 'Verify with <code>openssl pkeyutl -verify -pubin -inkey pub.pem -rawin -in snapshots/YYYY-MM-DD.json -sigfile &lt;(base64 -d snapshots/YYYY-MM-DD.json.sig)</code>, or with <code>verifySnapshot</code> from the repository.',
      });
    }
  }

  return { ...page, lede: sub(page.lede), blocks };
}

export function getStaticPages(lang: Lang, ctx: PageContext): StaticPage[] {
  const pages = lang === 'zh' ? buildPagesZh() : buildPagesEn();
  return pages.map((page) => applyContext(page, ctx, lang));
}

export function getStaticPage(lang: Lang, key: StaticPageKey, ctx: PageContext): StaticPage | undefined {
  return getStaticPages(lang, ctx).find((page) => page.key === key);
}
