// Builds the render machine once (ffmpeg, Chrome, exiftool, themes) and saves it as a snapshot,
// so each job starts in seconds. Run again after changing themes or the scripts here.
//   node --env-file=.env.local setup.mjs      prints SNAPSHOT_ID
import { Sandbox } from '@vercel/sandbox';
import fs from 'node:fs';
import path from 'node:path';

const root = '/vercel/video-overlay-cli';
const sandbox = await Sandbox.create({
  source: { type: 'git', url: 'https://github.com/infabls/video-overlay-cli.git', revision: 'gta-sa', depth: 1 },
  image: 'vercel/sandbox/node:24', resources: { vcpus: 4 }, timeout: 20 * 60 * 1000, persistent: false,
});

async function sh(script, { sudo = false } = {}) {
  const result = await sandbox.runCommand({ cmd: 'bash', args: ['-c', script], cwd: root, sudo, stdout: process.stdout, stderr: process.stderr });
  if (result.exitCode !== 0) throw new Error(`exit ${result.exitCode}: ${script}`);
}

try {
  await sh('apt-get update -qq && apt-get install -y -qq ffmpeg fonts-liberation curl libimage-exiftool-perl >/dev/null'
    + ' && curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb'
    + ' && apt-get install -y -qq /tmp/chrome.deb >/dev/null && rm /tmp/chrome.deb && npm install -g pnpm@10 >/dev/null', { sudo: true });
  await sandbox.writeFiles([
    // Chrome's own sandbox is unavailable here; it only opens the theme pages of this repository.
    { path: `${root}/chrome.sh`, mode: 0o755, content: '#!/bin/sh\nexec google-chrome --no-sandbox --disable-dev-shm-usage "$@"\n' },
    ...['render.mjs', 'job.mjs'].map((name) => ({ path: `${root}/web/${name}`, content: fs.readFileSync(path.join(import.meta.dirname, name)) })),
  ]);
  await sh('pnpm --dir themes install --ignore-workspace --frozen-lockfile'
    + ' && cd hud-react && pnpm install --ignore-workspace --frozen-lockfile && CI=false pnpm build && rm -rf node_modules'
    + ' && cd ../web && npm install --no-save --no-package-lock --silent @vercel/blob@2.9.0');
  const snapshot = await sandbox.snapshot({ expiration: 0 });
  console.log(`SNAPSHOT_ID=${snapshot.snapshotId ?? snapshot.id}`);
} catch (error) {
  await sandbox.stop();
  throw error;
}
