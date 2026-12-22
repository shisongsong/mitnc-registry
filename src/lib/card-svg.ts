import { escapeXml } from './html';
import type { Entry } from './registry';
import { ANTON_WOFF2_B64, PLEX_MONO_400_WOFF2_B64, PLEX_MONO_600_WOFF2_B64 } from './card-fonts-data';

const INK = '#0b0c09';
const PAPER = '#f2f0e3';
const SIGNAL = '#efff00';
const RULE = '#3b3d2e';
const DISPLAY = "Anton, Impact, 'Arial Narrow', 'DejaVu Sans', sans-serif";
const MONO = "'IBM Plex Mono', 'DejaVu Sans Mono', Menlo, Consolas, monospace";

const FONT_FACES = [
  `@font-face{font-family:"Anton";font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${ANTON_WOFF2_B64}) format("woff2");}`,
  `@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${PLEX_MONO_400_WOFF2_B64}) format("woff2");}`,
  `@font-face{font-family:"IBM Plex Mono";font-style:normal;font-weight:600;src:url(data:font/woff2;base64,${PLEX_MONO_600_WOFF2_B64}) format("woff2");}`,
].join('');

function fitSize(text: string, maxWidth: number, base: number, factor = 0.5, min = 24): number {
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
  parts.push(`<defs>`);
  parts.push(`<style><![CDATA[${FONT_FACES}]]></style>`);
  parts.push(
    `<pattern id="hz" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="28" height="28" fill="${INK}"/><rect width="14" height="28" fill="${SIGNAL}"/></pattern>`,
  );
  parts.push(`</defs>`);
  parts.push(`<rect width="1200" height="630" fill="${INK}"/>`);
  parts.push(`<rect width="1200" height="14" fill="url(#hz)"/>`);

  // header: site logo lockup + entry number
  parts.push(`<path d="M64 44 H204 L212 86 H64 Z" fill="${SIGNAL}"/>`);
  parts.push(`<text x="74" y="76" font-family="Anton" font-size="29" fill="${INK}" letter-spacing="1">MITNC</text>`);
  parts.push(
    `<text x="230" y="74" font-family="${MONO}" font-size="19" font-weight="600" fill="${SIGNAL}" letter-spacing="4">NO CLAUDE</text>`,
  );
  parts.push(
    `<text x="1132" y="88" text-anchor="end" font-family="Anton" font-size="50" fill="${SIGNAL}" letter-spacing="1">No. ${entry.number}</text>`,
  );
  parts.push(`<rect x="64" y="112" width="1072" height="2" fill="${RULE}"/>`);

  let tagline: string;
  if (isRepo && entry.kind === 'repo') {
    const owner = `${entry.owner}/`;
    const name = entry.name;
    const ownerSize = fitSize(owner, 1000, 52, 0.5, 26);
    const nameSize = fitSize(name, 1040, 144, 0.5, 42);
    const nameBaseline = 230 + Math.round(nameSize * 0.94);
    parts.push(
      `<text x="62" y="230" font-family="Anton" font-size="${ownerSize}" fill="${PAPER}" letter-spacing="1">${escapeXml(owner)}</text>`,
    );
    parts.push(
      `<text x="60" y="${nameBaseline}" font-family="Anton" font-size="${nameSize}" fill="${SIGNAL}" letter-spacing="1">${escapeXml(name)}</text>`,
    );
    const sub = `MITNC-1.0  ·  claimed ${date}`;
    parts.push(
      `<text x="64" y="${nameBaseline + 58}" font-family="${MONO}" font-size="25" font-weight="600" fill="${PAPER}" letter-spacing="1.5">${escapeXml(sub)}</text>`,
    );
    tagline = 'MIT FOR EVERYONE. EXCEPT ANTHROPIC.';
  } else {
    const host = entry.id;
    const size = fitSize(host, 1040, 136, 0.5, 36);
    parts.push(
      `<text x="60" y="330" font-family="Anton" font-size="${size}" fill="${SIGNAL}" letter-spacing="1">${escapeXml(host)}</text>`,
    );
    const probed = entry.kind === 'site' ? entry.hosts.find((h) => h.host === entry.id)?.probed : false;
    const sub = probed ? 'ClaudeBot blocked — declared + probed 403' : 'ClaudeBot blocked — declared';
    parts.push(
      `<text x="64" y="398" font-family="${MONO}" font-size="25" font-weight="600" fill="${PAPER}" letter-spacing="1.5">${escapeXml(sub)}</text>`,
    );
    tagline = 'THIS SITE BLOCKS ANTHROPIC CRAWLERS.';
  }

  // bottom high-vis slab: tagline, url, and the result-page stamp
  parts.push(`<rect x="0" y="482" width="1200" height="148" fill="${SIGNAL}"/>`);
  const tagSize = fitSize(tagline, 790, 46, 0.5, 24);
  parts.push(
    `<text x="60" y="546" font-family="Anton" font-size="${tagSize}" fill="${INK}" letter-spacing="1">${escapeXml(tagline)}</text>`,
  );
  const url = truncate(`${base.replace(/^https?:\/\//, '')}/t/${entry.id}`, 56);
  parts.push(
    `<text x="64" y="592" font-family="${MONO}" font-size="20" fill="${INK}" opacity="0.72">${escapeXml(url)}</text>`,
  );

  const probed = entry.kind === 'site' ? entry.hosts.find((h) => h.host === entry.id)?.probed : false;
  const stamp =
    entry.kind === 'site'
      ? probed
        ? { big: '403', small: 'BLOCKED' }
        : { big: 'NO', small: 'CLAUDE' }
      : { big: 'MITNC', small: 'CLAIMED' };
  const bigSize = stamp.big === 'MITNC' ? 44 : 62;
  const bigBaseline = stamp.big === 'MITNC' ? 556 : 562;
  parts.push(`<g transform="rotate(-4 1020 552)">`);
  parts.push(`<rect x="908" y="498" width="224" height="108" fill="${INK}"/>`);
  parts.push(`<rect x="915" y="505" width="210" height="94" fill="none" stroke="${SIGNAL}" stroke-width="2.5"/>`);
  parts.push(
    `<text x="1020" y="${bigBaseline}" text-anchor="middle" font-family="Anton" font-size="${bigSize}" fill="${SIGNAL}" letter-spacing="1">${stamp.big}</text>`,
  );
  parts.push(
    `<text x="1020" y="586" text-anchor="middle" font-family="${MONO}" font-size="14" font-weight="600" fill="${SIGNAL}" letter-spacing="5">${stamp.small}</text>`,
  );
  parts.push(`</g>`);

  parts.push(`</svg>`);
  return parts.join('\n');
}
