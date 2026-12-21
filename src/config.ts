import { join, resolve } from 'node:path';

export interface AppConfig {
  origin: string;
  port: number;
  dataDir: string;
  siteRepoUrl: string;
  githubToken?: string;
  signingKey?: string;
  signingPublicKeyPem?: string;
  freshnessMs: number;
  livePerMinute: number;
  now: () => Date;
}

function normalizePem(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.includes('BEGIN') ? value.replace(/\\n/g, '\n') : Buffer.from(value.trim(), 'base64').toString('utf8');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.PORT ?? 8787);
  const origin = (env.SITE_ORIGIN ?? `http://localhost:${port}`).replace(/\/+$/, '');
  return {
    origin,
    port,
    dataDir: resolve(env.DATA_DIR ?? join(process.cwd(), 'data')),
    siteRepoUrl: (env.SITE_REPO_URL ?? 'https://github.com/mitnc-registry/mitnc-registry').replace(/\/+$/, ''),
    githubToken: env.GITHUB_TOKEN || undefined,
    signingKey: env.MITNC_SIGNING_KEY || undefined,
    signingPublicKeyPem: normalizePem(env.MITNC_PUBLIC_KEY),
    freshnessMs: Number(env.FRESHNESS_MS ?? 10 * 60 * 1000),
    livePerMinute: Number(env.LIVE_PER_MINUTE ?? 30),
    now: () => new Date(),
  };
}
