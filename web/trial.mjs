// Trial render in Vercel Sandbox: measures real time and active CPU for one video.
//   node --env-file=.env.local trial.mjs <video> <gpx> <theme[,theme]> <outputDir> [tzHours] [limitSeconds]
// With two themes it also makes demo.mp4: the same ride, the style switching every 10 seconds.
// Auth: `vercel link` and `vercel env pull` write VERCEL_OIDC_TOKEN to .env.local.
import { Sandbox } from '@vercel/sandbox';
import fs from 'node:fs';
import path from 'node:path';

const [video, gpx, themeList, outputDir, tz = '0', limit = '0'] = process.argv.slice(2);
if (!outputDir) throw new Error('usage: trial.mjs <video> <gpx> <theme[,theme]> <outputDir> [tzHours] [limitSeconds]');
const themes = themeList.split(',');
if (themes.some((t) => !['nfsu2', 'gta-sa'].includes(t))) throw new Error('themes: nfsu2, gta-sa');
const root = '/vercel/video-overlay-cli'; // where the git source is cloned
const started = Date.now();
const log = (message) => console.log(`[${Math.round((Date.now() - started) / 1000)}s] ${message}`);

const sandbox = await Sandbox.create({
  source: { type: 'git', url: 'https://github.com/infabls/video-overlay-cli.git', revision: 'gta-sa', depth: 1 },
  image: 'vercel/sandbox/node:24',
  resources: { vcpus: 4 },
  timeout: 40 * 60 * 1000,
  persistent: false,
});
log('sandbox created');

async function sh(script, { sudo = false } = {}) {
  const result = await sandbox.runCommand({
    cmd: 'bash', args: ['-lc', script], cwd: root, sudo,
    env: { CHROME_PATH: `${root}/chrome.sh` }, stdout: process.stdout, stderr: process.stderr,
  });
  if (result.exitCode !== 0) throw new Error(`exit ${result.exitCode}: ${script}`);
}

try {
  await sh('apt-get update -qq && apt-get install -y -qq ffmpeg fonts-liberation curl >/dev/null'
    + ' && curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb'
    + ' && apt-get install -y -qq /tmp/chrome.deb >/dev/null && npm install -g pnpm@10 >/dev/null', { sudo: true });
  log('packages installed');
  await sandbox.writeFiles([
    // Chrome's own sandbox is unavailable here; it only opens the theme pages of this repository.
    { path: `${root}/chrome.sh`, mode: 0o755, content: '#!/bin/sh\nexec google-chrome --no-sandbox --disable-dev-shm-usage "$@"\n' },
    { path: `${root}/web/render.mjs`, content: fs.readFileSync(path.join(import.meta.dirname, 'render.mjs')) },
    { path: `${root}/input.mp4`, content: fs.readFileSync(video) },
    { path: `${root}/track.gpx`, content: fs.readFileSync(gpx) },
  ]);
  log('files uploaded');
  const results = [];
  for (const theme of themes) {
    await sh(`node web/render.mjs ${theme} input.mp4 track.gpx ${theme}.mp4 ${Number(tz)} ${Number(limit)}`);
    log(`rendered ${theme}`);
    results.push(`${theme}.mp4`);
  }
  if (results.length === 2) {
    await sh(`ffmpeg -v error -y -i ${results[0]} -i ${results[1]} -filter_complex`
      + ` "[0:v][1:v]overlay=enable='gte(mod(t,20),10)',format=yuv420p[v]" -map "[v]" -map "0:a?"`
      + ' -c:v libx264 -crf 20 -preset veryfast -c:a copy demo.mp4');
    results.push('demo.mp4');
    log('demo reel ready');
  }
  for (const file of results) {
    const local = path.resolve(outputDir, file);
    await sandbox.downloadFile({ path: `${root}/${file}` }, { path: local }, { mkdirRecursive: true });
    log(`saved ${local}`);
  }
} finally {
  const stopped = await sandbox.stop();
  log(`stopped, active CPU ${Math.round((stopped.activeCpuDurationMs ?? 0) / 1000)}s, network ${JSON.stringify(stopped.networkTransfer ?? {})}`);
}
