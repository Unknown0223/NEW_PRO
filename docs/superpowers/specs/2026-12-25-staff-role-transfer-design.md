# Xodimni boshqa rolga o‘tkazish («Перевод сотрудника») — dizayn

> Sana: 2026-12-25. Holat: **savollar yopildi**, reja tasdig‘i kutilmoqda.
> Reja: `docs/superpowers/plans/2026-12-25-staff-role-transfer.md`

## Nima uchun

Hozir xodim roli (agent, supervisor, ekspeditor va hokazo) so‘rov va tasdiqsiz
xavfsiz o‘zgarmaydi. Rolga dostup, oylik, mijozlar, ish o‘rni va jamoa bog‘langan.
Rol jimgina o‘zgarsa, bular eski holida qoladi.

Maqsad: rol faqat HR so‘rovi va ierarxiya tasdig‘i bilan o‘zgarsin. Kuchga kirgan
paytdan yangi rolga moslashsin. Eski zakaz, to‘lov, vizit va oylik tarixda qolsin.

## Kelishilganlar

- Alohida kadr o‘tkazish oqimi. Plan/zakaz tasdiqlovchilari (`/plans/approvers`)
  qayta ishlatilmaydi.
- Yangi **HR** roli ochiladi.
- HR so‘rov yozadi.
- So‘rov ierarxiya bo‘yicha xodimning tepasidagi hammaga boradi.
- HR so‘rovda tasdiq turini belgilaydi: **hamma tasdiqlashi shart** yoki
  **bittasi yetadi**. Maqsad — kutishni kamaytirish.
- Tasdiq va qaytarishda izoh majburiy.
- Tasdiqlagan odamning tepasidagi rahbar qaytarsa, oldingi tasdiqlar bekor
  bo‘ladi va so‘rov qayta ko‘rib chiqiladi.
- Har bir xodimning tepasida tizim bo‘yicha rahbar akkaunti bo‘lishi kerak.
- Tasdiqlovchilar sozlamada belgilanadi; HR ro‘yxatida shu odamlar chiqadi.
- To‘liq tizim: rol, dostup, ish o‘rni, ierarxiya, tasdiq, tarix, sinov,
  oylik, hisobot va testlar. Bosqichma-bosqich ishga tushadi.

## Hozirgi tizim (moslik)

Mos:

- `WorkSlot` — joy; `SlotUserLink` — kim qachon shu joyda ishlagan.
- Joydan chiqarilsa joy yopilmaydi. Mijoz va sozlama joyda qoladi.
- Joy turi va `User.role` 1:1. Agentni supervisor joyiga oddiy biriktirib bo‘lmaydi.
- Dostup rol shablonidan: `applyAccessResetToRoleDefaultTx`.
- Sessiya yopish: `revokeAllRefreshTokensForUser`.
- Ichki bildirishnoma: `InAppNotification`.
- Agentda `supervisor_user_id` bor. Supervisor joyida jamoa bor.

Mos emas yoki yo‘q:

- HR roli yo‘q. Rollar: `backend/src/lib/tenant-user-roles.ts`.
- `User.role` faqat hozirgi lavozim. Sana bo‘yicha rol tarixi yo‘q.
- Ierarxiya asosan agent → supervisor. Undan yuqorisi bitta zanjir emas.
- Kassir ish o‘rni turi emas; kassa bog‘lanishi.
- `payroll_records` da xodim + yil + oy unique. Oy o‘rtasida ikki sxema yo‘q.
- Ko‘p hisobot joriy `user.role` ni o‘qiydi.
- Dostupda asosiy rol o‘zgartirilmaydi (`access-user-roles-tab.tsx`).

## Maqsadlar

- HR so‘rov yaratadi, yuboradi, tasdiqlanmaguncha bekor qila oladi.
- Yangi `hr` roli, Dostup va menyu.
- Ierarxiya: har bir xodimda bevosita rahbar (direktor tepasi bo‘sh bo‘lishi mumkin).
- So‘rov yuborilganda zanjir ierarxiyadan olinadi va sozlamadagi tasdiqlovchilar
  bilan cheklanadi.
