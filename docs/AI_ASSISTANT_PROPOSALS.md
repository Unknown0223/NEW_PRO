# SALEC AI Yordamchi — takomillashtirish takliflari

> **Holat:** takliflar ro‘yxati (2026-12-21). Har bir band uchun: nima qilinadi,
> **nima uchun kerak** (maqsad), taxminiy hajm va ustuvorlik.
> Ustuvorlik: **P0** — eng katta foyda / arzon, **P1** — muhim, **P2** — keyinroq.

Hozirgi holat: 33 read + 14 write tool, ovoz (wake word + tasdiqlash), diagramma,
KPI faktlar, clarify/follow-up, uch til (uz/ru/en) aniqlash, preview → confirm.

---

## 1. Ovoz va muloqot

| #   | Taklif                                                                                 | Maqsad                                                                                                           | P   |
| --- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --- |
| 1.1 | **Server-side ASR** (Whisper yoki lokal model)                                         | Brauzer Web Speech API faqat Chrome/Edge’da ishlaydi; Safari/Firefox va mobil web uchun zaxira yo‘l.             | P1  |
| 1.2 | **Ovozli «menyuni» navigatsiya** («vazifalar sahifasini och», «dostupga o‘t»)          | Foydalanuvchi sichqonchani ishlatmasdan bo‘limlar orasida o‘tadi — omborda/telefonda qo‘l band bo‘lganda muhim.  | P1  |
| 1.3 | **Ovozli dialog davomi** (multi-turn): «yana o‘sha davr», «shu agent bo‘yicha»         | Har safar davr/agentni qayta aytish shart bo‘lmaydi — tezlik 2–3 barobar oshadi.                                 | P1  |
| 1.4 | **Raqamlarni ovozda to‘g‘ri o‘qish** («1 250 000» → «bir million ikki yuz ellik ming») | TTS raqamlarni noto‘g‘ri o‘qishi mumkin; summalarni eshitish orqali tekshirish qulay.                            | P2  |
| 1.5 | **Ovozli javob tezligi va ovoz tanlash** (erkak/ayol, tezlik)                          | Ba’zi foydalanuvchilar tez, ba’zilari sekin gapirishni afzal ko‘radi.                                            | P2  |
| 1.6 | **«Tasdiqlash» uchun ikki bosqichli ovoz** (muhim amallar: o‘chirish, dostup)          | Xato eshitish natijasida tasodifiy o‘chirishni oldini oladi: «tasdiqlayman» + «ha, o‘chir» kabi qo‘shimcha so‘z. | P1  |

## 2. Amallar (write) qamrovi

| #   | Taklif                                                                 | Maqsad                                                                     | P   |
| --- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------- | --- |
| 2.1 | **To‘lov qabul qilish** (`write.payment`)                              | Kassir/menedzer eng ko‘p bajaradigan amal — hozir faqat ko‘rish mumkin.    | P0  |
| 2.2 | **Ombor hujjati** (prixod/rasxod qoralamasi) — tasdiqlash bilan        | Ombordagi harakatlar Excel’da yuritilishini kamaytiradi.                   | P1  |
| 2.3 | **Mijozga konsignatsiya biriktirish**                                  | Agentning kundalik ishi; hozir qo‘lda.                                     | P1  |
| 2.4 | **Bonus qoidasini nusxalash/arxivdan qaytarish**                       | Mavsumiy qoidalar tez-tez qayta ishlatiladi.                               | P1  |
| 2.5 | **Ommaviy (bulk) amallar** — «10 ta agentga bir xil ruxsat»            | Dostup sozlashda ko‘p vaqt ketadi; `access/users-bulk-patch` endpoint bor. | P1  |
| 2.6 | **Vazifa biriktirishni qayta tayinlash** («vazifani Dilnozaga o‘tkaz») | Ta’til/kasallik holatida topshiriqlar osilib qolmaydi.                     | P1  |
| 2.7 | **Amalni qaytarish (undo, 5 daqiqa)** — teskari amal bilan             | Xato tasdiqlashdan keyin ham tuzatish imkoni (audit saqlanadi).            | P2  |

## 3. Javob sifati va ma’lumot

