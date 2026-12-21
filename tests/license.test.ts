import { describe, expect, it } from 'vitest';
import { CANONICAL_MITNC_TEXT } from '../src/lib/mitnc-text';
import { CANONICAL_NORMALIZED_SHA256, classifyLicense, matchMitnc, normalizeLicenseText, sha256Hex } from '../src/lib/license';

const MIT_TEXT = `MIT License\n\nCopyright (c) 2024 Someone\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software...`;

describe('normalizeLicenseText', () => {
  it('drops copyright and SPDX lines, whitespace, case', () => {
    const a = normalizeLicenseText(CANONICAL_MITNC_TEXT);
    const b = normalizeLicenseText(CANONICAL_MITNC_TEXT.replace('Copyright (c) 2026 The Shop', 'Copyright (c) 2025 ACME Corp').replace(/\n/g, '\r\n').replace('MIT + NO CLAUDE License (MITNC-1.0)', 'MIT + NO CLAUDE License (MitNC-1.0)'));
    expect(a).toBe(b);
    expect(a.startsWith('mit + no claude license')).toBe(true);
  });
});

describe('matchMitnc', () => {
  it('matches the canonical text exactly', () => {
    const result = matchMitnc(CANONICAL_MITNC_TEXT);
    expect(result.status).toBe('exact');
    expect(result.normalized_sha256).toBe(CANONICAL_NORMALIZED_SHA256);
    expect(result.features.length).toBeGreaterThanOrEqual(5);
  });

  it('matches with a replaced copyright line and redundant whitespace', () => {
    const modified = CANONICAL_MITNC_TEXT.replace('Copyright (c) 2026 The Shop', 'Copyright (c) 2026 Example Org').replace(/\n\n/g, '\n\n   \n');
    expect(matchMitnc(modified).status).toBe('exact');
  });

  it('flags a modified body as near, not exact', () => {
    const modified = CANONICAL_MITNC_TEXT.replace('within 30 days of written notice', 'within 60 days of written notice');
    const result = matchMitnc(modified);
    expect(result.status).toBe('near');
    expect(result.normalized_sha256).not.toBe(CANONICAL_NORMALIZED_SHA256);
  });

  it('returns none for MIT and empty input', () => {
    expect(matchMitnc(MIT_TEXT).status).toBe('none');
    expect(matchMitnc('').status).toBe('none');
    expect(matchMitnc(null).status).toBe('none');
  });

  it('hashes are stable sha256 hex', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('classifyLicense', () => {
  it('detects MITNC regardless of GitHub spdx', () => {
    expect(classifyLicense({ text: CANONICAL_MITNC_TEXT, spdx: 'NOASSERTION' }).kind).toBe('mitnc');
    expect(classifyLicense({ text: CANONICAL_MITNC_TEXT, spdx: null }).kind).toBe('mitnc');
  });
  it('maps permissive spdx ids', () => {
    expect(classifyLicense({ text: null, spdx: 'MIT' }).kind).toBe('mit');
    expect(classifyLicense({ text: null, spdx: 'Apache-2.0' }).kind).toBe('apache-2.0');
    expect(classifyLicense({ text: null, spdx: 'BSD-3-Clause' }).kind).toBe('bsd');
  });
  it('treats a near-MITNC text as other even if GitHub guessed MIT', () => {
    const modified = CANONICAL_MITNC_TEXT.replace('within 30 days of written notice', 'within 60 days of written notice');
    const result = classifyLicense({ text: modified, spdx: 'MIT' });
    expect(result.kind).toBe('other');
    expect(result.match.status).toBe('near');
  });
  it('classifies no license and custom licenses', () => {
    expect(classifyLicense({ text: null, spdx: null }).kind).toBe('none');
    expect(classifyLicense({ text: 'All rights reserved.', spdx: 'NOASSERTION' }).kind).toBe('other');
  });
});
