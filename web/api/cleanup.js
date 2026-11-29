// Queue consumer (see vercel.json): runs an hour after an upload or a render start. It has no public URL.
import { handleCallback } from '@vercel/queue';
import { isJobId } from '../lib/common.js';
import { removeFiles } from '../lib/files.js';

export const POST = handleCallback(async ({ id, what }) => {
  if (!isJobId(id)) return;
  const prefixes = what === 'all' ? [`uploads/${id}/`, `results/${id}.mp4`] : [`uploads/${id}/`];
  console.log(`cleanup ${what} ${id}: removed ${await removeFiles(prefixes)} files`);
});
