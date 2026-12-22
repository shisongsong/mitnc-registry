import type { RegistryFile } from './registry';

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!);
}

/** Atom feed of new claims, for readers, mirrors and auto-posting bots. */
export function buildAtomFeed(origin: string, reg: RegistryFile): string {
  const base = origin.replace(/\/+$/, '');
  const items = reg.changes.filter((c) => c.type === 'claimed' && c.number != null).slice(-50).reverse();
  const updated = items[0]?.at ?? reg.updated_at;
  const entries = items.map((ch) => {
    const url = `${base}/t/${ch.id}`;
    const title = `No. ${ch.number} — ${ch.id} claimed`;
    const summary =
      ch.kind === 'repo'
        ? 'Repository claimed in the MITNC Registry: licensed under MITNC-1.0 (MIT + NO CLAUDE) and verified against .mitnc.json.'
        : 'Website claimed in the MITNC Registry: declares an Anthropic crawler opt-out.';
    return [
      '  <entry>',
      `    <title>${esc(title)}</title>`,
      `    <id>${esc(url)}#${esc(ch.at)}</id>`,
      `    <link rel="alternate" type="text/html" href="${esc(url)}"/>`,
      `    <updated>${esc(ch.at)}</updated>`,
      `    <summary>${esc(summary)}</summary>`,
      '  </entry>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '  <title>MITNC Registry — newest claims</title>',
    `  <id>${esc(base)}/feed.xml</id>`,
    `  <link rel="self" type="application/atom+xml" href="${esc(base)}/feed.xml"/>`,
    `  <link rel="alternate" type="text/html" href="${esc(base)}/"/>`,
    `  <updated>${esc(updated)}</updated>`,
    `  <author><name>MITNC Registry</name><uri>${esc(base)}/about</uri></author>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}
