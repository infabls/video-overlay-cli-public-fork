// Job state: done (with the result link), running or failed. Stops the machine when it is finished.
import { Sandbox } from '../lib/sandbox.bundle.mjs';
import { del, list } from '@vercel/blob';
import { allowed, isJobId, json } from '../lib/common.js';

export async function POST(request) {
  const { code, id } = await request.json();
  if (!allowed(code)) return json({ error: 'Неверный код доступа' }, 401);
  if (!isJobId(id)) return json({ error: 'bad request' }, 400);

  const sandbox = await Sandbox.get({ name: `job-${id}`, resume: false }).catch(() => null);
  const read = async (path) => (sandbox?.status === 'running' ? (await sandbox.readFileToBuffer({ path }))?.toString() : undefined);
  const exit = (await read('/tmp/job.exit'))?.trim();
  const result = (await list({ prefix: `results/${id}.mp4` })).blobs[0];

  if (result && (exit === '0' || sandbox?.status !== 'running')) {
    if (sandbox?.status === 'running') await sandbox.stop();
    const uploads = (await list({ prefix: `uploads/${id}/` })).blobs;
    if (uploads.length) await del(uploads.map((blob) => blob.url));
    return json({ state: 'done', url: result.downloadUrl });
  }
  if (sandbox?.status === 'running' && (exit === undefined || exit === '')) return json({ state: 'running' });
  if (sandbox?.status === 'pending') return json({ state: 'running' });
  const log = (await read('/tmp/job.log')) ?? '';
  if (sandbox?.status === 'running') await sandbox.stop();
  const reason = log.match(/NO_GPS: ([^\n]+)/)?.[1] ?? 'Рендер не удался';
  return json({ state: 'failed', error: reason, log: log.slice(-1500) });
}
