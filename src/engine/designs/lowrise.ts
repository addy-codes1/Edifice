/**
 * Low-rise block generator (spec 7.4): footprint = allowed(1) cut back from the governing-road side
 * by the coverage search; upper storeys = footprint ∩ allowed(k); as many storeys as keep the roof
 * deck below 23 m; parking in the podium or a basement; the top storey trimmed onto a binding
 * whole-building cap. With user-set floors nothing is trimmed and floors over a cap are marked.
 */
import type { MultiPolygon } from '../types';
import type { Site } from '../site/site';
import { allowedStoreys, highRiseAvailability, storeySpecs, CUT_ORDER, type AllowedStorey, type Regime, type StoreySpec } from '../envelope/allowed';
import { area } from '../geometry/measure';
import { intersection } from '../geometry/clip';
import { ZONES, farBonusFraction, rulesFor, T } from '../rules/rubric';
import { coverageSearch, trimPlateTo } from './shape';
import { fillStorey, requiredSpaces, solveParking, typeUse } from './parking';
import { LOW_RISE_CAP_M2, LOW_RISE_ROOF_M, type DesignStorey, type DesignTotals, type GeneratedDesign, type TypeInputs } from './types';

export const ZONE = 'Y10' as const;

/** Plan FAR limit with bonuses (A-1). */
export function farCapM2(site: Site, t: TypeInputs): number {
  const b = farBonusFraction({
    zone: ZONE, plotArea_m2: site.areaForFarM2, rainwaterStorage_m3: t.bonuses.rainwaterM3, greenLevel: t.bonuses.greenLevel,
    affordableHousingArea_m2: t.bonuses.affordableM2, isPublicBuilding: rulesFor(t.use).publicBuilding, publicOpenSpace_m2: t.bonuses.publicOpenSpaceM2,
  });
  return (ZONES[ZONE].far as number) * (1 + b.fraction) * site.areaForFarM2;
}

export function openSpaceShare(t: TypeInputs): number {
  return rulesFor(t.use).openSpaceResidential ? 0.3 : 0.1;
}

const emptyTotals = (): DesignTotals => ({
  grossM2: 0, sellableM2: 0, units: 0, parkingSpaces: 0, parkingRequired: 0, roofDeckM: 0, topM: 0,
  footprintM2: 0, openSpaceM2: 0, permeableNeededM2: 0, fireLaneM2: 0,
});

export function emptyDesign(regime: Regime, notes: string[] = []): GeneratedDesign {
  return { regime, storeys: [], basement: [], totals: emptyTotals(), envelope: [], capRule: null, capM2: 0, notes };
}

/** Largest storey count whose roof deck stays below `roofM` with these uses. */
export function storeysUnderRoof(t: TypeInputs, roofM: number, parkingStoreys = 0): number {
  let z = 0;
  let n = 0;
  for (let i = 1; i < 400; i++) {
    const h = i === 1 ? t.heights.groundM : i - 1 <= parkingStoreys ? t.heights.parkingM : t.heights.typicalM;
    if (z + h >= roofM - 1e-9) break;
    z += h;
    n = i;
  }
  return n;
}

/** Per-storey "limited by": the cut that removed most area, ties in spec 6.10 order. */
export function limitedByFor(env: AllowedStorey | undefined, extra: { id: string; m2: number }[]): string {
  const cands: { id: string; m2: number }[] = [];
  if (env) for (const c of CUT_ORDER) if (c !== 'SLIVER') cands.push({ id: c, m2: env.removedM2[c] });
  cands.push(...extra);
  if (env) cands.push({ id: 'SLIVER', m2: env.removedM2.SLIVER });
  let best = { id: 'none', m2: 0.01 };
  for (const c of cands) if (c.m2 > best.m2 + 1e-6) best = c;
  return best.id;
}

/** Marks storeys over a cumulative cap (from the bottom up) and over the 23 m line when high-rise is illegal. */
export function markOver(storeys: DesignStorey[], basementM2: number, cap: number, capRule: string, heightRule: string | null): DesignStorey[] {
  let cum = basementM2;
  let over = false;
  let hOver = false;
  return storeys.map((s) => {
    cum += s.grossM2;
    if (!over && cum > cap + 0.5) over = true;
    if (heightRule && !hOver && s.storey.topM >= LOW_RISE_ROOF_M - 1e-9) hOver = true;
    if (hOver) return { ...s, status: 'over', overRule: heightRule as string };
    if (over) return { ...s, status: 'over', overRule: capRule };
    return { ...s, status: 'ok', overRule: undefined };
  });
}

