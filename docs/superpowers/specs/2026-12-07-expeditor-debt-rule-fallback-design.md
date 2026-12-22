# Dastavchik qarzdorligi: mijoz kartasi, keyin ish joyi sharti

To‘liq matn, misollar va tasklar: `docs/superpowers/plans/2026-12-07-expeditor-debt-rule-fallback.md`.

## Maqsad

Dastavchik ilovasidagi qarzdorlar ro‘yxati avval mijoz kartasidagi bog‘lanishni oladi. Kartada shu dastavchik yo‘q bo‘lsa, ish joyidagi «Условия привязки к заявке» (narx turi, agent, ombor, yo‘nalish, hudud, hafta kuni) shu mijozning o‘z maydonlariga solishtiriladi. Mos mijozning kartadagi saldosi manfiy bo‘lsa, ro‘yxatga kiradi.

## Ikki navbat

1. **Aniq bog‘lanish.** `client_agent_assignments.expeditor_user_id` shu dastavchik, yoki bekor qilinmagan `orders.expeditor_user_id` shu dastavchik. Bu mijoz qoidalarga mos kelmasa ham qoladi.
2. **Qoida.** 1-navbatda yo‘q, faol, boshqasiga qo‘shilmagan mijoz. Ish joyidagi qoida to‘la bo‘lsa u, bo‘sh bo‘lsa foydalanuvchi nusxasi (`pickExpeditorAssignmentRules`). Bo‘sh blok hisobga olinmaydi. To‘ldirilgan bloklarning hammasi bajarilishi shart (`expeditorRulesMatch` dagi AND).

Bo‘sh qoida hech kimni qo‘shmaydi.

## Blok ichida bir nechta qiymat

Har bir blok ko‘p tanlov. Blok ichida bitta mos qiymat yetadi (OR). Bloklar orasida to‘ldirilganlarning hammasi kerak (AND).

Misol: narx turlari «chakana» va «opt», hududlar «Andijon» va «Qo‘qon». Mijozning narxi chakana va hududi Andijon bo‘lsa, mos. Narxi chakana, hududi Namangan bo‘lsa, mos emas. Mijozning o‘zida ham bir nechta agent va bir nechta tashrif kuni bo‘lishi mumkin: agentlar ro‘yxatidagi bittasi va tashrif kunlaridagi bittasi yetadi.

## Ikki dastavchik bir mijozga mos kelsa

Ikki ish joyining belgilashi to‘liq, 100% bir xil bo‘lmaydi. Bitta yoki bir nechta blok bir xil bo‘lishi mumkin. Bu o‘zi konfliktni yo‘qotmaydi: mijoz har bir qoidaga alohida solishtiriladi. Qoidalar teng bo‘lmasa ham, mijoz ikkalasining to‘ldirilgan bloklarini qondirishi mumkin.

Konflikt chiqmaydigan holat: ikkalasida ham farq qiladigan blok to‘la va mijozda shu maydon bitta. Masalan, ikkalasida hudud Andijon, narx turlari esa chakana va opt. Mijozning narxi bitta, shuning uchun faqat bittasiga mos.

Konflikt qoladigan holatlar:

- Qisqa qoida uzunining ichida. Biri faqat Andijon, ikkinchisi Andijon va POMPI. POMPI agentli andijonlik mijoz ikkalasiga ham mos.
- Bir xil bloklar, lekin ro‘yxatlar kesishadi. Ikkalasida ham Andijon bor, yonida boshqa hududlar turadi. Andijonlik mijoz ikkalasiga ham mos.
- Mijozda maydon bir nechta. Tashrif kunlari yoki agentlar ikkala ro‘yxatga tekkizsa, ikkala qoida ham o‘tadi.

Qoida navbatida g‘olib eng aniq qoida: mos kelganlar ichida ko‘proq to‘ldirilgan blok. Bloklar soni teng bo‘lsa, kichik `users.id`. Bo‘sh qoida va faol ish joyisiz dastavchik tanlovga kirmaydi.

Bu tartib yangi buyurtma avto-yozuvidan farq qiladi. Buyurtma hali ham mos kelgan birinchi kichik `id` ni oladi (`resolveAutoExpeditorUserId`). Qarzdorlikdagi aniqlik shu yozuvni o‘zgartirmaydi.

| Holat | Kim ko‘radi |
| --- | --- |
| Qisqa va uzun qoida bir mijozga mos | Uzunroq qoida, ya’ni ko‘proq bloki to‘la |
| Bloklar soni teng, ikkalasi ham mos | Kichik `id` |
| Biri qoidasi bo‘sh yoki faol ish joyi yo‘q | U tanlovga kirmaydi |
| Kartada bitta dastavchik yozilgan | Faqat kartadagi. Qoida tanlovi bu mijozga tegmaydi |
| Kartada ikkita jamoa qatorida ikkita dastavchik | Ikkalasi ham ko‘radi |
| Kartada hech kim yo‘q, buyurtma biriga yozilgan, qoida boshqasini yutadi | Buyurtma egasi ham, qoida g‘olibi ham ko‘radi |

Kartada hech bo‘lmaganda bitta `expeditor_user_id` bo‘lsa, qoida navbati bu mijozni hech kimga qo‘shmaydi.

## Qoida maydoni qayerdan olinadi

| Ish joyidagi blok | Mijozdagi manba |
| --- | --- |
| Типы цен | `clients.price_type` |
| Агенты | `clients.agent_id` yoki jamoa qatoridagi `agent_id` |
| Склады | `clients.warehouse_id` |
| Направление | shu o‘qda tanlangan agentning `users.trade_direction` |
| Территории | `region`, `city`, `district`, `zone`, `neighborhood`, `address` (`clientTerritoryBlob`) |
| Дни недели | jamoa qatoridagi `visit_weekdays`. Bugungi kun emas |

Maydon bo‘sh, qoida bloki to‘la bo‘lsa, mijoz tushmaydi. Agent va yo‘nalish bir odamda tekshiriladi: agentlar ro‘yxati to‘la bo‘lsa, yo‘nalish o‘sha ro‘yxatdagi agentniki bo‘lishi kerak.

## Qarz va ruxsat

- Summa `client_balances.balance`. Manfiy va 0.01 dan katta qarz. Yetkazilmagan buyurtma qarzga qo‘shilmaydi.
- `accept_payment_from_debtors` va `accept_payment_on_delivery` ikkalasi ham `false` bo‘lsa, ro‘yxat bo‘sh. Bu tekshiruv qoidadan oldin.
- Kompaniyada dastavchik ish joyi yoniq va bu odamning faol joyi yo‘q bo‘lsa, qoida navbati hech kimni qo‘shmaydi (`expeditorEligibleForAutoAssign`).

## Tegmaydi

Yangi buyurtmani avtomatik yozish, tashriflar, mobil ekran va to‘lov ruxsati bayroqlari o‘zgarmaydi. APK qayta yig‘ilmaydi. O‘zgarish faqat `GET /api/:slug/mobile/expeditor/debtors` javobidagi mijozlar to‘plamida.
