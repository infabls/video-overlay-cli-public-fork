// One render job inside the sandbox (started by api/render.js): download the inputs, take the GPS
// track from the video if no GPX was given, render, upload the result to Blob storage.
// Input: JOB env = { videoUrl, gpxUrl, theme, tz, resultPath, uploadToken }
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { put } from '@vercel/blob/client';

const job = JSON.parse(process.env.JOB);
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

async function download(url, file) {
  run('curl', ['-fsSL', '--retry', '3', '-o', file, url]);
}

// GoPro, Insta360, DJI and others keep GPS inside the video only if it was recorded with GPS.
function trackFromVideo(video, gpx) {
  const text = execFileSync('exiftool', ['-ee', '-n', '-m', '-api', 'LargeFileSupport=1',
    '-p', '$GPSLatitude,$GPSLongitude,$GPSDateTime', video], { maxBuffer: 256 * 1024 * 1024 }).toString();
  const points = [];
  let previous = 0;
  for (const line of text.split('\n')) {
    const [lat, lon, stamp] = line.trim().split(',');
    const iso = stamp?.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T').replace(/Z?$/, 'Z');
    const time = Date.parse(iso);
    if (!Number(lat) || !Number(lon) || !time || time - previous < 1000) continue;
    previous = time;
    points.push(`<trkpt lat="${Number(lat)}" lon="${Number(lon)}"><time>${new Date(time).toISOString()}</time></trkpt>`);
  }
  if (points.length < 2) throw new Error('NO_GPS: в видео нет GPS, приложите файл GPX');
  fs.writeFileSync(gpx, `<?xml version="1.0"?><gpx version="1.1" creator="overlay-service"><trk><trkseg>${points.join('')}</trkseg></trk></gpx>`);
  console.log(`GPS from video: ${points.length} points`);
}

await download(job.videoUrl, 'input.mp4');
if (job.gpxUrl) await download(job.gpxUrl, 'track.gpx');
else trackFromVideo('input.mp4', 'track.gpx');
run('node', ['web/render.mjs', job.theme, 'input.mp4', 'track.gpx', 'output.mp4', String(job.tz)]);
await put(job.resultPath, fs.createReadStream('output.mp4'), {
  access: 'public', token: job.uploadToken, contentType: 'video/mp4', multipart: true,
});
console.log('DONE');
