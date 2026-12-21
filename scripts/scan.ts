import { resolveTxt } from 'node:dns/promises';
import { GitHub } from '../src/lib/github';
import { parseInput } from '../src/lib/ids';
import { recordRepoScan, recordSiteScan, type RepoEntry, type SiteEntry } from '../src/lib/registry';
import { scanRepo, scanSite } from '../src/lib/scanner';
import { defaultSafeFetch } from '../src/lib/safe-fetch';
import { RegistryStore } from '../src/lib/store';

interface Args {
  ids: string[];
  seed?: string;
  all: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { ids: [], all: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--id' || a === '--url') {
      const v = argv[++i];
      if (v) args.ids.push(v);
    } else if (a.startsWith('--id=')) {
      args.ids.push(a.slice('--id='.length));
    } else if (a === '--seed') {
      args.seed = argv[++i];
    } else if (a === '--all') {
      args.all = true;
    } else if (!a.startsWith('-')) {
      args.ids.push(a);
    }
  }
  return args;
}

async function readSeed(path: string): Promise<string[]> {
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(path, 'utf8');
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter(Boolean);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const dataDir = process.env.DATA_DIR ?? `${process.cwd()}/data`;
  const origin = (process.env.SITE_ORIGIN ?? 'https://mitnc.org').replace(/\/+$/, '');
  const store = new RegistryStore({ dataDir, signingKey: process.env.MITNC_SIGNING_KEY || undefined });
  const now = () => new Date();
  const deps = {
    github: new GitHub({ token: process.env.GITHUB_TOKEN || undefined }),
    fetch: defaultSafeFetch,
    resolveTxt: (hostname: string) => resolveTxt(hostname),
    now,
    userAgent: `MITNCRegistryBot/1.0 (+${origin}/bot)`,
  };

  const reg = await store.load();
  const targets: Array<{ kind: 'repo' | 'site'; id: string }> = [];
  const seen = new Set<string>();
  const addTarget = (kind: 'repo' | 'site', id: string) => {
    const key = `${kind}:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    targets.push({ kind, id });
  };

  if (args.all || (args.ids.length === 0 && !args.seed)) {
    if (args.ids.length === 0 && !args.seed) {
      for (const e of reg.entries) addTarget(e.kind, e.id);
    }
  }
  if (args.all) {
    for (const e of reg.entries) addTarget(e.kind, e.id);
  }
  for (const raw of args.ids) {
    const parsed = parseInput(raw);
    if (parsed.kind === 'invalid') {
      console.error(`skip ${JSON.stringify(raw)}: ${parsed.reason}`);
      continue;
    }
    addTarget(parsed.kind, parsed.id);
  }
  if (args.seed) {
    for (const raw of await readSeed(args.seed)) {
      const parsed = parseInput(raw);
      if (parsed.kind === 'invalid') {
        console.error(`skip ${JSON.stringify(raw)}: ${parsed.reason}`);
        continue;
      }
      addTarget(parsed.kind, parsed.id);
    }
  }

  console.log(`Scanning ${targets.length} target(s) against ${dataDir}`);
  let claimed = 0;
  let other = 0;
  let failed = 0;

  for (const target of targets) {
    const at = now().toISOString();
    if (target.kind === 'repo') {
      const scan = await scanRepo(target.id, deps);
      const outcome = await store.update((draft) => recordRepoScan(draft, scan, at));
      if (outcome.suppressed) {
        console.log(`  suppressed  ${target.id}`);
        continue;
      }
      if (outcome.resolvedTo) {
        console.log(`  fork -> ${outcome.resolvedTo}  ${target.id}`);
        continue;
      }
      if (outcome.entry) {
        const e = outcome.entry as RepoEntry;
        if (e.listing === 'claimed') claimed += 1;
        else other += 1;
        console.log(`  ${e.listing.padEnd(8)}  ${target.id}  (${e.license_kind}${e.claim ? `, @${e.claim.login}` : ''}${e.number ? `, No. ${e.number}` : ''})`);
      } else {
        failed += 1;
        console.log(`  error     ${target.id}  (${outcome.error})`);
      }
    } else {
      const existing = reg.entries.find((e) => e.id === target.id && e.kind === 'site') as SiteEntry | undefined;
      const hosts = existing ? existing.hosts.map((h) => h.host) : [target.id];
      const scan = await scanSite(target.id, deps, hosts);
      const outcome = await store.update((draft) => recordSiteScan(draft, scan, at));
      if (outcome.suppressed) {
        console.log(`  suppressed  ${target.id}`);
        continue;
      }
      if (outcome.entry) {
        const e = outcome.entry as SiteEntry;
        if (e.listing === 'claimed') claimed += 1;
        else other += 1;
        const primary = e.hosts.find((h) => h.host === e.id);
        console.log(
          `  ${e.listing.padEnd(8)}  ${target.id}  (${primary?.unreadable ? 'unreadable' : primary?.probed ? 'probed 403' : primary?.declared ? 'declared' : 'open'}${e.number ? `, No. ${e.number}` : ''})`,
        );
      } else {
        failed += 1;
        console.log(`  error     ${target.id}  (${outcome.error})`);
      }
    }
  }

  const finalReg = await store.load();
  console.log(`Done. claimed=${claimed} other=${other} failed=${failed} total_entries=${finalReg.entries.length} next_number=${finalReg.next_number}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
