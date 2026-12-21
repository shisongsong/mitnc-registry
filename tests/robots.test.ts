import { describe, expect, it } from 'vitest';
import { analyzeRobots, isPathAllowed, operatorRobotsTxt, parseRobots, recommendedRobotsSnippet, tokenBlocksAll } from '../src/lib/robots';

describe('parseRobots / isPathAllowed', () => {
  it('matches user-agent names case-insensitively and combines rules', () => {
    const robots = parseRobots(`User-agent: ClaudeBot\nUser-agent: Claude-SearchBot\nDisallow: /\n`);
    const analysis = analyzeRobots(`User-agent: ClaudeBot\nUser-agent: Claude-SearchBot\nDisallow: /\n`);
    expect(tokenBlocksAll(robots, 'claudebot')).toBe(true);
    expect(analysis.tokens.ClaudeBot).toBe(true);
    expect(analysis.tokens['Claude-SearchBot']).toBe(true);
    expect(analysis.tokens['Claude-User']).toBe(false);
    expect(analysis.declared).toBe(true);
  });

  it('a named group cancels the wildcard group (RFC 9309)', () => {
    const text = `User-agent: *\nDisallow: /private/\n\nUser-agent: ClaudeBot\nAllow: /\n`;
    const robots = parseRobots(text);
    expect(isPathAllowed(robots, 'ClaudeBot', '/private/x')).toBe(true);
    expect(isPathAllowed(robots, 'SomeOtherBot', '/private/x')).toBe(false);
    expect(tokenBlocksAll(robots, 'ClaudeBot')).toBe(false);
  });

  it('wildcard-only disallow blocks every token', () => {
    const analysis = analyzeRobots(`User-agent: *\nDisallow: /\n`);
    expect(analysis.wildcardBlocksAll).toBe(true);
    expect(analysis.tokens.ClaudeBot).toBe(true);
    expect(analysis.declared).toBe(true);
  });

  it('a later Allow: / overrides Disallow: /, but Allow: /foo does not', () => {
    const overridden = analyzeRobots(`User-agent: ClaudeBot\nDisallow: /\nAllow: /\n`);
    expect(overridden.tokens.ClaudeBot).toBe(false);
    const partial = analyzeRobots(`User-agent: ClaudeBot\nDisallow: /\nAllow: /foo\n`);
    expect(partial.tokens.ClaudeBot).toBe(true);
  });

  it('handles comments, blank lines, BOM and empty disallow', () => {
    const analysis = analyzeRobots(`\uFEFF# hello\nUser-agent: ClaudeBot # bots\nDisallow: # nothing\n`);
    expect(analysis.tokens.ClaudeBot).toBe(false);
    expect(analysis.declared).toBe(false);
  });

  it('supports * and $ wildcards in patterns', () => {
    const robots = parseRobots(`User-agent: ClaudeBot\nDisallow: /*.json$\n`);
    expect(isPathAllowed(robots, 'ClaudeBot', '/a/b.json')).toBe(false);
    expect(isPathAllowed(robots, 'ClaudeBot', '/a/b.json.txt')).toBe(true);
    expect(isPathAllowed(robots, 'ClaudeBot', '/')).toBe(true); // does not disallow the site
  });

  it('"Disallow: /$" blocks the homepage but allows deeper paths', () => {
    const analysis = analyzeRobots(`User-agent: ClaudeBot\nDisallow: /$\n`);
    expect(analysis.tokens.ClaudeBot).toBe(true);
  });

  it('treats a group with rules before any user-agent as ignored', () => {
    const robots = parseRobots(`Disallow: /\nUser-agent: ClaudeBot\nAllow: /x\n`);
    expect(tokenBlocksAll(robots, 'ClaudeBot')).toBe(false);
  });

  it('parses Content-Signal and the shared training token', () => {
    const analysis = analyzeRobots(`User-agent: *\nContent-Signal: search=no, ai-input=no, ai-train=no\nAllow: /\n\nUser-agent: __usage_ai-training\nDisallow: /\n`);
    expect(analysis.sharedTrainingBlocked).toBe(true);
    expect(analysis.contentSignal).toEqual({ search: 'no', 'ai-input': 'no', 'ai-train': 'no' });
    expect(analysis.declared).toBe(false); // shared token alone is not an Anthropic-named block
  });

  it('recognises the registry recommended snippet and the operator robots.txt', () => {
    const snippet = analyzeRobots(recommendedRobotsSnippet());
    expect(snippet.declared).toBe(true);
    expect(snippet.tokens).toEqual({ ClaudeBot: true, 'Claude-SearchBot': true, 'Claude-User': true, 'Claude-Agent': true });
    expect(snippet.sharedTrainingBlocked).toBe(true);

    const op = analyzeRobots(operatorRobotsTxt());
    expect(op.declared).toBe(true);
    expect(op.wildcardBlocksAll).toBe(false);
    expect(op.contentSignal?.['ai-train']).toBe('no');
  });
});
