// Vice City top-right cluster: clock, money (distance in metres), shield (armor) = speed, heart = 99, wanted stars,
// weapon box (fist). The radar is a separate layer: themes/gta-vc-radar.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');

  // badge-like stars, 8 points, light up from the right as in the game
  const STAR_R = 20;
  const STAR_STEP = 41;
  const STAR_Y = 178;
  const STAR_RIGHT = 1702;
  const starPoints = (cx, cy, r) => Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const k = i % 2 ? r * 0.56 : r;
    return `${(cx + k * Math.cos(a)).toFixed(2)},${(cy + k * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
  const stars = Array.from({ length: 6 }, (_, i) => {
    const p = document.createElementNS(NS, 'polygon');
    p.setAttribute('points', starPoints(STAR_RIGHT - (5 - i) * STAR_STEP, STAR_Y, STAR_R));
    p.setAttribute('stroke', '#0b0b1e');
    p.setAttribute('stroke-width', '3.5');
    p.setAttribute('stroke-linejoin', 'round');
    $('stars').appendChild(p);
    return p;
  });

  // icons sit to the left of their digits, so they follow the text width
  const shield = (right, cy, s) => {
    const x = right - s * 0.5;
    return `M${x} ${cy - s * 0.55} L${x + s * 0.45} ${cy - s * 0.38} C${x + s * 0.45} ${cy + s * 0.05} ${x + s * 0.3} ${cy + s * 0.32} ${x} ${cy + s * 0.5}`
      + ` C${x - s * 0.3} ${cy + s * 0.32} ${x - s * 0.45} ${cy + s * 0.05} ${x - s * 0.45} ${cy - s * 0.38} Z`;
  };
  const heart = (right, cy, s) => {
    const x = right - s;
    return `M${x} ${cy + s * 0.42} C${x - s * 0.62} ${cy - s * 0.05} ${x - s * 0.5} ${cy - s * 0.55} ${x} ${cy - s * 0.3}`
      + ` C${x + s * 0.5} ${cy - s * 0.55} ${x + s * 0.62} ${cy - s * 0.05} ${x} ${cy + s * 0.42} Z`;
  };

  let shown = '';
  window.setHudSample = (s) => {
    const mph = s.unit === 'mph';
    const hour = Number.isFinite(s.hour24) ? s.hour24 : s.hour;
    const metres = s.distanceKm * 1000 * (mph ? 1.09361 : 1); // yards in mph mode
    const values = [
      `${pad(hour, 2)}:${pad(s.minute, 2)}`,
      `$${pad(metres, 8)}`,
      pad(s.speedKph * (mph ? 0.621371 : 1), 3),
      s.wanted ?? 3,
    ];
    const key = values.join('|');
    if (key === shown) return;
    shown = key;
    $('clock-text').textContent = values[0];
    $('money-text').textContent = values[1];
    const health = $('health-text').getBBox();
    $('heart').setAttribute('d', heart(health.x + 2, 139, 30));
    // speed goes left of the heart with a gap, the shield left of the speed
    const armor = $('armor-text');
    armor.textContent = values[2];
    armor.setAttribute('x', (health.x - 62).toFixed(1));
    $('shield').setAttribute('d', shield(armor.getBBox().x - 4, 138, 34));
    const lit = Math.max(0, Math.min(6, values[3]));
    stars.forEach((p, i) => p.setAttribute('fill', i >= 6 - lit ? 'url(#star-on)' : 'url(#star-off)'));
  };
})();
