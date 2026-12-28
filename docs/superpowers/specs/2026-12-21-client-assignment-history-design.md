# История изменений клиентов (bog'lanishlar tarixi) — dizayn

## Nima uchun

2026-12-21 da operator guruh obrabotkasi bilan 227 mijozni boshqa agentga o'tkazib yubordi.
Audit (`client_audit_logs`) faqat yangi qiymatni saqlagani uchun "oldin qanday edi" ni qayta tiklash
qo'lda SQL bilan bo'ldi, ekspeditorning asl qiymati esa umuman yo'qoldi. Rahbar kim, qachon, qaysi
mijozlarda nimani o'zgartirganini ko'rishi va tanlangan mijozlarni oldingi holatga qaytara olishi kerak.

## Maqsadlar

- Mijoz bog'lanishlari (agent, ekspeditor, tashrif kunlari, yo'nalish/slot) har o'zgarishda
  "было → стало" bilan yoziladi: kim, qachon, manba, bitta saqlash paketi (`batch_id`).
- Sahifa «История изменений клиентов»: davr, filtrlar, kartochkalar, jadval.
- Tanlangan yozuvlar / paketni ko'rib chiqib tiklash; to'qnashuvlar o'tkazib yuboriladi.
- Tiklash ham tarixga yoziladi.

## Maqsad emas

- Mijozning boshqa maydonlari (nom, hudud, kategoriya...) tiklanmaydi.
- Mobil ilova, ish o'rni sinxroni, mijozlarni birlashtirish yo'llari birinchi bosqichda tarixga yozilmaydi
  (ular `replaceClientAgentAssignments` dan o'tmaydi). Sahifada buni eslatma sifatida ko'rsatamiz.

## Anti-maqsad

- Tiklash keyinroq qilingan boshqa o'zgarishni jimgina bosib ketishi — bu yangi zarar. Shuning uchun
  mijozning joriy holati tanlangan oxirgi yozuvning "стало" siga teng bo'lmasa — o'tkazib yuboriladi.

## Yondashuvlar

1. **A (tanlangan):** alohida `client_assignment_history` jadvali, yozish `replaceClientAgentAssignments`
   ichida, o'sha tranzaksiyada. Aniq before/after, paket, manba.
2. B: mavjud auditga `before` qo'shish — audit jadvali umumiy, filtr/indeks yo'q, tiklash murakkab.
3. C: Postgres trigger — barcha yo'llarni ushlaydi, lekin foydalanuvchi va paketni Prisma pool orqali
   uzatish ishonchsiz.

## Qarorlar

- Jadval: `id, tenant_id, client_id, batch_id varchar(64), source varchar(32), actor_user_id?,
  before jsonb?, after jsonb, removed_agent_ids int[], added_agent_ids int[], approximate bool,
  restore_of_id int?, created_at`.
  Slot ko'rinishi: `{slot, agent_id, expeditor_user_id, visit_weekdays, work_slot_id}`.
- `source`: `card` (mijoz kartasi), `group_processing` (bulk endpointlar), `import`, `restore`, `other`.
- Holat o'zgarmasa yozilmaydi.
- Eski auditdan to'ldirish: `client_audit_logs` dagi `agent_assignments` bor yozuvlardan; `before` —
  o'sha mijozning oldingi audit yozuvi (LAG). `approximate = true`, bunday yozuvlar faqat ko'rsatiladi,
  tiklanmaydi.
- Tiklash qoidasi (bir mijoz uchun bir nechta yozuv tanlansa): maqsad — eng birinchi tanlangan yozuvning
  `before`; shart — joriy holat eng oxirgi tanlangan yozuvning `after` iga teng.
- Tiklash faqat o'sha yozuvlarda o'zgargan slotlarga tegadi (merge rejimi), mavjud tekshiruvlar
  (nofaol agent, qarz, bir agent ikki yo'nalishda) o'z holicha ishlaydi va xato o'tkazib yuboriladi.
- Ko'rish doirasi: mijozlar ro'yxatidagi aktor doirasi (filial / bog'langan agentlar).
- Ruxsatlar: `clients.istoriya.view`, `clients.istoriya.restore`. Hech kimga avtomatik berilmaydi
  (admin cheklovsiz), Доступ da qo'lda beriladi.

## Quruvchiga qoldirilgan

- Jadval ustunlari tartibi, sahifadagi joylashuv tafsilotlari, sahifalash hajmi (50).
