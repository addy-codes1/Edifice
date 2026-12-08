import proj4 from 'proj4';
import type { LonLat, XY } from '../types';

/**
 * Coordinate frames. State stores WGS84 lon/lat; the engine works in metres in
 * EPSG:32647 (WGS84 / UTM 47N). Thai title deeds (โฉนด) often give Indian 1975 /
 * UTM 47N (EPSG:24047) coordinates, so deed input converts from that frame.
 *
 * Indian 1975 datum shift: the Royal Thai Survey Department 3-parameter values
 * (dX 204.4798, dY 837.8940, dZ 294.7765 m), which Thai land surveyors use for
 * Bangkok. EPSG's own default for 24047 (210, 814, 289) differs by roughly 25 m.
 */
const UTM47 = '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs';
const INDIAN1975_UTM47 =
  '+proj=utm +zone=47 +a=6377276.345 +rf=300.8017 +towgs84=204.4798,837.8940,294.7765,0,0,0,0 +units=m +no_defs';
const WGS84 = '+proj=longlat +datum=WGS84 +no_defs';

const wgsToUtm = proj4(WGS84, UTM47);
const indianToUtm = proj4(INDIAN1975_UTM47, UTM47);

export function toUTM(p: LonLat): XY {
  const [x, y] = wgsToUtm.forward([p[0], p[1]]);
  return [x, y];
}

export function toLonLat(p: XY): LonLat {
  const [lon, lat] = wgsToUtm.inverse([p[0], p[1]]);
  return [lon, lat];
}

/** EPSG:24047 easting/northing → EPSG:32647 easting/northing. */
export function fromIndian1975UTM(p: XY): XY {
  const [x, y] = indianToUtm.forward([p[0], p[1]]);
  return [x, y];
}
