import { Resvg } from '@resvg/resvg-js';
import { escapeXml } from './html';
import type { Entry } from './registry';

const INK = '#14110d';
const PAPER = '#f2ece0';
const SIGNAL = '#e8401c';
const MUTED = '#6f665a';
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const MONO = "'Menlo', 'DejaVu Sans Mono', Consolas, 'Courier New', monospace";

function fitSize(text: string, maxWidth: number, base: number, factor = 0.66, min = 26): number {
  const size = Math.min(base, maxWidth / Math.max(text.length, 1) / factor);
  return Math.max(Math.floor(size), min);
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** 1200x630 share card SVG for a claimed entry; null otherwise. */
export function renderCardSvg(entry: Entry, origin: string): string | null {
  if (entry.listing !== 'claimed' || entry.number == null) return null;
  const base = origin.replace(/\/+$/, '');
  const date = (entry.claimed_at ?? entry.last_verified_at ?? '').slice(0, 10);
  const isRepo = entry.kind === 'repo';
  const parts: string[] = [];

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">`);
  parts.push(`<rect width="1200" height="630" fill="${PAPER}"/>`);
  parts.push(`<rect x="8" y="8" width="1184" height="614" fill="none" stroke="${SIGNAL}" stroke-width="16"/>`);

  // header
  parts.push(
    `<text x="72" y="94" font-family="${MONO}" font-size="27" font-weight="700" fill="${INK}" letter-spacing="3">MITNC REGISTRY</text>`,
  );
  parts.push(
    `<text x="1128" y="96" text-anchor="end" font-family="${MONO}" font-size="31" font-weight="700" fill="${INK}">No. ${entry.number}</text>`,
  );
  parts.push(`<rect x="72" y="114" width="1056" height="4" fill="${INK}"/>`);

  if (isRepo && entry.kind === 'repo') {
    const owner = entry.owner;
    const name = entry.name;
    const ownerSize = fitSize(owner, 1056, 62);
    const nameSize = fitSize(name, 1056, 132);
    parts.push(
      `<text x="70" y="268" font-family="${SANS}" font-size="${ownerSize}" font-weight="700" fill="${INK}" letter-spacing="-1">${escapeXml(owner)}/</text>`,
    );
    parts.push(
      `<text x="68" y="${268 + Math.round(nameSize * 0.96)}" font-family="${SANS}" font-size="${nameSize}" font-weight="800" fill="${SIGNAL}" letter-spacing="-3">${escapeXml(name)}</text>`,
    );
    const sub = `MITNC-1.0  ·  claimed ${date}`;
    parts.push(`<text x="72" y="${268 + Math.round(nameSize * 0.96) + 58}" font-family="${MONO}" font-size="27" font-weight="700" fill="${INK}" letter-spacing="1">${escapeXml(sub)}</text>`);
  } else {
    const host = entry.id;
    const size = fitSize(host, 1056, 124);
    parts.push(
      `<text x="68" y="330" font-family="${SANS}" font-size="${size}" font-weight="800" fill="${SIGNAL}" letter-spacing="-3">${escapeXml(host)}</text>`,
    );
    const probed = entry.kind === 'site' ? entry.hosts.find((h) => h.host === entry.id)?.probed : false;
    const sub = `${probed ? 'ClaudeBot blocked — declared + probed 403' : 'ClaudeBot blocked — declared'}  ·  No. ${entry.number}`;
    parts.push(`<text x="72" y="408" font-family="${MONO}" font-size="27" font-weight="700" fill="${INK}" letter-spacing="1">${escapeXml(sub)}</text>`);
  }

  // bottom band
  parts.push(`<rect x="16" y="494" width="1168" height="120" fill="${INK}"/>`);
  const tagline = isRepo ? 'MIT for everyone. Except Anthropic.' : 'This site blocks Anthropic crawlers.';
  parts.push(`<text x="72" y="552" font-family="${SERIF}" font-size="42" font-weight="700" fill="${PAPER}">${escapeXml(tagline)}</text>`);
  const url = truncate(`${base.replace(/^https?:\/\//, '')}/t/${entry.id}`, 62);
  parts.push(`<text x="72" y="592" font-family="${MONO}" font-size="22" fill="${PAPER}" opacity="0.78">${escapeXml(url)}</text>`);
  parts.push(`</svg>`);
  return parts.join('\n');
}

export function svgToPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
  });
  return Buffer.from(resvg.render().asPng());
}

export function renderCardPng(svg: string): Buffer {
  return svgToPng(svg);
}