- «Nima o‘zgaradi» oynasi: dostup, ish o‘rni, jamoa, ochiq zakaz/qarz ogohlantirishi.
- Tasdiq turi: `all` yoki `any`.
- Izohsiz tasdiq va izohsiz qaytarish yo‘q.
- Yuqoridagi qaytarish oldingi tasdiqlarni bekor qiladi.
- Kuchga kirish bitta tranzaksiya: rol, dostup, joy, rahbar, sessiya, tarix.
- Eski ish o‘rni yopilmaydi.
- Testlar: ruxsat, zanjir, izoh, qaytarish, kuchga kirish, sessiya.

## Maqsad emas (birinchi kodlashdan oldin qaror kutiladi)

Quyidagilar asl rejada bor, lekin suhbatda hali tasdiqlanmagan. Ochiq savollar
bo‘limida.

- Sinov muddati foizi, standart kun, Telegram eslatma.
- Pastga tushganda oylik sanasi.
- Ishga olish va bo‘shatishni shu oqimga olish.
- Oy o‘rtasida oylikni ikki qatorga bo‘lish (taklif: keyingi bosqich).

## Anti-maqsad

- Tasdiqsiz rol o‘zgarishi.
- Yarim holat: rol yangi, dostup eski.
- Eski zakaz/to‘lovni qayta yozish.
- Plan tasdiq zanjirini kadr o‘tkazishga aralashtirish.
- Admin rolini so‘rov orqali berish.

## Oqim

1. Admin sozlamada: ruxsat etilgan o‘tishlar, tasdiqlovchi bo‘la oladigan rollar
   yoki odamlar, HR ruxsatlari.
2. Har bir xodimga bevosita rahbar biriktiriladi.
3. HR xodim, yangi rol, yangi joy, sana, sabab va tasdiq turini yozadi.
4. Tizim zanjirni ko‘rsatadi: bevosita rahbar → … → yuqori rahbar.
5. «Nima o‘zgaradi» ko‘riladi, so‘rov yuboriladi.
6. Zanjirdagilar izoh bilan tasdiqlaydi yoki qaytaradi.
7. `any`: birinchi tasdiq yopadi. `all`: kelishilgan tartibda hammasi tasdiqlaydi.
8. Yuqoridagi qaytarish tasdiqlarni bekor qiladi.
9. Tasdiq tugagach, sana kelsa yoki «darhol» bo‘lsa, o‘tkazish bajariladi.
10. Xodim qayta kirganda yangi rolda bo‘ladi.

## Qabul qilingan takliflar

- Kassir uchun ish o‘rni o‘rniga kassa bog‘lanishi (10-savol).
- Oylik bo‘linishi 2-bosqich (11-savol).
- Rahbarsiz xodimga so‘rov yuborilmaydi.
- Bo‘sh joy so‘rov ochiq turganda band qilinadi.
- Mobil → veb o‘tishda login bor; yangi parol faqat kerak bo‘lsa.

## Qarorlar (2026-12-25, savollar yopildi)

1. `all` rejimida tasdiq **ketma-ket, pastdan yuqoriga**: navbatdagi tasdiqlovchi
   faqat pastdagi tasdiqlagandan keyin tasdiqlay oladi.
2. Tasdiqlash qoidasi **hamma filialda bir xil** (tenant sozlamasi).
3. Sinov muddatida oylik **to‘liq yangi stavka**.
4. Sinov muddati **har rol uchun sozlamada** (kun); so‘rovda o‘zgartirish mumkin.
5. Eslatma **faqat tizim ichida** (`InAppNotification`).
6. Pastga tushganda oylik **keyingi oy boshidan**.
7. Ishga qabul/bo‘shatish **bu oqimga kirmaydi** (keyingi bosqich).
8. Bevosita rahbar **barcha xodimlar uchun majburiy** (eng yuqori rahbardan tashqari).
9. HR **tasdiqlovchi bo‘la olmaydi**.
10. Kassirga o‘tishda **so‘rovda kassa tanlanadi**, kuchga kirganda ulanadi.
11. Oy o‘rtasida oylik bo‘linishi **keyingi bosqich**.

## Quruvchiga

Fayl nomlari va aniq testlar reja faylida to‘ldiriladi. Reja tasdiqlangach
2-vazifadan boshlab kod yoziladi.