| #   | Taklif                                                                                                                        | Maqsad                                                            | P   |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --- |
| 3.1 | **Javob mazmunini ham uch tilga tarjima qilish** (hozir boshqaruv/tasdiqlash tarjima qilinadi, jadval sarlavhalari o‘zbekcha) | Rus/ingliz tilida ishlaydigan xodimlar uchun to‘liq qulaylik.     | P1  |
| 3.2 | **Solishtirma javoblar** («bu oy vs o‘tgan oy») avtomatik delta bilan                                                         | Qaror uchun mutlaq raqam emas, dinamika muhim.                    | P0  |
| 3.3 | **Prognoz/trend izohi** (oddiy chiziqli trend, mavsumiylik)                                                                   | «Keyingi hafta qancha sotamiz?» degan savolga ehtiyotkor baho.    | P2  |
| 3.4 | **Anomaliya ogohlantirish** («qarz odatdagidan 2× oshdi»)                                                                     | Muammoni foydalanuvchi so‘ramasidan oldin ko‘rsatish.             | P1  |
| 3.5 | **Jadval ustunlarini tanlash** («faqat qarz va telefon»)                                                                      | Ekranda keraksiz ma’lumot kamayadi, telefonda o‘qish osonlashadi. | P2  |
| 3.6 | **RAG / bilim bazasi** (yo‘riqnomalar, FAQ)                                                                                   | «Yangi agentni qanday qo‘shaman?» — tizim yo‘riqnomasidan javob.  | P2  |
| 3.7 | **Javobni ulashish** (havola/PDF)                                                                                             | Rahbarga hisobotni tez yuborish.                                  | P2  |

## 4. Ishonch, xavfsizlik, audit

| #    | Taklif                                                                                                      | Maqsad                                                                                                          | P   |
| ---- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --- |
| 4.1  | **Amal tarixi sahifasi** (`/assistant/history`): kim, qachon, qaysi tokenni tasdiqladi                      | Audit talablarini qondirish; nizoli holatlarda dalil.                                                           | P1  |
| 4.2  | **Ikki kishilik tasdiqlash** (katta summa/o‘chirish uchun)                                                  | Moliyaviy suiiste’mollikning oldini oladi.                                                                      | P2  |
| 4.3  | **Tasdiqlash kartasida «nima o‘zgaradi» diff** (eski → yangi)                                               | Foydalanuvchi nimani tasdiqlayotganini aniq ko‘radi.                                                            | P0  |
| 4.4  | **Ovozli buyruqlar uchun alohida rate-limit**                                                               | Tasodifiy fon shovqini bilan spam bo‘lishining oldini oladi.                                                    | P1  |
| 4.5  | **Maxfiy maydonlarni ovozda o‘qimaslik** (telefon, parol, PINFL)                                            | TTS orqali atrofdagilar eshitmasligi kerak.                                                                     | P1  |
| 4.6  | **Ruxsat o‘zgarganda bildirishnoma** (kim kimga nima berdi)                                                 | Dostup o‘zgarishlari kuzatiladi.                                                                                | P1  |
| 4.7  | **Kunlik shaxsiy chegara (kvota)** — savol/amal/ovoz/eksport turlari bo‘yicha, rolga qarab                  | Xarajat va DB yuklamasi prognoz qilinadi; bitta foydalanuvchi jamoaga ta’sir qilmaydi. **Bajarildi (2026-12).** | P0  |
| 4.8  | **Akkauntga bog‘langan foydalanish tarixi** (`GET /ai/history`)                                             | «Kim buyurdi / kim tasdiqladi» doim ma’lum. **Bajarildi (2026-12).**                                            | P0  |
| 4.9  | **To‘liq tasdiqlash jurnali** (preview → confirm → natija)                                                  | Nizoli holatda dalil; o‘chirilmaydi. **Bajarildi (2026-12).**                                                   | P0  |
| 4.10 | **Tenant darajasida chegaralarni sozlash** («Sozlamalar → AI yordamchi») + `assistant.history.view` ruxsati | Admin kodga tegmasdan chegarani o‘zgartiradi; jamoani ko‘rish huquqi alohida beriladi. **Bajarildi (2026-12).** | P0  |

## 5. UX va ko‘rinish

