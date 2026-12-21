import { describe, expect, it } from 'vitest';
import { buildNewFileUrl, buildResultPath, parseInput, parseResultId } from '../src/lib/ids';

describe('parseInput', () => {
  it.each([
    ['https://github.com/Foo/Bar', 'github.com/foo/bar'],
    ['github.com/Foo/Bar', 'github.com/foo/bar'],
    ['http://www.github.com/Foo/Bar.git', 'github.com/foo/bar'],
    ['https://github.com/Foo/Bar/tree/main/src', 'github.com/foo/bar'],
    ['git@github.com:Foo/Bar.git', 'github.com/foo/bar'],
    ['  github.com/foo/.github  ', 'github.com/foo/.github'],
  ])('repo %s -> %s', (input, id) => {
    const parsed = parseInput(input);
    expect(parsed).toMatchObject({ kind: 'repo', id });
  });

  it.each([
    ['https://Example.com/path?x=1#f', 'example.com'],
    ['example.com', 'example.com'],
    ['https://www.example.com/blog', 'www.example.com'],
    ['https://sub.example.co.uk:8443/a', 'sub.example.co.uk'],
    ['https://münchen.example/', 'xn--mnchen-3ya.example'],
  ])('site %s -> %s', (input, id) => {
    const parsed = parseInput(input);
    expect(parsed).toMatchObject({ kind: 'site', id, host: id });
  });

  it('rejects empty input', () => {
    expect(parseInput('   ')).toEqual({ kind: 'invalid', reason: 'empty' });
  });

  it.each(['github.com/foo', 'github.com/onlyone/', 'ftp://github.com/foo/bar'])('rejects unsupported repo input %s', (input) => {
    const parsed = parseInput(input);
    expect(parsed.kind).toBe('invalid');
  });

  it.each(['gitlab.com/foo/bar', 'codeberg.org/foo/bar', 'git@gitlab.com:foo/bar.git'])('rejects other forge %s', (input) => {
    expect(parseInput(input)).toEqual({ kind: 'invalid', reason: 'other_forge' });
  });

  it.each(['localhost', '127.0.0.1', 'intranet', 'foo.local', 'https://192.168.1.10/', 'exa mple.com', 'http://[::1]/'])('rejects non-public host %s', (input) => {
    const parsed = parseInput(input);
    expect(parsed.kind).toBe('invalid');
  });
});

describe('parseResultId', () => {
  it('parses repo ids', () => {
    expect(parseResultId('github.com/Foo/Bar')).toMatchObject({ kind: 'repo', id: 'github.com/foo/bar', owner: 'Foo', name: 'Bar' });
  });
  it('parses site ids', () => {
    expect(parseResultId('example.com')).toMatchObject({ kind: 'site', id: 'example.com' });
  });
  it('accepts url-encoded ids', () => {
    expect(parseResultId('github.com%2Ffoo%2Fbar')).toMatchObject({ kind: 'repo', id: 'github.com/foo/bar' });
  });
  it.each(['', 'foo', 'github.com', 'github.com/foo', 'example.com/path', 'a/b/c', 'localhost'])('rejects %s', (input) => {
    expect(parseResultId(input)).toBeNull();
  });
  it('builds result paths', () => {
    expect(buildResultPath('github.com/foo/bar')).toBe('/t/github.com/foo/bar');
  });
});

describe('buildNewFileUrl', () => {
  it('prefills file name and content', () => {
    const url = buildNewFileUrl('foo', 'bar', 'main', '.mitnc.json', '{"mitnc":"1.0"}');
    expect(url).toBe('https://github.com/foo/bar/new/main?filename=.mitnc.json&value=%7B%22mitnc%22%3A%221.0%22%7D');
  });
  it('keeps slashes in branch names', () => {
    const url = buildNewFileUrl('foo', 'bar', 'release/v1', '.mitnc.json', '{}');
    expect(url).toContain('/new/release/v1?');
  });
});