/** Trim storeys from the top so the above-ground total is `target` m² (exact on the trimmed storey). */
export function trimToTotal(site: Site, storeys: DesignStorey[], target: number, rule: string, t: TypeInputs, placement: 'podium' | 'basement', geometry = true): DesignStorey[] {
  const out: DesignStorey[] = [];
  let cum = 0;
  for (const s of storeys) {
    if (cum >= target - 1e-6) break;
    if (cum + s.grossM2 <= target + 1e-6) {
      out.push(s);
      cum += s.grossM2;
      continue;
    }
    const keep = target - cum;
    const plate = geometry ? trimPlateTo(site, s.plate, keep) : s.plate;
    out.push(fillStorey({ ...s, plate, grossM2: keep, limitedBy: rule }, t, s.use, placement));
    cum = target;
  }
  return out;
}

/**
 * PLAN ข้อ 17 (8), (10): on roads under 12 m (no station within 500 m in ย.10-8), a hotel may have at
 * most 80 rooms and an office at most 10,000 m². Generators stay within these limits.
 */
export function useLimit(site: Site, t: TypeInputs): { id: 'A-9c'; maxUnits: number } | { id: 'A-9b'; maxM2: number } | null {
  const front = Math.max(0, ...site.roads.filter((r) => r.isPublic).map((r) => r.width.rowForGates_m ?? 0));
  if (front >= 12 - 1e-6) return null;
  if (t.use === 'hotel') return { id: 'A-9c', maxUnits: 80 };
  if (t.use === 'office') return { id: 'A-9b', maxM2: 10_000 };
  return null;
}

/** Trim from the top until the design has at most `maxUnits` units/rooms; null when already within. */
export function trimToUnits(site: Site, storeys: DesignStorey[], maxUnits: number, rule: string, t: TypeInputs, placement: 'podium' | 'basement'): DesignStorey[] | null {
  const units = (st: DesignStorey[]): number => st.reduce((a, s) => a + s.units, 0);
  if (units(storeys) <= maxUnits) return null;
  let lo = 0;
  let hi = storeys.reduce((a, s) => a + s.grossM2, 0);
  for (let i = 0; i < 60 && hi - lo > 0.01; i++) {
    const mid = (lo + hi) / 2;
    if (units(trimToTotal(site, storeys, mid, rule, t, placement, false)) <= maxUnits) lo = mid; else hi = mid;
  }
  return trimToTotal(site, storeys, Math.floor(lo * 100) / 100, rule, t, placement);
}

/** User-set floors: rooms past the 80-room limit go red from the storey that crosses it. */
export function markUnitsOver(storeys: DesignStorey[], maxUnits: number, rule: string): DesignStorey[] {
  let cum = 0;
  let over = false;
  return storeys.map((s) => {
    cum += s.units;
    if (!over && cum > maxUnits) over = true;
    return over && s.status !== 'over' ? { ...s, status: 'over', overRule: rule } : s;
  });
}

function blankStorey(spec: StoreySpec, plate: MultiPolygon): DesignStorey {
  return { storey: spec, use: 'residential', plate, grossM2: area(plate), sellableM2: 0, units: 0, parkingM2: 0, spaces: 0, limitedBy: 'none', status: 'ok' };
}

/** Basement levels holding `spaces` spaces, each level inside the allowed basement plate. */
function basementLevels(site: Site, regime: Regime, spaces: number, t: TypeInputs): DesignStorey[] {
  if (spaces <= 0) return [];
  const out: DesignStorey[] = [];
  let left = spaces;
  for (let lvl = 1; left > 0 && lvl <= 6; lvl++) {
    const spec = storeySpecs(-lvl, [], t.heights)[lvl - 1];
    const env = allowedStoreys(site, regime, [spec], 0)[0];
    const per = Math.floor(env.areaM2 / t.m2PerSpace + 1e-9);
    if (per <= 0) break;
    const n = Math.min(per, left);
    const gross = n * t.m2PerSpace;
    out.push({
      storey: spec, use: 'basement-parking', plate: trimPlateTo(site, env.plate, gross), grossM2: gross, sellableM2: 0, units: 0,
      parkingM2: gross, spaces: n, limitedBy: 'none', status: 'ok',
    });
    left -= n;
  }
  return out;
}

