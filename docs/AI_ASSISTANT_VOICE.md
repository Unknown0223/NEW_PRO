# SALEC AI Yordamchi — ovoz, diagramma va aqlli javoblar

> **Holat:** ✅ Kod yozildi va testlar bilan qoplandi
> **Oxirgi yangilanish:** 2026-12-21
> **Bog‘liq hujjatlar:** [AI_ASSISTANT_ARCHITECTURE.md](AI_ASSISTANT_ARCHITECTURE.md), [AI_ASSISTANT_CAPABILITIES.md](AI_ASSISTANT_CAPABILITIES.md)

Bu qo‘llanma yordamchining **ovozli rejimi**, **diagrammalari**, **aniq faktlari**
va **aniqlashtiruvchi savollari** bo‘yicha to‘liq yo‘riqnoma. Unda tizimni
kundalik ishda qanday ishlatish, qanday buyruqlar borligi va yangi imkoniyatni
qanday kengaytirish yozilgan.

---

## 1. Nima qo‘shildi

| Imkoniyat | Tavsif | Qayerda |
| --------- | ------ | ------- |
| **Ovozli buyruq** | Mikrofon orqali savol; matn `POST /ai/voice` ga yuboriladi | `frontend/components/assistant/voice/`, `backend/src/modules/ai/ai.voice.ts` |
| **Nom bilan aktivlashish** | «Salec», «Sales Arena», «Salek» va h.k. uyg‘otish so‘zlari; nomni o‘zgartirish mumkin | `use-voice-assistant.ts`, `voice-bar.tsx` |
| **Javobni ovoz bilan o‘qish** | Har bir javobda «Ovoz bilan o‘qish»; avtomatik o‘qish rejimi | `assistant-message.tsx` |
| **Diagrammalar** | Jadvaldan avtomatik `bar / line / area / pie / donut` | `backend/src/modules/ai/ai.charts.ts`, `frontend/components/assistant/charts/answer-chart.tsx` |
| **Aniq faktlar (KPI)** | Jami, eng yuqori, o‘rtacha, ulush, davr o‘zgarishi | `backend/src/modules/ai/ai.insights.ts` |
| **Aniqlashtiruvchi savollar** | Noaniq savolda 3–4 variantli tanlov | `backend/src/modules/ai/ai.followups.ts`, `answer-insights.tsx` |
| **Keyingi qadamlar** | Har javob ostida tayyor savollar (drilldown, eksport, amal) | `ai.followups.ts` |
| **Ovoz uchun matn** | `answer.speech` — TTS uchun tozalangan, qisqa matn | `backend/src/modules/ai/ai.enrich.ts` |

Barcha yangi maydonlar **ixtiyoriy**: eski frontend yoki mobil ilova javobni
avvalgidek o‘qiy oladi (orqaga moslik saqlangan).

---

## 2. Tez boshlash

1. AI Yordamchi sahifasini oching (`/assistant`).
2. Composer ustidagi **mikrofon** tugmasini bosing (yoki composer ichidagi «Ovoz»).
3. Brauzer mikrofon ruxsatini so‘raydi — **Ruxsat berish**.
4. «**Salec, bugun savdo qancha?**» deb ayting.
5. Javob ekranda jadval + diagramma + faktlar bilan chiqadi va ovoz bilan o‘qiladi.

> **Muhim:** mikrofon faqat **HTTPS** yoki `localhost` da ishlaydi. Production
> domen (`salesarena.sale`) HTTPS bo‘lsa — muammo yo‘q.

---

## 3. Ovozli rejim

### 3.1. Holatlar

| Holat | Panelda ko‘rinishi | Ma’nosi |
| ----- | ------------------ | ------- |
| `idle` | «Ovozli rejim o‘chirilgan» | Mikrofon o‘chiq |
| `wake` | «Tinglayapman — «salec» deb chaqiring» | Fon rejimida nom kutilmoqda |
| `command` | «Buyruq kutilmoqda…» | Nom aytildi, 10 sekund ichida buyruq kutiladi |
| `speaking` | «Javob o‘qilmoqda…» | TTS ishlayapti |

### 3.2. Uyg‘otish so‘zi (wake word)

