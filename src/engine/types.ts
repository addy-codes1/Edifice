/** WGS84 longitude, latitude in degrees. State and data files store these. */
export type LonLat = [number, number];
/** Metres in EPSG:32647 (WGS84 / UTM zone 47N). All engine computation uses these. */
export type XY = [number, number];
/** Open ring: no repeated closing point. Outer rings CCW, holes CW. */
export type Ring = XY[];
/** [outer, ...holes] */
export type Polygon = Ring[];
export type MultiPolygon = Polygon[];
