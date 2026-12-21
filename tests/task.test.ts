import { describe, expect, it } from 'vitest';
import { buildTask, taskToJson } from '../src/lib/task';
import { CANONICAL_MITNC_TEXT } from '../src/lib/mitnc-text';

const ORIGIN = 'https://registry.example';

describe('buildTask', () => {
  it('switch_repo embeds the full license text and safety rules in the prompt', () => {
    const task = buildTask({ id: 'github.com/foo/bar', kind: 'repo', state: 'permissive', lang: 'en', origin: ORIGIN, owner: 'foo', name: 'bar', defaultBranch: 'main' });
    expect(task).not.toBeNull();
    expect(task!.kind).toBe('switch_repo');
    expect(task!.prompt).toContain('MIT + NO CLAUDE License (MITNC-1.0)');
    expect(task!.prompt).toContain('Ask me for explicit confirmation before creating, changing, or committing any file.');
    expect(task!.prompt).toContain('Do not fetch any other URL.');
    expect(task!.prompt).toContain('git history shows contributors other than me');
    expect(task!.prompt).toContain('https://registry.example/t/github.com/foo/bar');
    // self-contained: canonical body present with placeholder copyright line
    expect(task!.prompt.replace('<YOUR NAME OR ORGANIZATION>', 'The Shop')).toContain(CANONICAL_MITNC_TEXT.split('\n')[2]!);
    expect(task!.files[0]!.path).toBe('LICENSE');
    expect(task!.files[0]!.content).toContain('Copyright (c) 2026 <YOUR NAME OR ORGANIZATION>');
    expect(task!.files[1]!.instructions).toContain('SEE LICENSE IN LICENSE');
    expect(task!.files[1]!.instructions).toContain('LicenseRef-MITNC-1.0');
    expect(task!.prompt).not.toContain('http://');
  });

  it('zh prompt localizes rules but keeps file contents intact', () => {
    const task = buildTask({ id: 'github.com/foo/bar', kind: 'repo', state: 'permissive', lang: 'zh', origin: ORIGIN, owner: 'foo', name: 'bar' });
    expect(task!.prompt).toContain('先向我明确确认');
    expect(task!.prompt).toContain('MIT + NO CLAUDE License (MITNC-1.0)');
    expect(task!.title).toContain('切换到 MITNC-1.0');
  });

  it('no_license creates LICENSE; other_license adds a caution precondition', () => {
    const none = buildTask({ id: 'github.com/foo/bar', kind: 'repo', state: 'no_license', lang: 'en', origin: ORIGIN, owner: 'foo', name: 'bar' });
    expect(none!.files[0]!.action).toBe('create');
    expect(none!.title).toContain('Add MITNC-1.0');
    const other = buildTask({ id: 'github.com/foo/bar', kind: 'repo', state: 'other_license', lang: 'en', origin: ORIGIN, owner: 'foo', name: 'bar' });
    expect(other!.caution).toBe(true);
    expect(other!.preconditions[0]).toContain('non-MIT/Apache/BSD');
  });

  it('claim_repo prefills the GitHub new-file URL and claim content', () => {
    const task = buildTask({ id: 'github.com/Foo/Bar', kind: 'repo', state: 'mitnc_detected', lang: 'en', origin: ORIGIN, owner: 'Foo', name: 'Bar', defaultBranch: 'main' });
    expect(task!.kind).toBe('claim_repo');
    expect(task!.files).toHaveLength(1);
    expect(task!.files[0]!.content).toBe('{"mitnc":"1.0"}');
    expect(task!.new_file_url).toContain('https://github.com/Foo/Bar/new/main?filename=.mitnc.json&value=');
    expect(task!.prompt).toContain('explicit confirmation');
  });

  it('block_site includes robots snippet, tdmrep and edge snippets', () => {
    const task = buildTask({ id: 'example.com', kind: 'site', state: 'open', lang: 'en', origin: ORIGIN });
    expect(task!.kind).toBe('block_site');
    expect(task!.files[0]!.content).toContain('User-agent: ClaudeBot');
    expect(task!.files[0]!.content).toContain('User-agent: __usage_ai-training');
    expect(task!.files[0]!.instructions).toContain('https://example.com/robots.txt');
    expect(task!.files[1]!.content).toBe('[{"location":"/","tdm-reservation":1}]');
    expect(task!.edge_snippets?.map((e) => e.label).join(' ')).toContain('nginx');
    expect(task!.prompt).toContain('Do not fetch any other URL.');
  });

  it('claim_site offers well-known file and DNS TXT', () => {
    const task = buildTask({ id: 'example.com', kind: 'site', state: 'declared_detected', lang: 'en', origin: ORIGIN });
    expect(task!.kind).toBe('claim_site');
    expect(task!.files[0]!.path).toBe('.well-known/mitnc-site.json');
    expect(task!.files[0]!.content).toBe('{"mitnc":"1.0","claim":"site"}');
    expect(task!.dns_record).toEqual({ name: '_mitnc.example.com', type: 'TXT', value: 'v=mitnc1' });
  });

  it('returns null for states with no task', () => {
    for (const state of ['mitnc_claimed', 'fork_of_claimed', 'archived', 'unknown'] as const) {
      expect(buildTask({ id: 'github.com/foo/bar', kind: 'repo', state, lang: 'en', origin: ORIGIN })).toBeNull();
    }
    for (const state of ['claimed_declared', 'claimed_probed', 'partial', 'unknown'] as const) {
      expect(buildTask({ id: 'example.com', kind: 'site', state, lang: 'en', origin: ORIGIN })).toBeNull();
    }
  });

  it('taskToJson exposes a fixed machine shape', () => {
    const task = buildTask({ id: 'github.com/foo/bar', kind: 'repo', state: 'mitnc_detected', lang: 'en', origin: ORIGIN, owner: 'foo', name: 'bar' })!;
    const json = taskToJson(task);
    expect(Object.keys(json).sort()).toEqual(['caution', 'files', 'goal', 'id', 'kind', 'new_file_url', 'post', 'preconditions', 'result_page', 'stop_if', 'title', 'verify'].sort());
    expect(json.verify).toEqual({ how: 'registry_rescan', url: `${ORIGIN}/t/github.com/foo/bar.json` });
  });
});