| #   | Taklif                                                                             | Maqsad                                          | P   |
| --- | ---------------------------------------------------------------------------------- | ----------------------------------------------- | --- |
| 5.1 | **Suhbatni saqlash va qidirish** (hozir xotirada)                                  | Kun oxirida «kechagi hisobotni» topish.         | P0  |
| 5.2 | **Sevimli so‘rovlar / tez tugmalar** (foydalanuvchi o‘zi saqlaydi)                 | Har kuni bir xil savol beriladi — bir bosishda. | P1  |
| 5.3 | **Kartochkadan to‘g‘ridan-to‘g‘ri o‘tish** (javobdagi ID → buyurtma/mijoz kartasi) | «Topdim» dan «ochdim» gacha bir qadam.          | P1  |
| 5.4 | **Mobil ilova ekrani** (`mobile/`)                                                 | Agentlar asosan telefonda ishlaydi.             | P1  |
| 5.5 | **Ovozli rejim uchun «katta tugma» rejimi**                                        | Qo‘lqop bilan/omborda ishlash uchun.            | P2  |
| 5.6 | **Javobni «chop etish» ko‘rinishi** (A4)                                           | Rahbarga qog‘ozda berish uchun.                 | P2  |

## 6. Ishlash va ekspluatatsiya

| #   | Taklif                                                                   | Maqsad                                                    | P   |
| --- | ------------------------------------------------------------------------ | --------------------------------------------------------- | --- |
| 6.1 | **Javob keshi** (bir xil savol + davr → 30 s kesh)                       | Dashboard’da takroriy savollar DB’ni ortiqcha yuklamaydi. | P1  |
| 6.2 | **Tool natijalarini parallellashtirish**                                 | «Umumiy holat» kabi ko‘p tool’li javoblar tezroq.         | P2  |
| 6.3 | **Metrika: savol → tool → xato foizi**                                   | Qaysi intent ko‘p ishlamayotganini ko‘rish.               | P1  |
| 6.4 | **LLM provayder failover monitoringi** (hozir failover bor, ko‘rinmaydi) | Kalit tugaganda jimgina rules’ga tushishini bilish.       | P2  |

---

## 7. Boshqaruv (governance) — keyingi qadamlar

| #   | Taklif                                                                                     | Maqsad                                                                | P   |
| --- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | --- |
| 7.1 | **Oylik/plan bo‘yicha kvota** (kunlikdan tashqari) — tarif bilan bog‘lash                  | To‘lov rejasi bilan AI sarfi uzviy bog‘lanadi.                        | P1  |
| 7.2 | **Kvotani ko‘tarish so‘rovi** (foydalanuvchi → admin tasdig‘i, audit bilan)                | Admin qo‘lda env o‘zgartirmaydi; tarix saqlanadi.                     | P1  |
| 7.3 | **Suhbat tarixini DB’da saqlash** (`ai_conversations`) — sahifalash, qidiruv               | Hozir tarix audit yozuvlaridan yasaladi; to‘liq matn + qidiruv kerak. | P0  |
| 7.4 | **Tarixni eksport qilish** (o‘z tarixim — xlsx)                                            | Hodim o‘z hisobotini rahbarga beradi.                                 | P2  |
| 7.5 | **Anomaliya ogohlantirishi** (bir akkauntda keskin ko‘p savol / tungi faollik)             | Akkaunt o‘g‘irlanishini erta aniqlash.                                | P1  |
| 7.6 | **Ikki kishilik tasdiqlash** (4.2) bilan birga — katta summa o‘zgarishida ikkinchi akkaunt | Moliyaviy suiiste’mollikning oldini oladi.                            | P2  |
| 7.7 | **Kvota holatini dashboard’da** (jamoa bo‘yicha sarf, top foydalanuvchilar)                | Rahbar jamoaning AI sarfini ko‘radi.                                  | P2  |

---

## Eng avval qilinadigan 5 ta (P0)

1. **4.3** — tasdiqlash kartasida eski → yangi diff.
2. **2.1** — `write.payment` (to‘lov qabul qilish).
3. **3.2** — solishtirma javoblar (oy/oy, agent/agent).
4. **5.1** — suhbat tarixini saqlash va qidirish.
5. **2.5** — dostup uchun ommaviy amallar.

> Har bir P0 band alohida PR sifatida, preview → confirm qoidasi buzilmagan
> holda qo‘shiladi. Yangi tool faqat registr orqali, `preview` bilan.
