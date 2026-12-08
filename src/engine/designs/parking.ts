/**
 * Parking: required spaces from the rubric (BKK ข้อ 83-85, MR7) and the podium solver (spec 7.4):
 * the fewest whole parking storeys, from the bottom after the ground storey, whose capacity covers
 * what the remaining floor area requires.
 */
import { requiredParking, rulesFor, type BuildingUse } from '../rules/rubric';
import type { DesignStorey, StoreyUse, TypeInputs } from './types';

export function typeUse(u: BuildingUse): StoreyUse {
  return u === 'hotel' ? 'hotel' : u === 'office' ? 'office' : 'residential';
}

/** Ground-floor lobby, shops and supermarket (m²). */
export function groundNonParking(t: TypeInputs): number {
  return Math.max(0, t.lobbyM2) + Math.max(0, t.shopsM2) + Math.max(0, t.supermarketM2);
}

/** Fill a storey's gross, sellable, units and parking for its use. `fixedNonParkingM2` applies to the ground storey. */
export function fillStorey(s: DesignStorey, t: TypeInputs, use: StoreyUse, placement: 'podium' | 'basement'): DesignStorey {
  const gross = s.grossM2;
  const tu = typeUse(t.use);
  if (use === 'parking' || use === 'basement-parking') {
    const spaces = Math.floor(gross / t.m2PerSpace + 1e-9);
    return { ...s, use, sellableM2: 0, units: 0, parkingM2: gross, spaces };
  }
  if (s.storey.index === 1) {
    // ground storey: lobby + shops first; the rest is parking (podium) or the type's use (basement)
    const fixed = Math.min(gross, groundNonParking(t));
    const rest = gross - fixed;
    const label: StoreyUse = fixed <= 0 ? (placement === 'podium' ? 'parking' : tu) : t.lobbyM2 >= t.shopsM2 + t.supermarketM2 ? 'lobby' : 'shops';
    if (placement === 'podium') {
      const spaces = Math.floor(rest / t.m2PerSpace + 1e-9);
      return { ...s, use: label, sellableM2: 0, units: 0, parkingM2: rest, spaces };
    }
    const sellable = rest * t.sellableShare;
    return { ...s, use: label, sellableM2: sellable, units: unitsFor(sellable, t), parkingM2: 0, spaces: 0 };
  }
  const sellable = gross * t.sellableShare;
  return { ...s, use, sellableM2: sellable, units: unitsFor(sellable, t), parkingM2: 0, spaces: 0 };
}

export function unitsFor(sellableM2: number, t: TypeInputs): number {
  if (t.use === 'office' || t.unitSizeM2 <= 0) return 0;
  return Math.floor(sellableM2 / t.unitSizeM2 + 1e-9);
}

/** Required spaces for the non-parking area of these storeys (I-13: the per-area rate excludes parking). */
export function requiredSpaces(storeys: DesignStorey[], t: TypeInputs, isLarge: boolean): number {
  let nonParking = 0;
  let units = 0;
  let net = 0;
  for (const s of storeys) {
    nonParking += s.grossM2 - s.parkingM2;
    units += s.units;
    net += s.sellableM2;
  }
  const r = rulesFor(t.use);
  const retail = Math.max(0, t.shopsM2) + Math.max(0, t.supermarketM2);
  return requiredParking({
    unitAreas_m2: r.unitLabel === 'units' ? Array(units).fill(t.unitSizeM2) : [],
    nonParkingFloorArea_m2: nonParking,
    isLarge,
    ...(t.use === 'hotel'
      ? { hotelRooms: units, hotelLobby_m2: Math.max(0, t.lobbyM2), hotelCommercial_m2: retail }
      : { shop_m2: retail }),
    ...(t.use === 'office' ? { office_m2: net } : {}),
  });
}

/**
 * Podium solver. `storeys` are the above-ground storeys with plates and gross areas. Tries p = 0..N
 * parking storeys above the ground storey and keeps the smallest p whose capacity covers the
 * requirement of what remains. Returns the storeys with uses filled in.
 */
export function solveParking(storeys: DesignStorey[], t: TypeInputs, isLarge: boolean): { storeys: DesignStorey[]; spaces: number; required: number } {
  const tu = typeUse(t.use);
  const build = (p: number): DesignStorey[] =>
    storeys.map((s, i) => {
      if (i === 0) return fillStorey(s, t, tu, 'podium');
      return fillStorey(s, t, i <= p ? 'parking' : tu, 'podium');
    });
  let last: { storeys: DesignStorey[]; spaces: number; required: number } | null = null;
  for (let p = 0; p < storeys.length; p++) {
    const st = build(p);
    const spaces = st.reduce((a, s) => a + s.spaces, 0);
    const required = requiredSpaces(st, t, isLarge);
    last = { storeys: st, spaces, required };
    if (spaces >= required) return last;
  }
  return last ?? { storeys: [], spaces: 0, required: 0 };
}
