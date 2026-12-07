// Vice City top-right cluster: clock, money (distance in metres), shield (armor) = speed, heart = 99, wanted stars,
// weapon box (fist). The radar is a separate layer: themes/gta-vc-radar.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');

  // sheriff-badge stars: six rays with a ball on each tip, one dark outline around the whole badge;
  // they light up from the right as in the game
  const STAR_R = 21;
  const STAR_STEP = 42;
  const STAR_Y = 178;
  const STAR_RIGHT = 1702;
  const badge = (cx, cy, r) => {
    const tip = r * 0.84;
    const ray = Array.from({ length: 12 }, (_, i) => {
      const ang = (Math.PI / 6) * i - Math.PI / 2;
      const k = i % 2 ? r * 0.43 : tip;
      return `${(cx + k * Math.cos(ang)).toFixed(2)},${(cy + k * Math.sin(ang)).toFixed(2)}`;
    }).join(' ');
    const balls = Array.from({ length: 6 }, (_, i) => {
      const ang = (Math.PI / 3) * i - Math.PI / 2;
      return [cx + tip * Math.cos(ang), cy + tip * Math.sin(ang), r * 0.15];
    });
    return { ray, balls };
  };
  const shape = (g, { ray, balls }, attrs) => {
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', ray);
    g.appendChild(poly);
    for (const [x, y, r] of balls) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(2));
      c.setAttribute('cy', y.toFixed(2));
      c.setAttribute('r', r.toFixed(2));
      g.appendChild(c);
    }
    for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, v);
    return g;
  };
  const stars = Array.from({ length: 6 }, (_, i) => {
    const b = badge(STAR_RIGHT - (5 - i) * STAR_STEP, STAR_Y, STAR_R);
    // outline layer under the fill layer, so rays and balls share one outline
    $('stars').appendChild(shape(document.createElementNS(NS, 'g'), b,
      { fill: '#0b0b1e', stroke: '#0b0b1e', 'stroke-width': '4.5', 'stroke-linejoin': 'round' }));
    return $('stars').appendChild(shape(document.createElementNS(NS, 'g'), b, {}));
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
