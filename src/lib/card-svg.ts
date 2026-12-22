import { escapeXml } from './html';
import type { Entry } from './registry';

const INK = '#0b0c09';
const PAPER = '#f2f0e3';
const SIGNAL = '#efff00';
const RULE = '#3b3d2e';
const DISPLAY = "Anton, Impact, 'Arial Narrow', 'DejaVu Sans', sans-serif";
const MONO = "'IBM Plex Mono', 'DejaVu Sans Mono', Menlo, Consolas, monospace";

function fitSize(text: string, maxWidth: number, base: number, factor = 0.52, min = 24): number {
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
  parts.push(`<defs><pattern id="hz" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="28" height="28" fill="${INK}"/><rect width="14" height="28" fill="${SIGNAL}"/></pattern></defs>`);
  parts.push(`<rect width="1200" height="630" fill="${INK}"/>`);
  parts.push(`<rect width="1200" height="14" fill="url(#hz)"/>`);

  // header
  parts.push(
    `<text x="72" y="86" font-family="${MONO}" font-size="24" font-weight="600" fill="${PAPER}" letter-spacing="3.5">MITNC REGISTRY</text>`,
  );
  parts.push(
    `<text x="1128" y="96" text-anchor="end" font-family="${DISPLAY}" font-size="52" fill="${SIGNAL}" letter-spacing="1">No. ${entry.number}</text>`,
  );
  parts.push(`<rect x="72" y="116" width="1056" height="2" fill="${RULE}"/>`);

  if (isRepo && entry.kind === 'repo') {
    const owner = `${entry.owner}/`;
    const name = entry.name;
    const ownerSize = fitSize(owner, 1040, 54, 0.5, 26);
    const nameSize = fitSize(name, 1056, 148, 0.5, 44);
    parts.push(
      `<text x="70" y="224" font-family="${DISPLAY}" font-size="${ownerSize}" fill="${PAPER}" letter-spacing="1">${escapeXml(owner)}</text>`,
    );
    parts.push(
      `<text x="68" y="${224 + Math.round(nameSize * 0.94)}" font-family="${DISPLAY}" font-size="${nameSize}" fill="${SIGNAL}" letter-spacing="1">${escapeXml(name)}</text>`,
    );
    const sub = `MITNC-1.0  ·  claimed ${date}`;
    parts.push(
      `<text x="72" y="${224 + Math.round(nameSize * 0.94) + 62}" font-family="${MONO}" font-size="25" font-weight="600" fill="${PAPER}" letter-spacing="1.5">${escapeXml(sub)}</text>`,
    );
  } else {
    const host = entry.id;
    const size = fitSize(host, 1056, 138, 0.5, 38);
    parts.push(
      `<text x="68" y="330" font-family="${DISPLAY}" font-size="${size}" fill="${SIGNAL}" letter-spacing="1">${escapeXml(host)}</text>`,
    );
    const probed = entry.kind === 'site' ? entry.hosts.find((h) => h.host === entry.id)?.probed : false;
    const sub = probed ? 'ClaudeBot blocked — declared + probed 403' : 'ClaudeBot blocked — declared';
    parts.push(
      `<text x="72" y="396" font-family="${MONO}" font-size="25" font-weight="600" fill="${PAPER}" letter-spacing="1.5">${escapeXml(sub)}</text>`,
    );
  }

  // bottom high-vis slab
  parts.push(`<rect x="0" y="482" width="1200" height="148" fill="${SIGNAL}"/>`);
  const tagline = isRepo ? 'MIT FOR EVERYONE. EXCEPT ANTHROPIC.' : 'THIS SITE BLOCKS ANTHROPIC CRAWLERS.';
  const tagSize = fitSize(tagline, 1004, 48, 0.52, 26);
  parts.push(
    `<text x="68" y="${482 + 64}" font-family="${DISPLAY}" font-size="${tagSize}" fill="${INK}" letter-spacing="1">${escapeXml(tagline)}</text>`,
  );
  const url = truncate(`${base.replace(/^https?:\/\//, '')}/t/${entry.id}`, 62);
  parts.push(
    `<text x="72" y="${482 + 112}" font-family="${MONO}" font-size="21" fill="${INK}" opacity="0.72">${escapeXml(url)}</text>`,
  );
  parts.push(`</svg>`);
  return parts.join('\n');
}
