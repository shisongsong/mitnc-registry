import type { Entry } from './registry';
import { escapeXml } from './html';

const MONO = "ui-monospace, 'DejaVu Sans Mono', Menlo, Consolas, 'Liberation Mono', monospace";

function segmentWidth(text: string, charW = 6.82, pad = 20): number {
  return Math.ceil(text.length * charW + pad);
}

/** SVG badge for claimed entries; null for anything not claimed. */
export function renderBadgeSvg(entry: Entry): string | null {
  if (entry.listing !== 'claimed' || entry.number == null) return null;
  const isRepo = entry.kind === 'repo';
  const left = isRepo ? 'MITNC' : 'ClaudeBot';
  const right = isRepo ? `NO CLAUDE · No. ${entry.number}` : `blocked · No. ${entry.number}`;
  const height = 28;
  const leftW = segmentWidth(left);
  const rightW = segmentWidth(right);
  const width = leftW + rightW;
  const title = escapeXml(`${left} ${right}`);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<defs><clipPath id="b"><rect width="${width}" height="${height}" rx="6"/></clipPath></defs>`,
    `<g clip-path="url(#b)">`,
    `<rect width="${width}" height="${height}" fill="#14110d"/>`,
    `<rect width="${leftW}" height="${height}" fill="#e8401c"/>`,
    `</g>`,
    `<text x="${(leftW / 2).toFixed(1)}" y="18.6" text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="700" fill="#14110d" letter-spacing="0.2">${escapeXml(left)}</text>`,
    `<text x="${(leftW + rightW / 2).toFixed(1)}" y="18.6" text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="700" fill="#f2ece0" letter-spacing="0.2">${escapeXml(right)}</text>`,
    `</svg>`,
  ].join('');
}

export function badgeMarkdown(entry: Entry, origin: string): string | null {
  if (entry.listing !== 'claimed') return null;
  const alt = entry.kind === 'repo' ? `MITNC · NO CLAUDE · No. ${entry.number}` : `ClaudeBot blocked · No. ${entry.number}`;
  const base = origin.replace(/\/+$/, '');
  return `[![${alt}](${base}/badge/${entry.id}.svg)](${base}/t/${entry.id})`;
}

export function badgeHtml(entry: Entry, origin: string): string | null {
  if (entry.listing !== 'claimed') return null;
  const alt = entry.kind === 'repo' ? `MITNC · NO CLAUDE · No. ${entry.number}` : `ClaudeBot blocked · No. ${entry.number}`;
  const base = origin.replace(/\/+$/, '');
  return `<a href="${base}/t/${entry.id}"><img src="${base}/badge/${entry.id}.svg" alt="${escapeXml(alt)}" height="28"></a>`;
}
