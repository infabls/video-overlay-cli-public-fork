// Vice City radar: heading-up vector map, the north badge travels around the lavender ring.
(() => {
  const CENTER = [171, 916];
  const NORTH_RADIUS = 103;
  const draw = window.createVectorMap(document.getElementById('map'), window.mapStyle);
  const north = document.getElementById('north');

  window.setHudSample = async (s) => {
    const heading = s.heading || 0;
    const angle = (-heading * Math.PI) / 180;
    const x = CENTER[0] + NORTH_RADIUS * Math.sin(angle);
    const y = CENTER[1] - NORTH_RADIUS * Math.cos(angle);
    north.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    if (Number.isFinite(s.lat) && Number.isFinite(s.lon)) await draw(s.lat, s.lon, heading);
  };
})();
