"""Give a drawn GPX track (gpx.studio and similar, no <time>) believable timestamps.

The track is resampled every --step metres, then each point gets a speed: slower in bends, faster on
straights, plus a slow random drift, all scaled so the average speed is --avg km/h. The overlay
themes compute speed from consecutive timed points, so this is what the HUD will show.

  python -I scripts/gpx-add-time.py tracks/in.gpx tracks/out.gpx --avg 81 --start 2026-12-06T07:00:00Z

With --duration (seconds, e.g. the video length) the track takes exactly that long: --avg becomes the
cruising average in the middle, and the spare time goes into pulling away at the start and slowing down
at the end (from/to --ramp-kph). A track too long for that duration at --avg is simply driven faster.

Standard library only. Output: GPX 1.1 with one <trkseg> of <trkpt lat lon><ele/><time/></trkpt>.
"""
import argparse
import math
import random
import re
from datetime import datetime, timedelta, timezone

p = argparse.ArgumentParser()
p.add_argument("src")
p.add_argument("dst")
p.add_argument("--avg", type=float, default=81, help="average speed, km/h")
p.add_argument("--spread", type=float, default=0.14, help="how much speed varies (share of avg)")
p.add_argument("--step", type=float, default=10, help="resample distance, metres")
p.add_argument("--start", default="2026-12-06T07:00:00Z", help="time of the first point, ISO 8601")
p.add_argument("--seed", type=int, default=1)
p.add_argument("--duration", type=float, help="total time, s (fit the track to a video)")
p.add_argument("--ramp-kph", type=float, default=30, help="speed at the very start and end with --duration")
a = p.parse_args()

xml = open(a.src, encoding="utf-8").read()
pts = []
for attrs, body in re.findall(r"<trkpt\b([^>]*)>(.*?)</trkpt>", xml, re.S):
    lat = float(re.search(r'\blat="([^"]+)"', attrs).group(1))
    lon = float(re.search(r'\blon="([^"]+)"', attrs).group(1))
    ele = re.search(r"<ele>([^<]+)</ele>", body)
    pts.append((lat, lon, float(ele.group(1)) if ele else None))
if len(pts) < 2:
    raise SystemExit("need at least two <trkpt>")


def dist(p1, p2):
    la1, lo1, la2, lo2 = map(math.radians, (p1[0], p1[1], p2[0], p2[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def bearing(p1, p2):
    la1, lo1, la2, lo2 = map(math.radians, (p1[0], p1[1], p2[0], p2[1]))
    y = math.sin(lo2 - lo1) * math.cos(la2)
    x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(lo2 - lo1)
    return math.degrees(math.atan2(y, x))


# resample every `step` metres along the line
dense = [pts[0]]
carry = 0.0
for p1, p2 in zip(pts, pts[1:]):
    d = dist(p1, p2)
    pos = a.step - carry
    while pos < d:
        f = pos / d
        ele = None if p1[2] is None or p2[2] is None else p1[2] + (p2[2] - p1[2]) * f
        dense.append((p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f, ele))
        pos += a.step
    carry = d - (pos - a.step)
dense.append(pts[-1])

# turn sharpness at each point: heading change over ~60 m around it
n = len(dense)
k = max(1, round(30 / a.step))
turn = []
for i in range(n):
    i0, i1 = max(0, i - k), min(n - 1, i + k)
    if i0 == i or i1 == i:
        turn.append(0.0)
        continue
    t = abs((bearing(dense[i], dense[i1]) - bearing(dense[i0], dense[i]) + 180) % 360 - 180)
    turn.append(min(t, 90) / 90)

# speed profile: straights fast, bends slow, slow random drift, smoothed so it accelerates gradually
rnd = random.Random(a.seed)
drift, raw = 0.0, []
for i in range(n):
    drift += rnd.uniform(-1, 1) * 0.08 - drift * 0.04
    raw.append(1 + a.spread * (0.6 - 2.2 * turn[i]) + a.spread * drift * 2.5)
w = max(1, round(80 / a.step))
smooth = [sum(raw[max(0, i - w):i + w + 1]) / len(raw[max(0, i - w):i + w + 1]) for i in range(n)]
smooth = [max(0.45, v) for v in smooth]

seg = [dist(dense[i], dense[i + 1]) for i in range(n - 1)]
total_m = sum(seg)
along = [0.0]
for d in seg:
    along.append(along[-1] + d)


def timing(ramp_m):
    """Seconds per segment: profile scaled to --avg, times a smooth pull-away/slow-down over ramp_m."""
    low = min(1.0, a.ramp_kph / a.avg)

    def ramp(x):
        if ramp_m <= 0:
            return 1.0
        u = min(1.0, x / ramp_m)
        return low + (1 - low) * u * u * (3 - 2 * u)

    secs = [d / (a.avg / 3.6 * (smooth[i] + smooth[i + 1]) / 2) for i, d in enumerate(seg)]
    secs = [x * (total_m / (a.avg / 3.6)) / sum(secs) for x in secs]  # profile alone averages --avg
    return [x / ramp(min(along[i] + seg[i] / 2, total_m - along[i] - seg[i] / 2)) for i, x in enumerate(secs)]


secs = timing(0)
if a.duration:
    if sum(secs) >= a.duration:  # no time to spare: drive the whole track faster
        secs = [x * a.duration / sum(secs) for x in secs]
    else:  # find the ramp length that uses up the spare time
        lo, hi = 0.0, total_m / 2
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if sum(timing(mid)) < a.duration else (lo, mid)
        secs = timing(hi)
        secs = [x * a.duration / sum(secs) for x in secs]
        print(f"ramps: {hi:.0f} m at each end")

start = datetime.fromisoformat(a.start.replace("Z", "+00:00")).astimezone(timezone.utc)
out = ['<?xml version="1.0" encoding="UTF-8"?>',
       '<gpx version="1.1" creator="video-overlay-cli gpx-add-time" xmlns="http://www.topografix.com/GPX/1/1">',
       "  <trk><name>timed</name><trkseg>"]
t = 0.0
for i, (lat, lon, ele) in enumerate(dense):
    if i:
        t += secs[i - 1]
    stamp = (start + timedelta(seconds=t)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    e = f"<ele>{ele:.1f}</ele>" if ele is not None else ""
    out.append(f'    <trkpt lat="{lat:.7f}" lon="{lon:.7f}">{e}<time>{stamp}</time></trkpt>')
out += ["  </trkseg></trk>", "</gpx>", ""]
open(a.dst, "w", encoding="utf-8").write("\n".join(out))

speeds = [seg[i] / secs[i] * 3.6 for i in range(n - 1)]
print(f"{a.dst}: {n} points, {total_m / 1000:.2f} km, {t:.0f} s, "
      f"avg {total_m / t * 3.6:.1f} km/h, min {min(speeds):.0f}, max {max(speeds):.0f}")
mid = [v for i, v in enumerate(speeds) if t * 0.3 < sum(secs[:i]) < t * 0.7]
if mid:
    print(f"middle 40% of the time: avg {sum(mid) / len(mid):.1f} km/h")