Standart so‘zlar: `salec`, `salek`, `sales`, `salec ai`, `sales arena`,
`салек`, `сэлек`, `сейлек`, `селек`, `салес`, `сейлс арена`.

- Bitta harf xatosi kechiriladi (`salecc`, `salek`) — ASR xatolari uchun.
- Panelda **«Nom:»** maydoniga o‘z nomingizni yozishingiz mumkin
  (masalan `hisobchi`, `rahbar`). Sozlama brauzerda saqlanadi.
- Nomni **o‘chirish** uchun «Nom bilan» tugmachasini o‘chiring — unda har qanday
  gap buyruq sifatida qabul qilinadi (ehtiyotkorlik bilan ishlating).

### 3.3. Boshqaruv buyruqlari

| Nima deysiz | Natija |
| ----------- | ------ |
| «To‘xta», «Bas», «Стоп» | Ovozli o‘qish to‘xtaydi |
| «Takrorla», «Qaytar», «Повтори» | Oxirgi javob qayta o‘qiladi |
| «Bekor qil», «Отмена», «No» | Ovozli o‘qish to‘xtaydi; ochiq tasdiqlash bo‘lsa — amal ham bekor qilinadi |
| «Yangi suhbat», «Новый чат» | Yangi suhbat ochiladi |
| «Yordam», «Помощь» | Yordamchi imkoniyatlari ro‘yxati |
| «Tasdiqlayman», «Ha», «Подтверждаю», «Yes» | Ochiq amalni bajaradi (token bilan) va natijani ovoz bilan aytadi |

Bu buyruqlarning aksari **serverga yuborilmaydi** — brauzerda darhol bajariladi
(tez va xavfsiz). Faqat tasdiqlash ochiq amal tokenini serverga yuboradi.
Boshqa har qanday gap serverga matn sifatida ketadi.

### 3.4. Til, aniqlash va ovoz

**Til aniqlash.** Brauzer ASR tili berilmasa yoki matn yozib kiritilsa, tizim
matn tilini o‘zi aniqlaydi (`ai.language.ts`, `voice-utils.ts`):

| Matn | Aniqlanadi |
| ---- | ---------- |
| «Bugun savdo qancha?» | `uz` |
| «Бугун савдо қанча?» (o‘zbek kirillchasi) | `uz` (ў/қ/ғ/ҳ bo‘yicha) |
| «Сколько продаж сегодня?» | `ru` |
| «show today sales report» | `en` |

Nima tarjima qilinadi: **boshqaruv javoblari, tasdiqlash so‘rovi, natija
xabari, ovozli matn**. Jadval sarlavhalari va maydon nomlari hozircha
o‘zbekcha — bu cheklov `docs/AI_ASSISTANT_PROPOSALS.md` (3.1) da.

**Javob modalligi (muhim qoida):**

| So‘rov | Javob |
| ------ | ----- |
| Yozib yuborilgan | Faqat matn (ovoz faqat «O‘qish» yoqilgan bo‘lsa) |
| Ovoz bilan aytilgan | Matn **va** ovoz (avtomatik o‘qiladi) |
| Ovozli tasdiqlash | Natija matni + ovozli tasdiq («Bajarildi: …») |



- Til tanlagichi: **O‘zbekcha / Русский / English** (`uz-UZ`, `ru-RU`, `en-US`).
- TTS brauzerdagi mavjud ovozlardan tilga mosini tanlaydi
  (Google / Microsoft / Natural ovozlari ustuvor).
- Agar o‘zbek ovozi o‘rnatilmagan bo‘lsa, brauzer standart ovozda o‘qiydi —
  matn baribir to‘g‘ri.
- Sozlamalar (`Nom bilan`, `O‘qish`, til, nom) `localStorage` da saqlanadi:
  keyingi kirishda tiklanadi.

### 3.5. Tasdiqlash — ovoz bilan ham, tugma bilan ham

Har qanday o‘zgartirish (yaratish, tahrirlash, bloklash, o‘chirish) ikki
bosqichda bajariladi:

```
1) «Vazifa ber: omborni tekshir, kimga aziz»
   → preview kartasi: nima o‘zgaradi, 5 daqiqalik token
   → ovoz: «Diqqat: bu o‘zgartirish hali saqlanmadi. Tasdiqlash uchun
     “tasdiqlayman” deng yoki ekrandagi tugmani bosing.»

2) «Tasdiqlayman» (yoki tugma)
   → token bir martalik, HMAC, 300 s
   → natija: jadval + faktlar + «Bajarildi: …» ovoz bilan
```

