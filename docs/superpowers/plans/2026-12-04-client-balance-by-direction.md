# Client balance by direction — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mijoz balansi kartochkalari va «Балансы клиентов» guruhlashini agent o‘rniga **направление** ga o‘tkazish; оплата / возврат с полки da направление tanlovi + mavjud cash→consignment→eng eski muddat yopish tartibini shu kesimda saqlash.

**Architecture:** Zakaz/to‘lov/полка yozuvlariga `trade_direction_id` snapshot qo‘shiladi. Allocation kandidatlari shu FK bilan filtrlanadi (mavjud `mode: cash|consignment|none` oqimi saqlanadi). Ledger kartochkalari va balanslar ro‘yxati snapshot bo‘yicha guruhlanadi; jurnal qatorlarida agent ko‘rinishi o‘zgarmaydi.

**Tech Stack:** Prisma + Fastify (backend), Next.js + React Query (frontend), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-client-balance-by-direction-design.md`

## Global Constraints

- Picker/kartochka yorlig‘ida faqat направление **nomi** (kod qo‘shilmaydi) — `picker-labels.mdc`.
- Yangi/o‘zgargan fayl ≤ 400 satr (`audit:max-loc`); katta faylga qo‘shimcha → yangi pure modul.
- Mobil agent balansi 1-bosqichda o‘zgarmaydi.
- «По агентам» o‘chirilmaydi.
- Har task oxirida sifat: `npm run lint:errors --prefix frontend` (FE), `npx tsc -p tsconfig.json --noEmit` (BE), tegishli vitest.

## Review Focus

- Направление tanlanmagan to‘lov — 400 / aniq xato; «Без направления» faqat snapshot null qarzlarga yopiladi.
- Bir направление ichida naqd qarz bor, konsignatsiya ham bor — avval naqd yopiladi (mavjud tartib).
- Agent A qarz, agent B to‘lov, bir xil snapshot направление — tepada bitta kartochka; pastda ikkala agent.
- Eski qatorlar backfill dan keyin «Общий» == сумма направлений.
- `view=directions` filtr `trade_direction` bilan mos; bo‘sh направление «Без направления» qatori.

## File map

| Area | Create / modify |
|------|-----------------|
| Schema | `backend/prisma/models` Order, Payment, SalesReturn + migration |
| Allocation | `payment-allocations.open.ts`, `payment-allocations.allocate.ts`, helpers/types |
| Ledger cards | `client-balance-ledger.agents.ts` → direction cards modul; `client-balance-ledger.get.ts` |
| Balances list | `client-balances.report.main.ts` (+ view), route/types |
| FE detail | `client-balance-detail/*`, `map.ts`, types |
| FE balances | `client-balances-workspace.tsx` tab |
| FE payment / polki | to‘lov va полка formalari (mavjud dialog/workspace) |
| Order create | order persist — agent/slot direction snapshot |

---

### Task 1: Schema — `trade_direction_id` snapshot

**Files:**
- Modify: `backend/prisma/models/group-04.prisma` (`Order`, `Payment`, `SalesReturn`)
- Create: `backend/prisma/migrations/YYYYMMDDHHMMSS_order_payment_return_trade_direction/migration.sql`
- Test: `backend/tests/trade-direction-snapshot.schema.test.ts` (yoki mavjud prisma smoke) — ixtiyoriy; asosiy tekshiruv migrate dry

**Interfaces:**
- Produces: `Order.trade_direction_id: Int?`, `Payment.trade_direction_id: Int?`, `SalesReturn.trade_direction_id: Int?` + FK → `TradeDirection`, index `(tenant_id, trade_direction_id)`

- [ ] **Step 1:** Prisma modellarga nullable FK + relation (`TradeDirection` ga).
- [ ] **Step 2:** Migration SQL: ustunlar + FK + index; backfill:
  - `orders`: `UPDATE ... SET trade_direction_id = u.trade_direction_id FROM users u WHERE u.id = orders.agent_id`
  - `payments`: `COALESCE(ledger_agent, order.agent, client.agent).trade_direction_id`
  - `sales_returns`: order/client agent orqali
- [ ] **Step 3:** `npx prisma generate`; lokal migrate (yoki CI dry).
- [ ] **Step 4:** Commit `feat(db): add trade_direction_id snapshot on orders/payments/returns`

---

### Task 2: Pure — direction resolve + allocation filter

**Files:**
- Create: `backend/src/modules/payments/payment-allocations.direction.pure.ts`
- Modify: `backend/src/modules/payments/payment-allocations.open.ts`, `payment-allocations.allocate.ts`, `payment-allocations.types.ts`
- Test: `backend/tests/payment-allocations.direction.pure.test.ts`

**Interfaces:**
- Produces:
  - `resolveTradeDirectionIdForAgent(agent: { trade_direction_id: number | null } | null): number | null`
  - `allocationDirectionClause(directionId: number | null | undefined): { mode: "any" | "null" | "id"; id?: number }` — `undefined` = filter yo‘q (legacy); `null` = faqat snapshot null; `number` = shu id
- Consumes: mavjud `getCandidateOrdersForAllocation`, `allocatePaymentInTransaction`

- [ ] **Step 1: Failing tests**
  - `resolveTradeDirectionIdForAgent(null) === null`
  - `resolveTradeDirectionIdForAgent({ trade_direction_id: 5 }) === 5`
  - allocation clause: `null` → faqat `trade_direction_id IS NULL`; `7` → `= 7`
- [ ] **Step 2:** Run → FAIL. Implement pure. Run → PASS.
- [ ] **Step 3:** `getCandidateOrdersForAllocation` / SQL open-orders ga `trade_direction_id` filter (args.optional).
- [ ] **Step 4:** `AllocatePaymentOptions` ga `trade_direction_id?: number | null`; `mode === "none"` da cash+consignment **shu filter** bilan; tartib o‘zgarmaydi.
- [ ] **Step 5:** Commit `feat(payments): filter FIFO allocation by trade_direction_id`

---

### Task 3: Order / payment / return create — snapshot yozish

**Files:**
- Modify: order create persist (`order.create-tx.persist.ts` yoki tengi), payment create route/service, polki/sales-return create
- Test: unit yoki integration — create bodyda direction; default agent direction

**Interfaces:**
- Order create: agent/slot `trade_direction_id` → order snapshot (explicit body override ixtiyoriy).
- Payment create: body `trade_direction_id` **required** (yoki aniq null = Без направления); saqlash + allocate options ga uzatish.
- SalesReturn (полка): body `trade_direction_id` required; saqlash.

- [ ] **Step 1:** Test: payment allocate options direction agent filter bilan birga uzatiladi (mock/pure).
- [ ] **Step 2:** Wire create paths; majburiy direction yo‘q → 400 `TradeDirectionRequired` (faqat payment/polki; order default bilan to‘ldiriladi).
- [ ] **Step 3:** Commit `feat(ledger): persist trade_direction_id on create`

---

### Task 4: Ledger kartochkalari — по направлениям

**Files:**
- Create: `backend/src/modules/clients/client-balance-ledger.directions.ts`
- Modify: `client-balance-ledger.agents.ts` (yoki get.ts chaqiruv), `client-balance-ledger.types.ts`, `client-balance-ledger.get.ts`
- Test: `backend/tests/client-balance-ledger.directions.pure.test.ts`

**Interfaces:**
- Produces: `DirectionBalanceCard { trade_direction_id: number | null; direction_name: string; ...same money fields as AgentBalanceCard }`
- `buildLedgerDirectionCards(...)` — guruhlash snapshot `trade_direction_id`; nom `TradeDirection.name` yoki «Без направления»
- Response: `direction_cards` (yoki `agent_cards` o‘rniga direction — FE map yangilanadi); `agent_cards` ixtiyoriy saqlash (compat) yoki bo‘sh

- [ ] **Step 1:** Test: ikki agent, bir direction snapshot → bitta card; net 0 (356 debt + 356 pay).
- [ ] **Step 2:** Test: turli direction → ikki card.
- [ ] **Step 3:** Implement build + attachRemainingDebtLines analogi direction key bilan.
- [ ] **Step 4:** `get.ts` response ga `direction_cards`; «Общий» net o‘zgarishsiz.
- [ ] **Step 5:** Commit `feat(clients): balance ledger cards by trade direction`

---

### Task 5: Frontend — mijoz balansi kartochkalari

**Files:**
- Modify: `frontend/lib/client-balance-ledger-types.ts`, `frontend/lib/client-balance-detail/map.ts`, `types`, `client-balance-detail-workspace.tsx`, cards component
- Test: `frontend/tests/client-balance-detail-map-direction.test.ts`

**Interfaces:**
- `mapBalanceCards` — `direction_cards` dan title = direction name; filter id = `dir:{id}|null`
- Jadval filtri: tanlangan direction bo‘yicha qatorlar (agent ustuni qoladi)

- [ ] **Step 1:** Test map: direction card title «Сут», amount 0.
- [ ] **Step 2:** Wire UI; «Показать общий блок» o‘zgarishsiz.
- [ ] **Step 3:** Commit `feat(fe): show direction balance cards on client ledger`

---

### Task 6: Frontend — оплата va возврат с полки direction select

**Files:**
- Modify: client payment dialog(s) under `client-balances` / `clients`; polki shelf return form (`orders/order-create/.../polki-*` yoki returns workspace)
- Hook: `useActiveTradeDirectionsCatalog` (allaqachon bor)
- Test: component/pure — selected direction yuboriladi

- [ ] **Step 1:** Оплата formasiga «Направление» select (nomlar); default = joriy agent/slot direction.
- [ ] **Step 2:** Полка formasiga xuddi shu.
- [ ] **Step 3:** API body `trade_direction_id`; bo‘sh tanlov → null yoki block submit (spec: majburiy / Без направления aniq).
- [ ] **Step 4:** Commit `feat(fe): direction picker on payment and shelf return`

---

### Task 7: «Балансы клиентов» — tab По направлениям

**Files:**
- Modify: `backend/src/modules/client-balances/client-balances.report.main.ts`, route/types/where
- Modify: `frontend/components/client-balances/client-balances-workspace.tsx` (+ filters/excel)
- Test: backend pure guruhlash; FE tab label

**Interfaces:**
- `view=directions` → rows: `trade_direction_id`, `direction_name`, `clients_count`, `balance`, debts, payment_amounts
- Guruhlash: mijozning ledger net / debt split ni snapshot direction (yoki workplace agent direction fallback) bo‘yicha

- [ ] **Step 1:** Backend test: ikki mijoz bir direction → bitta row clients_count=2.
- [ ] **Step 2:** Implement view + route.
- [ ] **Step 3:** FE tab «По направлениям» next to «По агентам»; Excel export.
- [ ] **Step 4:** Commit `feat(balances): add По направлениям view`

---

### Task 8: Gates + code-review + push

- [ ] `npm run lint:errors --prefix frontend`
- [ ] `npm run typecheck --prefix frontend`
- [ ] `cd backend && npx tsc -p tsconfig.json --noEmit`
- [ ] `npm run audit:max-loc`
- [ ] Fokusli vitest (tasks 2–4, 7)
- [ ] code-review (Standards + Spec vs design doc)
- [ ] Commit qolganlari; `git push origin HEAD`

---

## Spec coverage (self-review)

| Spec | Task |
|------|------|
| Tepa kartochkalar по направлениям | 4–5 |
| Jadvalda agent | 5 (filter only) |
| По направлениям tab | 7 |
| Оплата / полка direction | 3, 6 |
| cash → consignment → eng eski muddat | 2 (mavjud tartib + filter) |
| Snapshot B | 1, 3 |
| Без направления | 2, 4, 6 |
| Mobil o‘zgarmaydi | Global / non-goal |
| По агентам saqlanadi | 7 |

## Execution

Plan to‘liq. Implement oldidan: **Native** (shu sessiyada ketma-ket) yoki **Subagent-driven** — tanlang.
