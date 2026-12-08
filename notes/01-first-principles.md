# First-principles breakdown (planning reference)

Written 2026-12-08, during the first planning session. Every rule value or threshold below is UNVERIFIED until it has been checked against the source documents.

## The core model

A building is legal iff it satisfies every applicable rule at once, so the result is the intersection of all constraints. Every rule takes one of four forms:

| Form | Math | Examples (to verify) |
|---|---|---|
| Gate | boolean on inputs | condo allowed in zone? road right-of-way ≥ X m for high-rise / large building? frontage length? |
| Plan constraint at height z | allowed_plate(z) ⊆ plot − buffers | setbacks per edge type (road / side / rear); stricter above high-rise threshold |
| Height function | h(x,y) ≤ f(distance) | height ≤ k × distance to far side of road (a sloped plane = a half-plane that moves with z) |
| Aggregate | sums over plates | GFA ≤ FAR × plot area; open space ≥ OSR × GFA; min open space % of plot; parking count |

**Primitive:** `allowed_plate(z) = plot ∩ (every plan or height constraint active at z)`.
- Envelope = the stack of allowed_plate(z) over the floor levels.
- Design = actual plates, each ⊆ allowed_plate(z).
- GFA = Σ plates, so floor areas add up by construction.
- Max GFA = min(FAR cap, OSR cap, envelope capacity), always naming the binding constraint.

## Pipeline (pure function, client-side)

inputs {plot polygon, road edge(s) + right-of-way width, zone, building type}
→ gates (short-circuit with a reason)
→ rule parameters (rules JSON: value, Thai source text, document + clause, interpretation, confidence)
→ allowed_plate(z) stack
→ capacity + binding constraint
→ 2–3 design strategies, each searched to maximise GFA within the constraints
→ checklist (rule × design → value, limit, pass/fail, source)
→ render (map, 3D context, envelope, designs, panels)

## Things to delete
No backend, no runtime LLM, no accounts, no multi-zone support, no photoreal renders.

## Break-it cases (must degrade gracefully)
Setbacks eat the plot; concave, L-shaped or narrow plots (multipolygon results); self-intersecting drawings; road too narrow for the building type; corner plots (which road governs?); plots ≥ the large-building threshold; plots outside the chosen zone; rapid vertex dragging.

## Verification queue (in order)
1. Which Bangkok Comprehensive Plan is legally in force in Dec 2026 (2013 plan vs. the revision)? What are the zone codes?
2. Chosen zone: condo permitted? FAR, OSR, bonuses, road-width gates.
3. Building control: boundary setbacks (openings, height), the height-vs-road rule, high-rise (23 m?) and large-building (10,000 m²?) requirements, minimum open space % of plot.
4. Definitions: what counts as floor area (parking? balconies?) and as open space.
5. Data: zone-boundary GIS, building-height coverage, road widths.
6. Overlays: airport height zones, conservation areas.
