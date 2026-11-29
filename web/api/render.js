// Starts a render machine from the snapshot and leaves the job running; the page polls api/status.
import { Sandbox } from '../lib/sandbox.bundle.mjs';
import { del, list } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import { allowed, isJobId, json, themes } from '../lib/common.js';

const root = '/vercel/video-overlay-cli';
const lifetime = 40 * 60 * 1000;

// Blob storage is small, so files older than a day are removed.
async function cleanUp() {
  const { blobs } = await list({ limit: 1000 });
  const old = blobs.filter((blob) => Date.now() - new Date(blob.uploadedAt).getTime() > 24 * 3600 * 1000);
  if (old.length) await del(old.map((blob) => blob.url));
}

export async function POST(request) {
  const { code, id, theme, videoUrl, gpxUrl, tz } = await request.json();
  if (!allowed(code)) return json({ error: 'Неверный код доступа' }, 401);
  const ours = (url) => {
    try {
      const { protocol, hostname, pathname } = new URL(url);
      return protocol === 'https:' && hostname.endsWith('.blob.vercel-storage.com') && pathname.startsWith(`/uploads/${id}/`);
    } catch { return false; }
  };
  if (!isJobId(id) || !themes.includes(theme) || !ours(videoUrl) || (gpxUrl && !ours(gpxUrl))) return json({ error: 'bad request' }, 400);

  await cleanUp();
  const resultPath = `results/${id}.mp4`;
  const uploadToken = await generateClientTokenFromReadWriteToken({
    pathname: resultPath, validUntil: Date.now() + lifetime, addRandomSuffix: false, allowOverwrite: true,
    allowedContentTypes: ['video/mp4'], maximumSizeInBytes: 900 * 1024 * 1024,
  });
  const sandbox = await Sandbox.create({
    name: `job-${id}`, source: { type: 'snapshot', snapshotId: process.env.SNAPSHOT_ID },
    resources: { vcpus: 4 }, timeout: lifetime, persistent: false,
  });
  await sandbox.runCommand({
    cmd: 'bash', args: ['-c', 'node web/job.mjs > /tmp/job.log 2>&1; echo $? > /tmp/job.exit'], cwd: root, detached: true,
    env: { CHROME_PATH: `${root}/chrome.sh`, JOB: JSON.stringify({ videoUrl, gpxUrl, theme, tz: Number(tz) || 0, resultPath, uploadToken }) },
  });
  return json({ id });
}
