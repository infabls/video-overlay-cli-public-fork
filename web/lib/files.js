// Retention of uploaded and rendered files: one hour. A delayed queue message removes the files of a
// job (api/cleanup.js), so it happens even if nobody opens the page again.
import { del, list } from '@vercel/blob';
import { send } from '@vercel/queue';

export const ttlSeconds = Number(process.env.FILE_TTL_SECONDS) || 3600;

// what: 'uploads' (sources only, for uploads that never started a render) or 'all'
export function scheduleCleanup(id, what) {
  return send('cleanup', { id, what }, {
    delaySeconds: ttlSeconds, retentionSeconds: ttlSeconds + 86400, idempotencyKey: `${what}-${id}`,
  });
}

export async function removeFiles(prefixes) {
  const found = await Promise.all(prefixes.map((prefix) => list({ prefix })));
  const urls = found.flatMap((page) => page.blobs.map((blob) => blob.url));
  if (urls.length) await del(urls);
  return urls.length;
}

// Second line of defence, on every new render: anything older than the retention time.
export async function removeExpired() {
  const { blobs } = await list({ limit: 1000 });
  const old = blobs.filter((blob) => Date.now() - new Date(blob.uploadedAt).getTime() > ttlSeconds * 1000);
  if (old.length) await del(old.map((blob) => blob.url));
}
