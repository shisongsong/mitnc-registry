import { serve } from '@hono/node-server';
import { resolveTxt } from 'node:dns/promises';
import { createApp } from './app';
import { loadConfig } from './config';
import { renderCardPng } from './lib/card';
import { createChecker } from './lib/checker';
import { GitHub } from './lib/github';
import { defaultSafeFetch } from './lib/safe-fetch';
import { RegistryStore } from './lib/store';

const config = loadConfig();
const store = new RegistryStore({ dataDir: config.dataDir, signingKey: config.signingKey });
const github = new GitHub({ token: config.githubToken });
const checker = createChecker({
  store,
  freshnessMs: config.freshnessMs,
  livePerMinute: config.livePerMinute,
  scanner: {
    github,
    fetch: defaultSafeFetch,
    resolveTxt: (hostname) => resolveTxt(hostname),
    now: config.now,
    userAgent: `MITNCRegistryBot/1.0 (+${config.origin}/bot)`,
  },
});
const app = createApp({ config, store, checker, renderPng: (svg) => renderCardPng(svg) });

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`MITNC Registry listening on http://localhost:${info.port} (origin ${config.origin}, data ${config.dataDir})`);
});
