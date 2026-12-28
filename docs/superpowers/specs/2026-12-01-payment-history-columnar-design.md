# Payment history columnar layout

## Goal
`/payments/[id]` «История оплаты клиентов» matches order-history template: field rows × one column per change milestone (not v1|v2 in one cell).

## Versions
1. **Create** (`created_at`) — full snapshot; status `pending_confirmation` if later confirmed/rejected/voided, else current status.
2. **Confirm / reject** (`confirmed_at` or reject time) — partial: status + confirmation / changed-by.
3. **Archive** (`deleted_at`) — partial: cancelled status + who/reason.

## UI
Reuse order-history table pattern: label column + `min-w` value columns; dates teal; status badges; empty cells when field not in that version.
