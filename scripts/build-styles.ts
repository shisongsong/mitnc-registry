/**
 * Inlines public/styles.css into src/views/styles-data.ts so the stylesheet is
 * bundled for both Node and Cloudflare Workers (Workers cannot read files).
 * Run after editing public/styles.css: `pnpm styles:build`.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const css = await readFile(new URL('public/styles.css', root), 'utf8');
const out = new URL('src/views/styles-data.ts', root);
const content = `// Generated from public/styles.css by scripts/build-styles.ts — do not edit by hand.\nexport const STYLES_CSS = ${JSON.stringify(css)};\n`;
await writeFile(out, content, 'utf8');
console.log(`styles-data.ts written (${css.length} chars) from ${fileURLToPath(new URL('public/styles.css', root))}`);
