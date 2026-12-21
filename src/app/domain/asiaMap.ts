/** Projection used to draw public/map-world.svg (Mercator, 170°W–180°E, 57°S–78°N). */
export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 568;

const LON_MIN = -170;
const LON_MAX = 180;
const LAT_TOP = 78;
const SCALE = MAP_WIDTH / ((LON_MAX - LON_MIN) * (Math.PI / 180));

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** Position on the map, or null when the place lies outside it. */
export function project(lon: number, lat: number): { x: number; y: number } | null {
  const x = (lon - LON_MIN) * (Math.PI / 180) * SCALE;
  const y = (mercator(LAT_TOP) - mercator(lat)) * SCALE;
  return x >= 0 && x <= MAP_WIDTH && y >= 0 && y <= MAP_HEIGHT ? { x, y } : null;
}
