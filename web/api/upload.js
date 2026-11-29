// Gives the browser a one-time token to upload straight to Blob storage (large files skip the function).
import { handleUpload } from '@vercel/blob/client';
import { allowed, isJobId, json } from '../lib/common.js';

export async function POST(request) {
  const body = await request.json();
  try {
    return json(await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!allowed(clientPayload)) throw new Error('Неверный код доступа');
        const [folder, id, name] = pathname.split('/');
        if (folder !== 'uploads' || !isJobId(id) || !['video.mp4', 'track.gpx'].includes(name)) throw new Error('bad path');
        return { maximumSizeInBytes: 900 * 1024 * 1024, addRandomSuffix: true };
      },
    }));
  } catch (error) {
    return json({ error: error.message }, 400);
  }
}
