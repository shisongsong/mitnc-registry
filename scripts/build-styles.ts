/**
 * Inlines public/styles.css into src/views/styles-data.ts so the stylesheet is
 * bundled for both Node and Cloudflare Workers (Workers cannot read files).
 * Local font references (`url("/fonts/<name>.woff2")`) are inlined as data URIs
 * so the pages stay self-contained: no third-party font requests.
 * Run after editing public/styles.css: `pnpm styles:build`.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const css = await readFile(new URL('public/styles.css', root), 'utf8');

const fontPattern = /url\("\/fonts\/([A-Za-z0-9._-]+\.woff2)"\)/g;
let inlined = 0;
let inlinedBytes = 0;
const parts = [];
let last = 0;
for (const match of css.matchAll(fontPattern)) {
  const name = match[1];
  const data = await readFile(new URL(`public/fonts/${name}`, root));
  inlined += 1;
  inlinedBytes += data.length;
  parts.push(css.slice(last, match.index));
  parts.push(`url("data:font/woff2;base64,${data.toString('base64')}")`);
  last = match.index + match[0].length;
}
parts.push(css.slice(last));
const outCss = parts.join('');

const out = new URL('src/views/styles-data.ts', root);
const content = `// Generated from public/styles.css by scripts/build-styles.ts — do not edit by hand.\nexport const STYLES_CSS = ${JSON.stringify(outCss)};\n`;
await writeFile(out, content, 'utf8');
console.log(
  `styles-data.ts written (${outCss.length} chars, ${inlined} font file(s) inlined, ${inlinedBytes} bytes raw) from ${fileURLToPath(new URL('public/styles.css', root))}`,
);