- **Bekor qilish:** «Bekor qil» / «Yo‘q» / «Cancel» → token ishlatilmaydi,
  hech narsa saqlanmaydi.
- **Ovoz barida holat:** «Tasdiqlash kutilmoqda — “tasdiqlayman” yoki “bekor
  qil” deng».
- **Xavfsizlik:** token foydalanuvchi `sub` + tenant + payload hash’iga
  bog‘langan; boshqa odam ocholmaydi, ikkinchi marta ishlatilmaydi.

### 3.6. Maxfiylik

- **Audio SalesArena serveriga yuborilmaydi.** Brauzer nutqni matnga aylantiradi
  va faqat matn yuboriladi.
- Brauzer o‘zining ASR xizmatidan foydalanishi mumkin (Chrome’da Google) —
  bu brauzer siyosati, tizimga aloqasi yo‘q.
- Barcha buyruqlar avvalgi qoidalar bilan bir xil tekshiriladi: tenant, RBAC va
  audit. Ovoz hech qanday ruxsatni chetlab o‘tmaydi.

---

### 3.7. Frontend modul xaritasi

| Fayl | Vazifa |
| ---- | ------ |
| `voice/voice-utils.ts` | sof mantiq: wake/control aniqlash, matnni bo‘laklash, ovoz tanlash |
| `voice/voice-runtime.ts` | `SpeechRecognition` aniqlash va yaratish, TTS qo‘llab-quvvatlanishi, `localStorage` (`salec.ai.voice.v1`) |
| `voice/voice-speech.ts` | bo‘laklab o‘qish (chunk) + bekor qilish tokeni |
| `voice/voice-command-pipeline.ts` | holat mashinasi: wake → 10 s buyruq oynasi → savol; band/o‘qiyotganda matnni tashlab yuborish |
| `voice/use-voice-assistant.ts` | React state: mikrofon hayotiy sikli, avto-qayta ishga tushish, sozlamalar |
| `voice/voice-bar.tsx` | mikrofon, holat, tillar, wake so‘zi inputi |
| `charts/answer-chart.tsx` | `recharts` diagramma (bar/line/pie) |
| `answer-insights.tsx` | KPI kartochkalar, keyingi savollar, clarify variantlari |

Echo himoyasi: TTS gapirayotganda ASR natijasi **qabul qilinmaydi**, chat band
bo‘lganda ham. Auto-o‘qish faqat `busy: true → false` o‘tishida, bir javob bir
marta o‘qiladi (suhbatni almashtirganda qayta o‘qilmaydi).

---

## 4. Buyruqlar katalogi

Quyida ovozda aytish mumkin bo‘lgan tayyor buyruqlar. Har biri mos intentga
(`ai.intent.ts`) tushadi va faqat ruxsat etilgan tool’larni chaqiradi.

### 4.1. Savdo

| Ayting | Intent | Natija |
| ------ | ------ | ------ |
| «Bugun savdo qancha bo‘ldi?» | `sales.summary` | Yakun + kunlik dinamika |
| «Kecha savdo qancha?» | `sales.summary` | Kecha yakuni |
| «Shu oy savdo va top agentlar» | `sales.summary` | Yakun + trend |
| «Savdo agentlar bo‘yicha» | `sales.by_agent` | Jadval + diagramma |
| «Eng ko‘p sotilgan mahsulotlar» | `sales.by_product` | Top mahsulotlar |
| «Eng katta mijozlar» | `sales.by_client` | Mijozlar kesimi |
| «Oxirgi 30 kun dinamikasi» | `sales.trend` | Area grafik |
| «Diаграмма bilan ko‘rsat» | `sales.trend` | Grafik |

### 4.2. Moliya

| Ayting | Intent |
| ------ | ------ |
| «Qarzdorlar ro‘yxati» | `finance.receivables` |
| «Qarzdorlar Excelda» | `finance.receivables` + eksport |
| «Eng katta qarzdorlar» | `finance.receivables` |
| «Kassa oqimi hisoboti» | `finance.cashflow` |
| «Kassalarda qancha pul bor?» | `finance.cash_desks` |
| «Rasxodlar shu oy» | `finance.expenses` |
| «Foyda va zarar» | `finance.pnl` |
| «Oxirgi 7 kun to‘lovlar» | `payments.list` |
| «Bugungi to‘lovlar» | `payments.list` |

