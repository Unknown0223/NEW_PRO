# Uyda davom ettirish

Sana: 2026-12-25. Ish joyi: shu repo. Branch: `feat/client-balance-by-direction`.

## Uyda nima qilish

```bash
git fetch origin
git checkout feat/client-balance-by-direction
git pull origin feat/client-balance-by-direction
```

Oxirgi ish shu branchda. `main` ga o‘tkazilmagan.

## Bugun nima qilindi

- Qaytarish: to‘liq qaytarish max summaga qulflangan, naqd qoldiq balansda.
- Kassir to‘lovni dastavchikka qaytarsa, TezYuk ilovasi endi qaytarilgan to‘lovni ko‘rsatadi (kesh yangilanadi, banner bosh sahifa va to‘lovlarda).
- Reja sozlash: supervayzer daraxtida yo‘q slotli agentlar ham chiqadi.
- Access: slotli supervayzer xodimi work-slot jamoasiga saqlanadi.

## Hali tugamagan (shu commitda)

- Hodim o‘tkazish (staff-transfer): backend, migratsiya, frontend sahifalar.
- Assistant, taklifiy reja, ba’zi sozlama ekranlari ruscha matnga o‘tkazilgan.
- Payroll recalc staff-transfer oylik ulushiga bog‘langan.

Davom: staff-transfer oqimini tekshirish, migratsiyani lokal DBga qo‘llash, UI ni brauzerda ochish.

## Ataylab push qilinmagan

- `tmp-*`, dump, xlsx, `.tmp/`, `agent-tools/` — vaqtinchalik va maxfiy bo‘lishi mumkin.
- `infrastructure/docker-compose.yml` — lokal Postgres 16/18 farqi, umumiy repoga kirmasin.

## Lokal eslatma

- Frontend `127.0.0.1:3000`, API `127.0.0.1:18080`.
- Band portga ikkinchi API ochilmasin.
