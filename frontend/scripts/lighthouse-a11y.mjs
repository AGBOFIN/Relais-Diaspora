// Audit Lighthouse accessibilité (cible CDC : ≥ 90) sur les pages publiques.
// Usage : npm run test:lighthouse
// Démarre `npm run dev` automatiquement si le serveur ne répond pas.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const BASE = process.env.PW_BASE_URL ?? 'http://localhost:5173';
const PATHS = ['/', '/connexion'];
const THRESHOLD = 0.9;

const require = createRequire(import.meta.url);

function playwrightChromiumPath() {
  try {
    const { chromium } = require('playwright-core');
    const p = chromium.executablePath();
    return existsSync(p) ? p : null;
  } catch {
    return null;
  }
}

async function ensureServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(BASE, { signal: AbortSignal.timeout(2000) });
      if (res.ok || res.status < 500) return null;
    } catch {
      /* pas encore prêt */
    }
    await delay(1000);
  }
  // Serveur absent : on le démarre nous-mêmes.
  const child = spawn('npm', ['run', 'dev'], {
    cwd: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    stdio: 'ignore',
    shell: true,
  });
  for (let i = 0; i < 90; i++) {
    try {
      const res = await fetch(BASE, { signal: AbortSignal.timeout(2000) });
      if (res.ok || res.status < 500) return child;
    } catch {
      /* pas encore prêt */
    }
    await delay(1000);
  }
  throw new Error(`Serveur de dev injoignable sur ${BASE}`);
}

const server = await ensureServer();
const chromePath = playwrightChromiumPath();
const chrome = await launch({
  chromePath: chromePath ?? undefined,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

let failed = false;
try {
  for (const path of PATHS) {
    const url = `${BASE}${path}`;
    const { lhr } = await lighthouse(
      url,
      {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['accessibility'],
        formFactor: 'mobile',
        screenEmulation: {
          mobile: true,
          width: 390,
          height: 844,
          deviceScaleFactor: 2,
          disabled: false,
        },
      },
      undefined,
    );
    const score = lhr.categories.accessibility.score ?? 0;
    const audits = lhr.categories.accessibility.auditRefs
      .filter((r) => r.weight > 0)
      .map((r) => ({
        id: r.id,
        score: lhr.audits[r.id]?.score ?? 0,
        title: lhr.audits[r.id]?.title,
      }))
      .filter((a) => a.score !== null && a.score < 1);
    const pct = Math.round(score * 100);
    console.log(`${pct >= THRESHOLD * 100 ? 'PASS' : 'FAIL'} ${url} — accessibilité ${pct}/100`);
    for (const a of audits) console.log(`   ⚠ ${a.title} (${a.id})`);
    if (score < THRESHOLD) failed = true;
  }
} finally {
  await chrome.kill();
  if (server) server.kill();
}

if (failed) {
  console.error(`\nLighthouse accessibilité < ${THRESHOLD * 100} — corriger les audits ci-dessus.`);
  process.exit(1);
}
console.log('\nLighthouse accessibilité ≥ 90 sur toutes les pages auditées.');
