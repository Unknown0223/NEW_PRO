# AI yordamchi — boshqaruv qoidalari (oddiy tilda)

Bu hujjat **texnik bo‘lmagan** tilda yozilgan: har bir xodim va rahbar
yordamchidan qanday foydalanish, nima ko‘rinishi va qanday chegaralar
borligini tushunishi uchun. Kod haqida: `docs/AI_ASSISTANT_ARCHITECTURE.md`.

---

## 1. Asosiy qoidalar

1. **Har kim o‘z akkaunti bilan ishlaydi.** Yordamchi so‘rovni bajarishda
   aynan shu odamning ruxsatlarini tekshiradi. Boshqa xodimning nomidan
   savol berish yoki tasdiqlash mumkin emas.
2. **Hamma narsa yozib qo‘yiladi.** Savol, tasdiqlash, eksport va rad
   etilgan urinishlar tarixga tushadi: kim, qachon, nima so‘radi.
3. **Har bir akkaunt uchun alohida chegara.** Chegara reja (tarif) va rolga
   qarab belgilanadi; admin xohlasa xodimga alohida chegara qo‘yishi mumkin.
4. **Yordamchi o‘zi hech narsani o‘chirmaydi.** O‘chirish so‘rovi rad
   etiladi — faqat ko‘rish, hisobot va ehtiyotkor o‘zgartirish.
5. **Muhim o‘zgarish tasdiqlanadi.** Tasdiqlash kartasida eski va yangi
   qiymat ko‘rsatiladi; ayrim amallar uchun **ikki kishi** kerak.

---

## 2. Chegaralar qanday ishlaydi

Kunlik chegara to‘rt turga bo‘linadi:

| Tur | Nima hisoblanadi | Standart |
| --- | ---------------- | -------- |
| Savollar | har bir savol | 300 (admin uchun ko‘proq) |
| Tasdiqlangan amallar | bajarilgan o‘zgartirish | 60 |
| Ovozli buyruqlar | mikrofon orqali savol | 200 |
| Eksportlar | Excel/CSV yuklab olish | 40 |

Hisoblash tartibi:

```
chegara = (sozlamadagi qiymat yoki standart) × rol × tarif
```

- **Rol:** `admin` — ×30, `operator/supervisor/manager` — ×2,
  `agent/ekspeditor/skladchik` — ×0,5, qolganlar — ×1.
- **Tarif:** `basic` — ×1, `standard` — ×2, `premium` — ×4, `enterprise` — ×8.
- **Oylik chegara:** sozlamada alohida ko‘rsatilmasa, kunlik × 30.

**Misol (Uzbekistan sharoitida).** «Chilonzor savdo» MChJ tarifi `premium`,
operator Laziza opa: kuniga `300 × 2 × 4 = 2400` savol, oyiga `72 000`.
Agent Aziz aka: `300 × 0,5 × 4 = 600` savol, oyiga `18 000`.

Hisob har kuni **00:00 (Toshkent)** da yangilanadi, oylik hisob esa har oy
boshida. Kun davomida 80% ga yetsa, yordamchi javob oxirida eslatadi:
«Kunlik chegara yaqin: 240/300 ta savol. Yana 60 ta qoldi».

---

## 3. Chegara yetmasa nima qilish kerak

1. Yordamchi panelidagi **«Chegara ko‘tarish»** tugmasini bosing.
2. Yangi kunlik chegara kiriting (masalan, 600) va yuboring.
3. So‘rov administratorning **Sozlamalar → AI jurnali → Chegara so‘rovlari**
   bo‘limida chiqadi.
4. Admin tasdiqlasa, xodimga 30 kunga shaxsiy chegara yoziladi; rad etilsa,
   sabab tarixda qoladi.

Bir vaqtda faqat bitta kutilayotgan so‘rov bo‘lishi mumkin — ikkinchi so‘rov
yuborilmaydi (tizim «Sizda allaqachon kutilayotgan so‘rov bor» deb javob
beradi).

---

## 4. Ikki kishilik tasdiqlash

Quyidagi amallar uchun **ikki xil xodim** kerak:

- narxni o‘zgartirish (`write.set_price`);
- xodimning roli yoki holatini o‘zgartirish (`write.update_employee`);
- tizim sozlamalarini o‘zgartirish (`write.update_settings`).

Tartib:

1. Birinchi xodim kartada «Tasdiqlash» ni bosadi — tizim «Ikkinchi
   tasdiqlovchi kerak» deb javob beradi va birinchi rozilikni yozib qo‘yadi.
2. Ikkinchi xodim shu kartadagi havola orqali tasdiqlaydi — amal bajariladi,
   tarixda ikkala ism ham qoladi.
3. Bir kishi ikki marta tasdiqlay olmaydi — «Boshqa rahbarga yuboring».

**Misol.** «Buxoro optom» da narxni tushirish kerak. Operator Dilnoza opa
tasdiqladi (1-rozilik), keyin menejer Sardor aka tasdiqladi — narx o‘zgardi,
tarixda: «Dilnoza → birinchi rozilik, Sardor → bajarildi».

