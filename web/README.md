# Overlay service (Vercel)

Upload a video, pick a style, get the video with a game HUD. The page uploads straight to Vercel Blob, `api/render` starts a Vercel Sandbox from a prepared snapshot, `api/status` returns the result link. Files are kept for one hour: a delayed Vercel Queues message (`api/cleanup.js`, `lib/files.js`) removes them; `FILE_TTL_SECONDS` changes the time.

| File | Role |
| --- | --- |
| `public/index.html` | the page |
| `api/` | upload token, start a render, job status |
| `job.mjs`, `render.mjs` | run inside the sandbox |
| `setup.mjs` | builds the snapshot; run again after changing themes, `job.mjs` or `render.mjs` |
| `trial.mjs` | one-off render from this computer, prints time and active CPU |
| `e2e.mjs` | live check of the deployed service |
| `blobs.mjs` | lists stored files with their age |

Themes come from branch `main` on GitHub, so push theme changes before `setup.mjs`.

Environment: `BLOB_READ_WRITE_TOKEN` (added by the Blob store), `ACCESS_CODE`, `SNAPSHOT_ID`. A local copy of the last two is in `.env.access` (git-ignored).

```bash
pnpm install
vercel link && vercel env pull .env.local
node --env-file=.env.local setup.mjs                 # prints SNAPSHOT_ID
vercel env add SNAPSHOT_ID production                # then redeploy
vercel deploy --prod
node --env-file=.env.access e2e.mjs https://<deployment> video.mp4 track.gpx nfsu2 out.mp4
```

Without a GPX file the GPS track is read from the video with exiftool; the video must have been recorded with GPS.
