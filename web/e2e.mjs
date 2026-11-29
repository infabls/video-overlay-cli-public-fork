// Live end-to-end check of the deployed service: does what the page does (upload, render, poll).
//   node --env-file=.env.access e2e.mjs <serviceUrl> <video> <gpx|-> <theme> <outputFile>
import { upload } from '@vercel/blob/client';
import fs from 'node:fs';

const [service, video, gpx, theme, output] = process.argv.slice(2);
if (!output) throw new Error('usage: e2e.mjs <serviceUrl> <video> <gpx|-> <theme> <outputFile>');
const code = process.env.ACCESS_CODE;
const id = crypto.randomUUID();
const started = Date.now();
const log = (message) => console.log(`[${Math.round((Date.now() - started) / 1000)}s] ${message}`);

async function call(path, body) {
  const response = await fetch(service + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} ${response.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}
const send = async (file, name) => (await upload(`uploads/${id}/${name}`, new Blob([fs.readFileSync(file)]), {
  access: 'public', handleUploadUrl: `${service}/api/upload`, clientPayload: code, multipart: true,
})).url;

const wrong = await fetch(`${service}/api/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'wrong', id }) });
if (wrong.status !== 401) throw new Error(`wrong code must be rejected, got ${wrong.status}`);
log('wrong access code rejected');

const videoUrl = await send(video, 'video.mp4');
const gpxUrl = gpx === '-' ? undefined : await send(gpx, 'track.gpx');
log('uploaded');
await call('/api/render', { code, id, theme, videoUrl, gpxUrl, tz: 0 });
log('render started');
for (;;) {
  await new Promise((resolve) => setTimeout(resolve, 5000));
  const job = await call('/api/status', { code, id });
  if (job.state === 'running') continue;
  if (job.state === 'failed') throw new Error(`${job.error}\n${job.log}`);
  const response = await fetch(job.url);
  fs.writeFileSync(output, Buffer.from(await response.arrayBuffer()));
  log(`done: ${output} (${fs.statSync(output).size} bytes)`);
  break;
}