---

## 5. Jurnal: kim nimani ko‘radi

| Kim | Nimani ko‘radi |
| --- | -------------- |
| Oddiy xodim | faqat **o‘z** savollari va o‘z tarixini (Excel’ga chiqaradi) |
| `assistant.history.view` ruxsatli rahbar | **butun jamoa** jurnalini, jamoa sarfini, anomaliyalarni |
| Admin | yuqoridagilarga qo‘shimcha: chegara so‘rovlarini tasdiqlash, chegaralarni sozlash |

Jurnalda har yozuv: vaqt, kim, amal turi («Savol», «Tasdiqlandi», «Eksport»,
«Ruxsat yo‘q»), savol matni (qisqartirilgan) va qatorlar soni ko‘rinadi.

**Qidirish va filtr.** Amal turi, sana oralig‘i va matn bo‘yicha filtrlanadi:
masalan, «o‘tgan hafta qaysi xodim narx bo‘yicha savol bergan?» —
`Amal: Savol`, `Sanadan: 14.12.2026`, `Matn: narx`.

---

## 6. Ogohlantirishlar (anomaliya)

Jurnal quyidagi holatlarni o‘zi belgilaydi:

- **Bir soatda 20+ so‘rov** bir xodimdan — «birdan ko‘p»;
- **Tunda (22:00–06:00) 5+ so‘rov** — ish vaqtidan tashqari faollik.

Bunday holat jurnal yuqorisida sariq ogohlantirish bilan chiqadi. Bu
ayblov emas — tekshirish uchun signal (masalan, parol boshqasiga berilgan
bo‘lishi mumkin).

---

## 7. Suhbatlar va sevimli so‘rovlar

- **Suhbatlar saqlanadi.** Sahifani yangilasangiz ham suhbat yo‘qolmaydi —
  chap panelda «Bugun / Kecha / Oldingi» bo‘yicha turadi.
- Suhbatni o‘chirsangiz, u ro‘yxatdan yo‘qoladi, lekin audit yozuvlari
  qoladi (tarix o‘chirilmaydi).
- **Sevimli so‘rovlar:** tez-tez beradigan savolingizni «Oxirgi savolni
  saqlash» bilan yulduzchaga qo‘shing — keyingi safar bir bosishda yuboriladi.
  Ro‘yxat shaxsiy, 30 tadan oshmaydi.

---

## 8. Javobni chop etish (A4)

Suhbat yuqorisidagi **«Chop etish»** tugmasi A4 varaqqa chiqaradi: yon
panellar, tugmalar va kiritish maydoni chiqmaydi, faqat savol-javob va
jadvallar qoladi. Jadvallar sahifa chetidan chiqmaydi.

---

## 9. Kesh (nima uchun javob bir xil)

Bir xil savol bir xil davr uchun 5 daqiqa ichida qayta berilsa, tizim
tayyor javobni qaytaradi — tez va serverga yuk kam. Kesh faqat **o‘qish**
savollari uchun; amal tasdiqlangach kesh tozalanadi, shuning uchun eski
raqam ko‘rinmaydi.

---

## 10. Ko‘rsatkichlar (texnik xizmat uchun)

`/metrics` da quyidagilar bor:

- `salec_ai_requests_total{kind,status}` — savol/tasdiq soni;
- `salec_ai_request_duration_seconds{kind}` — javob vaqti;
- `salec_ai_quota_denied_total{kind,period}` — chegaraga urilishlar;
- `salec_ai_quota_used{kind,period}` — oxirgi sarf.

Bu raqamlar Grafana’da panelga qo‘yiladi: kunlik savol soni, o‘rtacha javob
vaqti, qaysi turda ko‘proq rad etish bor.

---

## 11. Tez-tez so‘raladigan savollar

**Savol:** Chegara tugadi, ish to‘xtab qoldimi?
**Javob:** Yo‘q. Boshqa xodimlar o‘z chegarasida ishlaydi; sizga ertaga
00:00 da yangilanadi yoki admin so‘rovni tasdiqlasa darhol.

**Savol:** Nega mening savolim «Ruxsat yo‘q» deb qaytdi?
**Javob:** Savol sizda yo‘q ruxsatga tegishli (masalan, moliya). Jurnalda
sabab yozilgan; rahbardan ruxsat so‘rang.

**Savol:** Ikki kishi tasdiqlashi shartmi, har doim?
**Javob:** Yo‘q — faqat narx, rol va sozlama o‘zgarishida.

**Savol:** Mening suhbatlarimni boshqa xodim ko‘radimi?
**Javob:** Yo‘q. Rahbar faqat jurnalni (savol matni, amal turi) ko‘radi,
suhbatning to‘liq matni sizda qoladi.

**Savol:** Excel eksportda nima bor?
**Javob:** Vaqt, kim, amal turi, savol yoki tool nomi, qatorlar soni —
joriy filtrlarga mos ravishda (eng ko‘pi 5000 qator).