### 4.3. Operatsiya

| Ayting | Intent |
| ------ | ------ |
| «Ombordagi qoldiq» | `stock.balances` |
| «Ombor aylanishi» | `inventory.turnover` |
| «Narx matritsasi» | `price.matrix` |
| «Bugungi buyurtmalar» | `orders.list` |
| «Kutilmoqda holatidagi buyurtmalar» | `orders.list` (status) |
| «Buyurtma 123 tafsilotlari» | `orders.detail` |
| «Vozvratlar ro‘yxati» | `returns.list` |
| «Konsignatsiya qarzlari» | `consignment.list` |
| «Agentlar ro‘yxati» | `staff.list` |
| «Vazifalar ro‘yxati» | `tasks.list` |
| «Ish haqi shu oy» | `payroll.list` |
| «Tabel shu oy» | `tabel.list` |
| «KPI plan-rasto» | `kpi.plan` |

### 4.4. Amallar (tasdiqlash bilan)

Ovozli yozish amallari ham xavfsiz: avval **preview**, keyin tasdiqlash.

| Ayting | Tool | Talab |
| ------ | ---- | ----- |
| «SKU-001 narxini yuz ellik ming qil» | `write.set_price` | `settings.tsena.update` |
| «Yangi agent qo‘sh: Aziz, login aziz, parol parol12345» | `write.create_employee` | `staff.agent.create` |
| «Mijoz kredit limitini 5 million qil» | `write.update_client` | `clients.klient.update` |
| «Vazifa ber: omborni tekshir, kimga aziz» | `write.create_task` | `staff.zadachi_spisok.create` |
| «Buyurtma 100 holatini tasdiqlandi qil» | `write.order_status` | `orders.zakaz.update` |
| «Vazifa 12 ni bekor qil» | `write.cancel_task` | `staff.zadachi_spisok.delete` |
| «Azizga ombor ruxsatini ber» | `write.update_access` | `access.manage` |
| «Azizni blokla» (dostupda) | `write.update_access` | `access.manage` |
| «Bonus 5 qoidasini o‘chir» | `write.delete_bonus_rule` | bonus qoidasi huquqi |
| «Bonus qoidasini to‘xtat» | `write.bonus_rule_active` | bonus qoidasi huquqi |
| «Dostup ro‘yxati» (o‘qish) | `access.users` | admin / `access.manage` |
| «Bonus qoidalari» (o‘qish) | `bonus.rules` | — |

> Sonlarni so‘z bilan aytsangiz ham bo‘ladi: «yuz ellik ming» → `150000`,
> «bir million ikki yuz ming» → `1200000`, «1,5 million» → `1500000`.

**Ism → ID avtomatik.** «kimga aziz», «Azizga ruxsat ber» kabi buyruqlarda
xodim ID’si noma’lum bo‘ladi. Yordamchi o‘qish tool’i orqali qidiradi:
bitta mos kelsa — davom etadi, bir nechta bo‘lsa — variantlar jadvali va
aniqlashtirish ko‘rsatiladi (`ai.write.resolve.ts`).

**Javob ostidagi havolalar.** Amal bajarilgach javob «Vazifalar sahifasida
ochish», «Dostup bo‘limini ochish», «Bonus qoidalarini ochish» kabi havolalar
bilan qaytadi (`ai.links.ts`) — natijani darhol joyida ko‘rish mumkin.

---

## 5. Diagrammalar (avtomatik)

Backend har bir jadvaldan diagramma spetsifikatsiyasini yasaydi
(`ai.charts.ts`), frontend `recharts` bilan chizadi.

### 5.1. Tur qanday tanlanadi

| Shart | Tur |
| ----- | --- |
| X o‘qi sanalar (60%+ qator) va 6+ qator | `area` (dinamika) |
| Sarlavhada «dinamika / trend / kunlik / график» | `area` |
| Bitta son ustuni, 2–8 qator, sarlavhada «kategoriya / mahsulot / agent / mijoz» | `donut` |
| Boshqa holatlar | `bar` |

