// Lists the files in Blob storage with their age: node --env-file=.env.local blobs.mjs
import { list } from '@vercel/blob';

const { blobs } = await list({ limit: 1000 });
console.log(`${blobs.length} files`);
for (const blob of blobs) {
  const age = Math.round((Date.now() - new Date(blob.uploadedAt).getTime()) / 1000);
  console.log(`${age}s ${(blob.size / 1048576).toFixed(1)}MB ${blob.pathname}`);
}
