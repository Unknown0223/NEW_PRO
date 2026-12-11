# Dostup o‘lchamlari — jadval filtridek AND

**Sana:** 2026-12-09  
**Kontekst:** Доступ → foydalanuvchi (masalan Abdulaziz Andijon): Территории, Сотрудники, Склады, Филиал, Направления, Кассы, Способ оплаты. Operator qarzdorlar/mijozlarda agentsiz Andijon kartalarini ko‘rmagan; geo faqat agentlarga aylantirilgan.

## Maqsad

Dostupda **belgilangan** har bir ma’lumot o‘lchami — katta jadvaldagi filtr kabi:

- bitta o‘lcham tanlansa → faqat shunga mos yozuvlar;
- ikkinchi qo‘shilsa → **ikkala** shartga ham mos (AND);
- o‘lcham bo‘sh qoldirilsa → shu o‘q bo‘yicha cheklov **yo‘q**.

## Qamrov

| Tab | Ma’lumot filtri? | Qoida |
|-----|------------------|--------|
| Территории | Ha (mijoz/zakaz) | `clients.region/city/zone` hudud daraxtiga mos |
| Сотрудники | Ha | Faqat **aniq** biriktirilgan hodimlar → `agent_id` / assignments |
| Склады | Ha | `clients.warehouse_id` |
| Филиал | Ha | Filial → ombor (`clientBalancesBranchScope`) |
| Направления | Ha | Agent `trade_direction_id` yoki zakaz/to‘lov yo‘nalishi |
| Кассы | Ha (to‘lov/kassa) | To‘lovlar `cash_desk_id`; mijozda `cash_desk_id` bo‘lsa shu ham |
| Способ оплаты | Ha (to‘lov) | To‘lov yaratish/ro‘yxat `payment_method` |
| Роли / Операции | Yo‘q | RBAC ruxsatlari — bu reja tashqarida |
| История | Yo‘q | Audit |

## Asosiy qoida

```
boundDims = Dostupdagi bo‘sh bo‘lmagan ma’lumot o‘lchamlari
clientWhere = AND(predicate(dim) for dim in boundDims)
hech qanday ma’lumot o‘lchami yo‘q → bo‘sh natija (admin mustasno)
```

**Muhim:** hudud/ombor/filial **to‘g‘ridan-to‘g‘ri** mijoz maydonlariga qo‘llanadi. Geo → «barcha agentlar» ga aylantirib keyin faqat `agent_id` bilan kesish **taqiqlanadi** (agentsiz kartalar yo‘qolmasin).

`bound_agent_ids` (geo∩hodim) **hodim katalogi / hisobot agent filtri** uchun qoladi. Mijoz AND filtrida agent sharti faqat **Сотрудники** (yoki agent roli) bog‘langanda.

## Misollar

1. Faqat Склады=Andijon → ombordagi **barcha** mijozlar (agentsiz ham).
2. Склады=Andijon + Сотрудники=[Zulayxo] → faqat shu agent + shu ombor.
3. Территории=Andijon viloyati + Филиал=Andijon → ikkala shart.
4. Faqat Операции → ma’lumot filtri yo‘q; mijozlar bo‘sh (yoki alohida siyosat — default: bo‘sh).

## Non-goals

- RBAC Operatsiyalar/Rollar matritsasini qayta yozish.
- Prod agent_id backfill (ma’lumot tuzatish ixtiyoriy, alohida).
- UI tablarini o‘zgartirish — faqat backend ko‘rinish mantiqi.

## Muvaffaqiyat

Abdulaziz Andijon (ombor+filial+hudud, hodim bo‘sh): Andijon qarzdorlari agentsiz kodlar bilan ko‘rinadi. Hodim qo‘shilsa — kesishma qisqaradi.
