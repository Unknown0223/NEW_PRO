# ZP month occupancy — plan

## Files

- `daily-report.zp.pure.ts` — overlap filter, vacant rows
- `daily-report.zp.query.ts` — slots always, plans by work_slot_id, FACT clip
- `daily-report.zp.excel.ts` — plan by slotId; null user
- tests + smoke excel

## Seams

1. `zpLinkOverlapsMonth` / `filterZpLinksForMonth`
2. `buildZpOccupancyRows(slots, links)` vacant+replacement
3. excel: PLAN on non-red via slotId

## Tasks

1. Pure: overlap + vacant — TDD
2. Query: wire slots/plans/FACT windows
3. Excel: null user + slot plan
4. Smoke xlsx for partner
5. Commit
