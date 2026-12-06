// Vector radar style for the gta-vc theme: green land, light blue sea, white roads with black edges,
// as on the Vice City radar. Format: themes/shared/vector-map.js.
window.mapStyle = {
  zoom: 16,
  ground: 'rgb(66, 156, 78)',
  park: { color: 'rgb(44, 128, 58)', alpha: 1 },
  water: { color: 'rgb(150, 205, 245)', alpha: 1 },
  waterway: { color: 'rgb(150, 205, 245)', alpha: 1, width: 4 },
  building: { color: 'rgb(205, 210, 214)', alpha: 1 },
  casing: { color: 'rgb(10, 10, 10)', alpha: 1, extra: 4 },
  road: { color: 'rgb(255, 255, 255)', alpha: 1 },
  widths: {
    motorway: 13, trunk: 12, primary: 11, secondary: 9, tertiary: 8,
    minor: 6, busway: 5, service: 3, track: 2,
  },
};
