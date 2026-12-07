// Linux port of scripts/build-overlay.ps1 for the vector themes (no Go radar), libx264 on the CPU.
// Runs inside the render machine from the repository root:
//   node web/render.mjs <nfsu2|gta-sa|gta-vc> <video> <gpx> <output> [tzHours] [limitSeconds]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const [theme, video, gpx, output, tz = '0', limit = '0'] = process.argv.slice(2);
if (!['nfsu2', 'gta-sa', 'gta-vc'].includes(theme) || !output) {
  throw new Error('usage: render.mjs <nfsu2|gta-sa|gta-vc> <video> <gpx> <output> [tzHours] [limitSeconds]');
}
const fps = 10;
const work = `/tmp/overlay-${theme}`;
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...options });
const seconds = (since) => Math.round((Date.now() - since) / 1000);

fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
if (!fs.existsSync('themes/node_modules')) run('pnpm', ['install', '--ignore-workspace', '--frozen-lockfile'], { cwd: 'themes' });
if (theme === 'gta-sa' && !fs.existsSync('hud-react/build/index.html')) {
  run('pnpm', ['install', '--ignore-workspace', '--frozen-lockfile'], { cwd: 'hud-react' });
  run('pnpm', ['build'], { cwd: 'hud-react', env: { ...process.env, CI: 'false' } });
}

let duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]));
if (Number(limit) > 0) duration = Math.min(duration, Number(limit));

// layers over the video, bottom to top
const layers = theme === 'gta-sa'
  ? [['themes/gta-sa-radar', `${work}/radar`], ['hud-react/build', `${work}/frames`]]
  : theme === 'gta-vc'
    ? [['themes/gta-vc-radar', `${work}/radar`], ['themes/gta-vc', `${work}/frames`]]
    : [[`themes/${theme}`, `${work}/frames`]];

const started = Date.now();
for (const [dir, frames] of layers) {
  run('node', ['themes/capture.cjs', '--theme', dir, '--gpx', gpx, '--out', frames, '--duration', String(duration),
    '--fps', String(fps), '--width', '1920', '--height', '1080', '--tz', tz, '--stars', theme === 'gta-vc' ? '3' : '6', '--units', 'kph', '--map', 'vector']);
}
const framesSeconds = seconds(started);

const inputs = [];
const chain = [];
let last = '0:v';
layers.forEach(([, frames], i) => {
  const clip = JSON.parse(fs.readFileSync(`${frames}/clip.json`, 'utf8'));
  inputs.push('-framerate', String(fps), '-i', `${frames}/hud_%04d.png`);
  const tail = i === layers.length - 1 ? ':format=auto,format=yuv420p[v]' : `[l${i}]`;
  chain.push(`[${last}][${i + 1}:v]overlay=${clip.x}:${clip.y}${tail}`);
  last = `l${i}`;
});

const encodeStarted = Date.now();
run('ffmpeg', ['-v', 'error', '-y', '-i', video, ...inputs, '-filter_complex', chain.join(';'), '-map', '[v]', '-map', '0:a?',
  '-t', String(duration), '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-c:a', 'copy', output]);
fs.rmSync(work, { recursive: true, force: true });
console.log(`TIMING theme=${theme} video_s=${duration} frames_s=${framesSeconds} encode_s=${seconds(encodeStarted)} total_s=${seconds(started)}`);