- Ko‘pi bilan **2 ta** diagramma (chat preview uchun).
- 12 tadan ortiq nuqta olinmaydi (o‘qilishi uchun).
- `Imkoniyatlar` jadvali hech qachon chizilmaydi.
- Pul ustunlari avtomatik `so‘m` formatida, qolganlari oddiy son.

### 5.2. Qiymat formati

| Kirish | Natija |
| ------ | ------ |
| `1 250 000 so'm` | `1250000` (+ `so'm` formati) |
| `12,5` | `12.5` |
| `—`, `Ha` | o‘tkazib yuboriladi |

---

## 6. Aniq faktlar (KPI kartochkalar)

Har bir jadval uchun 2–4 ta fakt:

| Fakt | Hisoblash |
| ---- | --------- |
| **Jami** | son ustuni yig‘indisi + yozuvlar soni |
| **Eng yuqori** | eng katta qiymat va uning ulushi (%) |
| **O‘rtacha** | o‘rtacha + eng past qiymat |
| **Davr o‘zgarishi** | sanali qatorda ikkinchi yarmi birinchisiga nisbatan (%) |

Ranglar: o‘sish — yashil, pasayish — qizil, neytral — kulrang.

**Metrik jadvallar alohida:** agar jadvalning birinchi ustuni
`Ko‘rsatkich / Показател / Metric / Parametr` bo‘lsa (masalan «Savdo: 12 mln,
Buyurtma: 340»), qiymatlarni qo‘shish ma’nosiz. Bunday jadvalda bitta fakt —
«Eng katta ko‘rsatkich» (qiymat + ulush) chiqariladi, «Jami» esa ko‘rsatilmaydi.

---

## 7. Aniqlashtiruvchi savollar va keyingi qadamlar

### 7.1. Clarify (aniqlashtirish)

Savol noaniq bo‘lsa yoki yozish amalida maydon yetishmasa:

```json
{
  "clarify": {
    "question": "Aniqlashtirish kerak: yangi narx",
    "options": [
      { "id": "masalan-yangi-narx-0", "label": "Masalan: yangi narx", "question": "SKU-001 narxini qil — 150000", "kind": "clarify" }
    ],
    "missing": ["yangi narx"]
  }
}
```

Foydalanuvchi variantni bosadi — savol to‘ldirilgan holda qayta yuboriladi.
Hech narsa o‘ylab topilmaydi: misol qiymat faqat **taklif**.

### 7.2. Follow-up (keyingi qadam)

Har javob ostida 3–5 ta tayyor savol:

- `drilldown` — «Agentlar kesimida», «Kunlik dinamika»;
- `export` — «Excelga chiqarish» (savolga `Excelda` qo‘shiladi);
- `action` — «Narxni yangilash»;
- `clarify` — umumiy yo‘nalishlar.

Ovozli rejimda 3 tadan ko‘p ko‘rsatilmaydi (ekran kichik, ovoz uzun bo‘lmasin).

---

## 8. API

### 8.1. `POST /api/:slug/ai/voice`

So‘rov:

```json
{
  "transcript": "Salec, bugun savdo qancha?",
  "lang": "uz-UZ",
  "exportFormat": "xlsx"
}
```

Javob turlari:

| `kind` | Qachon | Maydonlar |
| ------ | ------ | --------- |
| javob (`AiAnswer`) | Buyruq aniqlandi | `title`, `summary`, `groups`, `charts`, `insights`, `followUps`, `speech`, `voice` |
| `wake` | Faqat nom aytildi | `speech: "Eshitaman, buyruq bering."` |
| `empty` | Buyruq bo‘sh | `speech: "Buyruq eshitilmadi..."` |
| `control` | «to‘xta», «takrorla», ... | `control`, `speech` |

### 8.2. `GET /api/:slug/ai/voice`

```json
{
  "wakeWords": ["salec", "sales arena", "..."],
  "languages": ["uz-UZ", "ru-RU", "en-US"],
  "maxTranscript": 1200,
  "controls": ["stop", "repeat", "cancel", "new", "help", "confirm"]
}
```

### 8.3. `POST /api/:slug/ai/voice` javobi

`kind` maydoni bilan ajraladi:

