import { ui } from '../content/copy';
import type { PageContext, StaticPageKey } from '../content/types';
import { html, raw, type SafeHtml } from '../lib/html';
import { htmlLang, type Lang } from '../lib/lang';
import { jsonLdGraph, pageUrl } from '../lib/seo';
import { BING_SITE_VERIFICATION } from '../lib/site-verification';
import { STYLES_CSS } from './styles-data';

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%230b0c09'/%3E%3Crect x='4' y='4' width='56' height='56' fill='%23efff00'/%3E%3Ctext x='32' y='50' font-family='Arial Black,Helvetica,Arial,sans-serif' font-size='44' font-weight='900' text-anchor='middle' fill='%230b0c09'%3EM%3C/text%3E%3C/svg%3E";

export interface LayoutInput {
  lang: Lang;
  title: string;
  description: string;
  origin: string;
  path: string;
  search?: string;
  image?: string;
  noindex?: boolean;
  bodyClass?: string;
  ctx: PageContext;
  pageKey?: StaticPageKey;
  jsonLd?: Array<Record<string, unknown>>;
}

export function switchLangHref(current: Lang, path: string, search = ''): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.set('lang', current === 'zh' ? 'en' : 'zh');
  return `${path}?${params.toString()}`;
}

export function layout(input: LayoutInput, body: SafeHtml): SafeHtml {
  const c = ui[input.lang];
  const base = input.origin.replace(/\/+$/, '');
  const canonical = input.noindex ? `${base}${input.path}` : pageUrl(base, input.path, input.lang);
  const enUrl = pageUrl(base, input.path, 'en');
  const zhUrl = pageUrl(base, input.path, 'zh');
  const image = input.image ?? `${base}/og.png`;
  const imageAlt = input.image ? input.title : 'MITNC Registry — MIT for everyone. Except Anthropic.';
  const switchHref = switchLangHref(input.lang, input.path, input.search ?? '');
  const removeHref = `${input.ctx.siteRepoUrl.replace(/\/+$/, '')}/issues/new?template=remove-listing.yml`;
  const lang = htmlLang(input.lang);
  const nav = c.nav;

  return html`<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${input.title}</title>
<meta name="description" content="${input.description}">
<meta name="robots" content="${input.noindex ? 'noindex' : 'index, follow, max-image-preview:large'}">
<link rel="canonical" href="${canonical}">
${input.noindex ? '' : html`<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="zh-CN" href="${zhUrl}">
<link rel="alternate" hreflang="x-default" href="${enUrl}">`}
<link rel="alternate" type="application/atom+xml" title="MITNC Registry — newest claims" href="${base}/feed.xml">
<meta name="msvalidate.01" content="${BING_SITE_VERIFICATION}">
<meta name="application-name" content="MITNC Registry">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b0c09">
<link rel="icon" href="${raw(FAVICON)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${c.meta.siteName}">
<meta property="og:locale" content="${input.lang === 'zh' ? 'zh_CN' : 'en_US'}">
<meta property="og:locale:alternate" content="${input.lang === 'zh' ? 'en_US' : 'zh_CN'}">
<meta property="og:title" content="${input.title}">
<meta property="og:description" content="${input.description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${imageAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${input.title}">
<meta name="twitter:description" content="${input.description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${imageAlt}">
${input.noindex ? '' : html`<script type="application/ld+json">${raw(jsonLdGraph(base, input.jsonLd ?? []))}</script>`}
<style>${raw(STYLES_CSS)}</style>
</head>
<body${input.bodyClass ? html` class="${input.bodyClass}"` : ''}>
<a class="skip" href="#main">${nav.skip}</a>
<header class="top">
  <div class="wrap top-inner">
    <a class="logo" href="/" aria-label="${nav.homeLabel}">
      <span class="logo-mark">MITNC</span>
      <span class="logo-sub">NO CLAUDE</span>
    </a>
    <nav class="top-nav" aria-label="Primary">
      <a href="/why${input.lang === 'zh' ? '?lang=zh' : ''}">${nav.why}</a>
      <a href="/faq${input.lang === 'zh' ? '?lang=zh' : ''}">${nav.faq}</a>
      <a class="lang-switch" href="${switchHref}" hreflang="${input.lang === 'zh' ? 'en' : 'zh-CN'}" aria-label="${nav.switchLabel}">${nav.langSwitch}</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <p class="foot-tag">${c.footer.tag}</p>
        <p class="foot-name">${c.meta.siteName}</p>
      </div>
      <nav class="foot-links" aria-label="Footer">
        <a href="/why${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.why}</a>
        <a href="/mitnc-1-0${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.license}</a>
        <a href="/detected${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.detected}</a>
        <a href="/faq${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.faq}</a>
        <a href="/block-claudebot${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.block}</a>
        <a href="/use${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.use}</a>
        <a href="/data${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.data}</a>
        <a href="/what-this-is-not${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.notAbout}</a>
        <a href="/about${input.lang === 'zh' ? '?lang=zh' : ''}">${c.footer.about}</a>
        <a href="${removeHref}" rel="nofollow">${c.footer.remove}</a>
      </nav>
    </div>
    <p class="foot-disclaimer">${c.footer.disclaimer}</p>
  </div>
</footer>
<script>
document.addEventListener('click', function (ev) {
  var btn = ev.target && ev.target.closest ? ev.target.closest('[data-copy-target]') : null;
  if (!btn) return;
  var el = document.querySelector(btn.getAttribute('data-copy-target'));
  if (!el) return;
  var text = el.textContent || '';
  var label = btn.getAttribute('data-label') || btn.textContent || '';
  var copied = btn.getAttribute('data-copied') || 'Copied';
  function done() {
    btn.textContent = copied;
    btn.classList.add('is-copied');
    setTimeout(function () { btn.textContent = label; btn.classList.remove('is-copied'); }, 1600);
  }
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
});
</script>
</body>
</html>`;
}
