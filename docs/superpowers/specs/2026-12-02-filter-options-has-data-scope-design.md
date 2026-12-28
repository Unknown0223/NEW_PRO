# Filter options: has-data ∩ scope

**Intent:** Data-screen filters (Балансы, отчёты, оплаты, …) show only options that both have real rows and lie inside the operator’s Dostup/slot boundary. Admins see has-data only (no empty oblasts).

**Goals**
- Empty regions (e.g. Toshkent with no clients) never appear in data filters.
- Operators: assigned ∩ has-data.
- One seam for report territory merge + client-balances territory-options + frontend cascade when live data is passed.

**Non-goals**
- Staff/settings editors that assign territory (work-slots edit, agent form) may still show the full settings tree when no live payload is passed.
- Changing list-row security beyond existing agent intersect (already done).

**Approaches**
1. **Preferred:** Flip `mergeTerritoryFilterOptions` to prefer client DISTINCT; intersect frontend cascade with `live` when provided; scope `listClientBalanceTerritoryOptions` via `resolveFilterOptionsScope` + agent where.
2. Frontend-only prune — rejected (API still leaks out-of-scope catalogs).
3. Per-page one-offs — rejected (project-wide requirement).

**Builder calls**
- Flat lists and maps: has-data wins; settings only if no rows at all for that dimension’s fallback is not needed — empty is correct.
- `live === undefined` keeps tree-only cascade for editors.