| `kind` | Ma’nosi |
| ------ | ------- |
| `wake` | Faqat nom aytildi — «Eshitaman, buyruq bering» |
| `empty` | Buyruq eshitilmadi |
| `control` | Boshqaruv buyrug‘i (`stop`, `repeat`, `cancel`, `new`, `help`, `confirm`) |
| *(yo‘q)* | To‘liq `AiAnswer` (+ `voice.langCode`, `speech`) |

### 8.4. `POST /api/:slug/ai/confirm`

```json
{ "token": "<HMAC token>", "lang": "uz" }
```

- `lang` ixtiyoriy — natija ovozli matni shu tilda bo‘ladi.
- Javob ham boyitilgan `AiAnswer`: `speech`, `insights`, `followUps`, `links`
  («Vazifalar sahifasida ochish» va h.k.).
- Xatolar: `409` (token ishlatilgan), `410` (muddati o‘tgan), `403` (boshqa
  foydalanuvchi / ruxsat yo‘q).

### 8.5. `POST /api/:slug/ai/ask` (o‘zgarmagan)

Javob endi qo‘shimcha maydonlar bilan boyitiladi:

```json
{
  "title": "Savdo yakuni",
  "intent": "sales.summary",
  "summary": ["4 500 000 so‘m savdo"],
  "groups": [{ "title": "Savdo", "columns": ["Agent", "Savdo"], "rows": [["Aziz", "1 250 000"]] }],
  "charts": [
    {
      "id": "chart-0-Savdo",
      "kind": "bar",
      "title": "Savdo agentlar bo‘yicha",
      "labels": ["Aziz", "Bekzod"],
      "series": [{ "name": "Savdo", "values": [1250000, 800000] }],
      "format": "money"
    }
  ],
  "insights": [{ "label": "Jami · Savdo", "value": "4 500 000 so‘m", "tone": "neutral" }],
  "followUps": [{ "id": "a-0", "label": "Agentlar kesimida", "question": "Shu oy savdo agentlar bo‘yicha", "kind": "drilldown" }],
  "clarify": null,
  "speech": "Savdo yakuni. 4 500 000 so‘m savdo. Jami · Savdo: 4 500 000 so‘m.",
  "meta": { "tools": ["sales.summary"], "durationMs": 240, "truncated": false }
}
```

`speech` — faqat ovoz uchun; matn allaqachon tozalangan (markdown, jadval
belgilari yo‘q) va 700 belgidan oshmaydi.

---

## 9. Sozlamalar (env)

| O‘zgaruvchi | Standart | Tavsif |
| ----------- | -------- | ------ |
| `AI_VOICE_WAKE_WORDS` | `salec,sales arena,...` | Uyg‘otish so‘zlari (vergul bilan) |
| `AI_VOICE_MAX_TRANSCRIPT` | `1200` | Matnning maksimal uzunligi |
| `AI_CHAT_PREVIEW_ROWS` | `10` | Chatdagi qatorlar (undan oshsa — Excel) |
| `AI_MAX_ROWS` | `50` | Tool ichidagi maksimal qator |
| `AI_MAX_EXPORT_ROWS` | `5000` | Eksportdagi maksimal qator |
| `AI_WRITE_ENABLED` | `1` | Yozish amallarini yoqish/o‘chirish |
| `AI_TOOL_TIMEOUT_MS` | `15000` | Bitta tool uchun timeout |

---

## 10. Muammolar va yechimlar

| Muammo | Sabab | Yechim |
| ------ | ----- | ------ |
| «Mikrofon ruxsati berilmadi» | brauzer ruxsati yo‘q | Manzil qatoridagi qulf → Mikrofon → Ruxsat |
| Mikrofon umuman ishlamaydi | HTTP (HTTPS emas) | HTTPS yoki `localhost` |
| «Brauzer ovozni aniqlashni qo‘llamaydi» | Safari/Firefox cheklovi | Chrome yoki Edge |
| Nom aytdim, javob yo‘q | 10 sekund ichida buyruq aytilmadi | Nom va buyruqni birga ayting: «Salec, bugun savdo» |
| ASR nomni buzadi | talaffuz | Nomni panelda o‘zgartiring (masalan `salek`) |
| Ovoz chiqmaydi | TTS ovozi yo‘q / ovoz o‘chirilgan | «O‘qish» tugmachasi + tizim ovozi |
| Javob juda uzun aytilyapti | katta jadval | Faqat `speech` o‘qiladi; u 2–3 gapdan iborat |
| Diagramma chiqmaydi | 1 qator yoki son ustuni yo‘q | «Agentlar kesimida» kabi drilldown so‘rang |

