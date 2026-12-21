import { createHash } from 'node:crypto';
import { CANONICAL_MITNC_TEXT } from './mitnc-text';

export type LicenseKind = 'mitnc' | 'mit' | 'apache-2.0' | 'bsd' | 'other' | 'none';

export interface MitncMatch {
  status: 'exact' | 'near' | 'none';
  normalized_sha256: string;
  features: string[];
  canonical_sha256: string;
}

export function sha256Hex(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Normalization used for MITNC matching: drop the copyright line(s) and the
 * SPDX tag (they legitimately differ between projects), collapse whitespace,
 * lowercase. Everything else must match the canonical text.
 */
export function normalizeLicenseText(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => !/^\s*copyright\b/i.test(line) && !/^\s*spdx-license-identifier\s*:/i.test(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const CANONICAL_NORMALIZED = normalizeLicenseText(CANONICAL_MITNC_TEXT);
export const CANONICAL_NORMALIZED_SHA256 = sha256Hex(CANONICAL_NORMALIZED);

const MITNC_FEATURES = [
  'mit + no claude license (mitnc-1.0)',
  'mitnc-1.0',
  'no claude exclusion and reservation of rights',
  'excluded party',
  'no license, permission, or right of any kind',
  'article 4(3) of eu directive',
];

export function matchMitnc(text: string | null | undefined): MitncMatch {
  if (!text || !text.trim()) {
    return { status: 'none', normalized_sha256: '', features: [], canonical_sha256: CANONICAL_NORMALIZED_SHA256 };
  }
  const normalized = normalizeLicenseText(text);
  const features = MITNC_FEATURES.filter((feature) => normalized.includes(feature));
  const hash = sha256Hex(normalized);
  if (normalized === CANONICAL_NORMALIZED) {
    return { status: 'exact', normalized_sha256: hash, features, canonical_sha256: CANONICAL_NORMALIZED_SHA256 };
  }
  if (features.length >= 3) {
    return { status: 'near', normalized_sha256: hash, features, canonical_sha256: CANONICAL_NORMALIZED_SHA256 };
  }
  return { status: 'none', normalized_sha256: hash, features, canonical_sha256: CANONICAL_NORMALIZED_SHA256 };
}

const SPDX_MAP: Record<string, LicenseKind> = {
  MIT: 'mit',
  'Apache-2.0': 'apache-2.0',
  'BSD-2-Clause': 'bsd',
  'BSD-3-Clause': 'bsd',
  'BSD-3-Clause-Clear': 'bsd',
};

export function classifyLicense(input: { text?: string | null; spdx?: string | null }): { kind: LicenseKind; match: MitncMatch } {
  const match = matchMitnc(input.text);
  if (match.status === 'exact') return { kind: 'mitnc', match };

  const spdx = (input.spdx ?? '').trim();
  if (spdx && spdx !== 'NOASSERTION' && spdx !== 'NONE') {
    const mapped = SPDX_MAP[spdx];
    if (mapped && match.status !== 'near') return { kind: mapped, match };
    if (mapped && match.status === 'near') {
      // GitHub recognised MIT/Apache text but the body looks like a modified MITNC text.
      return { kind: 'other', match };
    }
    return { kind: 'other', match };
  }

  if (input.text && input.text.trim()) return { kind: 'other', match };
  return { kind: 'none', match };
}

export function licenseKindLabel(kind: LicenseKind): string {
  switch (kind) {
    case 'mitnc':
      return 'MITNC-1.0';
    case 'mit':
      return 'MIT';
    case 'apache-2.0':
      return 'Apache-2.0';
    case 'bsd':
      return 'BSD';
    case 'other':
      return 'Other';
    case 'none':
      return 'None';
  }
}
