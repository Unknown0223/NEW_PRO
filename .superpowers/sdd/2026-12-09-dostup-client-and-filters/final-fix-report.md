
## Wave: territory/cash/branch fail-closed AND warehouse dims
- C1/G3: territory predicate now ORs region/city/zone equals (insensitive) per key; resolve already expands synonyms.
- C2/G6: cash desk predicate = OR(cash_desk_id in ids, cash_desk_id null).
- C3/G2: added branch_dimension_bound; resolve sets it when branch_codes bound; empty branch warehouses => warehouse_id in [] (deny).
- G1: warehouse_ids and branch_warehouse_ids are separate ANDed predicates.
- Tests: vitest access-client-scope pure+resolve 20/20 pass; backend tsc --noEmit clean.