---

## 11. Cheklovlar

- **Ovoz yozib olinmaydi va saqlanmaydi.** Faqat matn qayta ishlanadi.
- Yozish amallari baribir **tasdiqlash tokeni** talab qiladi — ovoz bilan
  «tasdiqlash» yo‘q (ataylab, xavfsizlik uchun).
- `DELETE` amallari yo‘q — yordamchi hech narsani o‘chirmaydi.
- Diagramma turi qoidalar bilan tanlanadi; murakkab pivot grafiklar uchun
  «Hisobotlar» bo‘limidan foydalaning.

---

## 12. Testlar

```bash
# backend (pure logic) — 85 test
cd backend
npx vitest run tests/ai-voice.pure.test.ts tests/ai-answer-enrich.pure.test.ts \
  tests/ai-assistant-extras.pure.test.ts

# frontend (ovoz yordamchilari + javob render) — 35 test
cd frontend
npx vitest run tests/assistant-voice-utils.test.ts tests/assistant-message-render.test.tsx
```

Qamrov: ASR normalizatsiyasi (kirill → lotin, sonlar, to‘ldiruvchilar),
uyg‘otish so‘zi, boshqaruv buyruqlari, diagramma tanlash, faktlar, follow-up,
clarify, `speech`; **til aniqlash**, **tasdiqlash/bekor qilish iboralari**,
dostup/bonus/vazifa planlari, javob havolalari. Render testi `AssistantMessage`
ni jsdom’da chizib, diagramma, KPI, clarify, keyingi savollar va sahifa
havolalari DOM’da borligini tekshiradi.

---

## 13. Kengaytirish

### 13.1. Yangi uyg‘otish so‘zi

1. `backend/src/modules/ai/ai.voice.ts` → `DEFAULT_WAKE_WORDS`.
2. `frontend/components/assistant/voice/voice-utils.ts` → `VOICE_WAKE_WORDS`.
3. Yoki env: `AI_VOICE_WAKE_WORDS="salec,hisobchi"` (backend).

### 13.2. Yangi intent

1. `ai.intent.ts` → `READ_INTENTS` yoki `WRITE_INTENTS` ga `name`, `kind`,
   `keywords` qo‘shing.
2. `ai.plan.ts` → `buildReadCalls` yoki `buildWriteDraft` da tool chaqiruvini
   yozing.
3. Tool mavjud bo‘lishi kerak (`ai.tools.*`), aks holda plan bo‘sh qoladi.

### 13.3. Yangi diagramma turi

`ai.charts.ts` → `AiChartKind` va `chooseKind`, so‘ng
`answer-chart.tsx` da yangi `recharts` komponentini qo‘shing.

### 13.4. Yangi follow-up

`ai.followups.catalog.ts` → `BY_INTENT` ga yozuv qo‘shing (mantiq
`ai.followups.ts` da qoladi; fayl ≤400 qator chegarasi uchun ajratilgan). `question` maydoni
foydalanuvchi nomidan yuboriladi — aniq va bajariladigan bo‘lsin.

---

## 14. Foydalanuvchini o‘qitish (5 daqiqalik skript)

1. **1-daqiqa:** mikrofonni yoqing, «Salec, bugun savdo qancha?» deb ayting.
2. **2-daqiqa:** javob ostidagi «Agentlar kesimida» tugmasini bosing — diagramma
   qanday o‘zgarishini ko‘rsating.
3. **3-daqiqa:** «Qarzdorlar ro‘yxati Excelda» — eksport tugmasi.
4. **4-daqiqa:** «To‘xta» / «Takrorla» buyruqlarini sinab ko‘ring.
5. **5-daqiqa:** xavfsiz amal: «SKU-001 narxini 150000 qil» → preview →
   tasdiqlash. «Ovoz hech narsani o‘zi tasdiqlamaydi» — ta’kidlang.

Shundan keyin foydalanuvchi yordamchidan mustaqil foydalanadi.
