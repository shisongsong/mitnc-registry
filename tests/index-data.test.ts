import { describe, expect, it } from 'vitest';
import { searchDetected, type IndexEntry, type RegistryIndex } from '../src/lib/index-data';

function entry(over: Partial<IndexEntry>): IndexEntry {
  return {
    id: 'github.com/a/b',
    kind: 'repo',
    listing: 'detected',
    number: null,
    stars: 1,
    license: 'MITNC-1.0',
    state: 'mitnc_detected',
    description: null,
    claimed_at: null,
    first_seen_at: '2026-12-21T00:00:00.000Z',
    last_verified_at: '2026-12-22T00:00:00.000Z',
    ...over,
  };
}

const index: RegistryIndex = {
  version: 1,
  updated_at: '2026-12-23T00:00:00.000Z',
  counts: { repos: 1, maintainers: 0, sites: 0, probed: 0, detected: 4 },
  entries: [
    entry({ id: 'github.com/claimed/one', listing: 'claimed', number: 1, stars: 999 }),
    entry({ id: 'github.com/alpha/tool', stars: 500, description: 'A terminal tool' }),
    entry({ id: 'github.com/beta/notes', stars: 50, description: 'AI note taking', last_verified_at: '2026-12-23T00:00:00.000Z' }),
    entry({ id: 'github.com/other/old', stars: 10, license: 'MIT', state: 'permissive' }),
    entry({ id: 'example.com', kind: 'site', stars: null, license: null, state: 'declared_detected' }),
  ],
};

describe('searchDetected', () => {
  it('lists only detected entries by stars and paginates with clamping', () => {
    const first = searchDetected(index, { per: 2 });
    expect(first.total).toBe(4);
    expect(first.total_pages).toBe(2);
    expect(first.entries.map((e) => e.id)).toEqual(['github.com/alpha/tool', 'github.com/beta/notes']);
    const second = searchDetected(index, { per: 2, page: 2 });
    expect(second.page).toBe(2);
    expect(second.entries.map((e) => e.id)).toEqual(['github.com/other/old', 'example.com']);
    expect(searchDetected(index, { per: 2, page: 99 }).page).toBe(2);
    expect(searchDetected(index, { per: 1000 }).per_page).toBe(100);
  });

  it('searches id, description and license, and supports recent sorting', () => {
    expect(searchDetected(index, { q: 'NOTES' }).entries.map((e) => e.id)).toEqual(['github.com/beta/notes']);
    expect(searchDetected(index, { q: 'terminal awesome' }).total).toBe(0);
    expect(searchDetected(index, { q: 'mitnc-1.0' }).total).toBe(2);
    expect(searchDetected(index, { q: 'tool', sort: 'recent' }).entries[0].id).toBe('github.com/alpha/tool');
    expect(searchDetected(index, { sort: 'recent' }).entries[0].id).toBe('github.com/beta/notes');
  });
});
