/** Projection used to draw public/map-asia.svg (Mercator, 88–148°E, 12.5°S–48°N). */
export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1124;

const LON_MIN = 88;
const LON_MAX = 148;
const LAT_TOP = 48;
const SCALE = MAP_WIDTH / ((LON_MAX - LON_MIN) * (Math.PI / 180));

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** Position on the map, or null when the place lies outside it. */
export function project(lon: number, lat: number): { x: number; y: number } | null {
  const x = (lon - LON_MIN) * (Math.PI / 180) * SCALE;
  const y = (mercator(LAT_TOP) - mercator(lat)) * SCALE;
  return x >= 0 && x <= MAP_WIDTH && y >= 0 && y <= MAP_HEIGHT ? { x, y } : null;
}
