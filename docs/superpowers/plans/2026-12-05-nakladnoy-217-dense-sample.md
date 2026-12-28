# Plan: 2.1.7 Excel = dense HTML sample

**Spec:** `tmp-nakladnoy-qr-dense.html` (http://127.0.0.1:8766/tmp-nakladnoy-qr-dense.html)

## Files
- `order-nakladnoy-xlsx.consignment-217.ts` — total labels / sign strings (pure)
- `order-nakladnoy-xlsx.consignment-qr.ts` — Yandex caption + 54px QR
- `order-nakladnoy-xlsx.consignment.ts` — wire labels, denser sign, QR caption cell
- Tests: `order-nakladnoy-217.pure.test.ts`, `order-nakladnoy-page-pack.pure.test.ts`

## Tasks
1. Pure: `Итог бонус:` (not `…товары:`), sign `Отпустил: ______` / `Принял: __________`
2. QR cell value `Yandex` (6pt, bottom center); keep 54px image
3. Col headers uppercase like sample
4. Verify + commit