export function lowRiseDesign(site: Site, t: TypeInputs, floors: number | 'best'): GeneratedDesign {
  if (site.issues.length > 0) return emptyDesign('low-rise', ['The plot is not valid.']);
  const best = floors === 'best';
  const hrOk = highRiseAvailability(site).ok;
  const farCap = farCapM2(site, t);
  const placement = t.parkingPlacement;
  const r = openSpaceShare(t);
  const osr = ZONES[ZONE].osr as number;

  const build = (regime: Regime, n: number, parkingGuess: number): GeneratedDesign & { parkingStoreys: number } => {
    const uses = Array.from({ length: n }, (_, i) => (placement === 'podium' && i >= 1 && i <= parkingGuess ? 'parking' : 'other') as 'parking' | 'other');
    const specs = storeySpecs(n, uses, t.heights);
    const roof = specs.length ? specs[specs.length - 1].topM : 0;
    const env = allowedStoreys(site, regime, specs, roof + t.heights.parapetM);
    if (env.length === 0) return { ...emptyDesign(regime), parkingStoreys: 0 };
    const caps: { id: string; m2: number }[] = [{ id: 'A-1', m2: farCap }];
    const lim = useLimit(site, t);
    if (lim && 'maxM2' in lim) caps.push({ id: lim.id, m2: lim.maxM2 });
    if (regime === 'low-rise') caps.push({ id: hrOk ? 'LR' : 'G-3', m2: LOW_RISE_CAP_M2 });
    else {
      caps.push({ id: 'A-2', m2: 10 * site.areaForFarM2 });
      const gov = Math.max(...site.roads.filter((x) => x.isPublic).map((x) => x.width.rowForGates_m ?? 0), 0);
      if (gov < 18 - 1e-6) caps.push({ id: 'G-3', m2: T.HR_ROAD_SPLIT_M2 });
    }
    const cap = caps.reduce((a, b) => (b.m2 < a.m2 ? b : a));
    const basementPlateM2 = placement === 'basement' ? allowedStoreys(site, regime, storeySpecs(-1, [], t.heights), 0)[0]?.areaM2 ?? 0 : 0;

    // coverage search on the ground plate
    let slack = { a5: 0, a3: 0 };
    const ok = (fp: MultiPolygon): boolean => {
      const fpA = area(fp);
      let total = 0;
      let largest = fpA;
      const memo = new Map<MultiPolygon, number>(); // storeys E-4 does not touch share one plate object
      for (const e of env) {
        let a = memo.get(e.plate);
        if (a === undefined) { a = area(intersection(fp, e.plate)); memo.set(e.plate, a); }
        total += a;
        largest = Math.max(largest, a);
      }
      if (placement === 'basement') {
        total += t.m2PerSpace * Math.ceil(total / 120);
        largest = Math.max(largest, basementPlateM2);
      }
      const gfa = best ? Math.min(total, cap.m2) : total;
      const open = site.areaM2 - fpA;
      slack = { a5: open - Math.max(r * site.areaM2, r * largest), a3: open - osr * gfa };
      return slack.a5 >= -1e-6 && slack.a3 >= -1e-6;
    };
    const { footprint } = coverageSearch(site, env[0].plate, ok);
    ok(footprint);
    const coverageRule = slack.a3 < slack.a5 ? 'A-3' : 'A-5';
    const plateMemo = new Map<MultiPolygon, MultiPolygon>();
    const raw = env.map((e) => {
      let p = plateMemo.get(e.plate);
      if (!p) { p = intersection(footprint, e.plate); plateMemo.set(e.plate, p); }
      return blankStorey(e.storey, p);
    });
    const isLarge = raw.reduce((a, s) => a + s.grossM2, 0) > 2_000;

    let storeys: DesignStorey[];
    let basement: DesignStorey[] = [];
    let parkingStoreys = 0;
    let required: number;
    if (placement === 'podium') {
      const sol = solveParking(raw, t, isLarge);
      storeys = sol.storeys;
      required = sol.required;
      parkingStoreys = storeys.filter((s, i) => i > 0 && s.use === 'parking').length;
    } else {
      storeys = raw.map((s) => fillStorey(s, t, typeUse(t.use), 'basement'));
      required = requiredSpaces(storeys, t, isLarge);
    }

    const aboveTotal = storeys.reduce((a, s) => a + s.grossM2, 0);
    let capRule: string | null = null;
    if (best) {
      if (placement === 'podium' && aboveTotal > cap.m2 + 1e-6) {
        storeys = trimToTotal(site, storeys, cap.m2, cap.id, t, 'podium');
        capRule = cap.id;
        required = requiredSpaces(storeys, t, isLarge);
      } else if (placement === 'basement') {
        const totalWith = (above: DesignStorey[]): number => above.reduce((a, s) => a + s.grossM2, 0) + requiredSpaces(above, t, isLarge) * t.m2PerSpace;
        if (totalWith(storeys) > cap.m2 + 1e-6) {
          let lo = 0, hi = aboveTotal;
          for (let i = 0; i < 60 && hi - lo > 0.005; i++) {
            const mid = (lo + hi) / 2;
            if (totalWith(trimToTotal(site, storeys, mid, cap.id, t, 'basement', false)) <= cap.m2 + 1e-9) lo = mid; else hi = mid;
          }
          let target = Math.round(lo * 100) / 100;
          if (totalWith(trimToTotal(site, storeys, target, cap.id, t, 'basement', false)) > cap.m2 + 1e-9) target -= 0.01;
          storeys = trimToTotal(site, storeys, target, cap.id, t, 'basement');
          capRule = cap.id;
        }
        required = requiredSpaces(storeys, t, isLarge);
      }
    }
    if (best && lim && 'maxUnits' in lim) {
      const trimmed = trimToUnits(site, storeys, lim.maxUnits, lim.id, t, placement);
      if (trimmed) { storeys = trimmed; capRule = lim.id; required = requiredSpaces(storeys, t, isLarge); }
    }
    if (placement === 'basement') basement = basementLevels(site, regime, required, t);
    const basementM2 = basement.reduce((a, s) => a + s.grossM2, 0);

    // per-storey "limited by"
    storeys = storeys.map((s, i) => {
      if (s.limitedBy !== 'none') return s;
      const coverage = Math.max(0, env[i].areaM2 - s.grossM2);
      return { ...s, limitedBy: limitedByFor(env[i], [{ id: coverageRule, m2: coverage }]) };
    });
    if (!best) {
      const heightRule = regime === 'low-rise' && !hrOk ? 'G-3' : null;
      storeys = markOver(storeys, basementM2, cap.m2, cap.id, heightRule);
      if (lim && 'maxUnits' in lim) storeys = markUnitsOver(storeys, lim.maxUnits, lim.id);
    }

    const top = storeys.length ? storeys[storeys.length - 1].storey.topM : 0;
    const fpA = storeys.length ? storeys[0].grossM2 : 0;
    const open = site.areaM2 - fpA;
    const totals: DesignTotals = {
      grossM2: storeys.reduce((a, s) => a + s.grossM2, 0) + basementM2,
      sellableM2: storeys.reduce((a, s) => a + s.sellableM2, 0),
      units: storeys.reduce((a, s) => a + s.units, 0),
      parkingSpaces: storeys.reduce((a, s) => a + s.spaces, 0) + basement.reduce((a, s) => a + s.spaces, 0),
      parkingRequired: required,
      roofDeckM: top, topM: top + (storeys.length ? t.heights.parapetM : 0),
      footprintM2: fpA, openSpaceM2: open, permeableNeededM2: 0.5 * open, fireLaneM2: 0,
    };
    return { regime, storeys, basement, totals, envelope: env, capRule, capM2: cap.m2, notes: [], parkingStoreys };
  };

  // storey count: keep the roof deck below 23 m with the uses the parking solver picks
  let regime: Regime = 'low-rise';
  let n = best ? storeysUnderRoof(t, LOW_RISE_ROOF_M) : Math.max(0, Math.floor(floors as number));
  let d = build(regime, n, 0);
  for (let guard = 0; guard < 4; guard++) {
    const needN = best ? storeysUnderRoof(t, LOW_RISE_ROOF_M, d.parkingStoreys) : n;
    const sameUses = d.parkingStoreys === 0 || t.heights.parkingM === t.heights.typicalM;
    if (needN === n && sameUses) break;
    n = Math.min(n, needN);
    const again = build(regime, n, d.parkingStoreys);
    if (again.parkingStoreys === d.parkingStoreys && needN === n) { d = again; break; }
    d = again;
  }
  if (best) {
    // drop empty storeys at the top
    while (d.storeys.length && d.storeys[d.storeys.length - 1].grossM2 < 1) d.storeys.pop();
  } else if (hrOk && (d.totals.roofDeckM >= LOW_RISE_ROOF_M - 1e-9 || d.totals.grossM2 >= T.XL_AREA_M2)) {
    // a legal high-rise site: pushing past the low-rise limits re-evaluates under high-rise rules
    regime = 'high-rise';
    d = build(regime, n, d.parkingStoreys);
    d.notes.push('regime-change');
  }
  const { parkingStoreys: _p, ...out } = d;
  return out;
}
