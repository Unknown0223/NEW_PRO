# AI yordamchi: qoidalar — oddiy tilda, real misollar bilan

Bu hujjat **texnik emas**. Bu yerda yordamchi qanday ishlashi, kim nima qilgani
qayerda ko‘rinishi va kunlik chegaralar qanday ishlashi — oddiy hayotiy misollar
bilan yozilgan.

---

## Uch qoida — bir jumlada

1. **Har kim o‘z nomi bilan ishlaydi.** Yordamchidan kim savol bergani va kim
   amalni tasdiqlagani yozib qo‘yiladi.
2. **Hamma narsa yozib boriladi.** Savol, tasdiqlash, fayl yuklab olish —
   hammasi tarixda qoladi va ko‘rish mumkin.
3. **Har kimga kunlik chegara bor.** Kuniga qancha savol va amal qilish
   mumkinligi lavozimga qarab belgilangan. Tugasa — ertasi kuni 00:00 da
   yangilanadi.

---

## 1-qoida: har kim o‘z nomi bilan ishlaydi

**Misol.** Aziz (savdo agenti) yordamchidan so‘raydi:

> «Bugun mening savdom qancha?»

Tarixda shunday yozuv paydo bo‘ladi:

```
10:12  Savol        «Bugun mening savdom qancha?»   — Aziz
```

Ertasi kuni rahbar tarixni ochsa, aynan **Aziz** so‘raganini ko‘radi. Agar
Dilnoza (operator) narxni o‘zgartirishni tasdiqlasa:

```
11:05  Tasdiqlandi  narx o‘zgartirildi              — Dilnoza
```

Nega bu muhim: kompyuterni boshqasiga qoldirib ketish, «men emas, u qildi»
degan gaplar bo‘lmaydi — yozuv aniq va o‘chirilmaydi.

**Kim nimani ko‘radi:**

| Kim                                     | Nimani ko‘radi              |
| --------------------------------------- | --------------------------- |
| Oddiy xodim (agent, operator, omborchi) | Faqat **o‘z** yozuvlarini   |
| Rahbar (admin)                          | **Butun jamoa** yozuvlarini |

---

## 2-qoida: hamma narsa yozib boriladi

Yordamchi bilan qilingan har bir qadam yozuvga tushadi. Bir kunning misoli:

| Vaqt  | Nima bo‘ldi                                                      | Kim             |
| ----- | ---------------------------------------------------------------- | --------------- |
| 09:12 | «Kecha qancha sotdik?» deb so‘radi                               | Aziz            |
| 09:20 | «Narxni 12 000 ga o‘zgartir» — karta chiqdi, tasdiqladi          | Dilnoza         |
| 10:02 | Hisobotni Excel’ga yuklab oldi                                   | Sardor (rahbar) |
| 11:40 | Ombor ro‘yxatini so‘radi, ruxsat yetmadi — «ruxsat yo‘q» yozildi | Malika          |

Bu to‘rt qator kechqurun ham, bir oydan keyin ham joyida turadi. Kerak bo‘lsa
butun tarixni Excel’ga chiqarib rahbarga berish mumkin.

**Nima uchun kerak:** nizo chiqqanda «kim, qachon, nimani o‘zgartirgan?» degan
savolga bir zumda javob topiladi. Tarixni o‘chirish yoki tahrirlash yo‘q —
faqat o‘qish.

---

## 3-qoida: har kimga kunlik chegara

Chegara — har bir xodim uchun alohida, har kuni ertalab 00:00 da (Toshkent
vaqti) yangilanadi.

| Nima                   | Savdo agenti / omborchi | Operator / menejer | Rahbar (admin) |
| ---------------------- | ----------------------- | ------------------ | -------------- |
| Savol                  | 150                     | 600                | 9000           |
| Tasdiqlangan amal      | 30                      | 120                | 1800           |
| Ovozli buyruq          | 100                     | 400                | 6000           |
| Excel/CSV yuklab olish | 20                      | 80                 | 1200           |

**Misol.** Aziz kun bo‘yi 150 marta savol berdi. 151-savolda yordamchi shunday
deb javob beradi:

> «Bugungi chegara tugadi: 150 ta savol. Ertaga 00:00 da yangilanadi. Zarur
> bo‘lsa administratorga murojaat qiling.»

Va o‘ng paneldagi indikator to‘lib, qizil rangga o‘tadi: `150/150`.

**Muhim:** chegara jazo emas. Maqsad — bitta xodim butun jamoaning ishini
sekinlashtirmasligi va xarajat (har bir savol serverga va sun’iy intellektga
turadi) nazoratda bo‘lishi. Kerak bo‘lsa rahbar chegarani oshiradi.

---

## Ekranda qanday ko‘rinadi

Yordamchi sahifasining o‘ng tomonida ikkita kichik blok bor:

1. **«Kunlik chegaralar»** — to‘rtta chiziq: Savol, Tasdiqlangan amal,
   Ovozli buyruq, Eksport. Har birida «ishlatildi / umumiy» yozuvi turadi,
   masalan `42/150`. Chiziq to‘lsa — qizil bo‘ladi.
2. **«Foydalanish tarixi»** — oxirgi yozuvlar ro‘yxati: nima qilindi, qaysi
   savol, qaysi vaqt, kim. Rahbarda «Mening / Jamoa» tugmasi bor — bir bosishda
   butun jamoaning yozuvlari ko‘rinadi.

Mobil telefonda ham shu ikkita blok sahifaning pastida chiqadi.

---

## Nega shunday qilindi — uchta oddiy sabab

- **Ishonch.** Har bir amal ortida aniq odam turadi.
- **Dalil.** Nizo bo‘lsa, tarix — yozma dalil.
- **Barqarorlik.** Bitta xodim ko‘p ishlatsa ham, tizim va qolgan jamoa
  sekinlashmaydi; xarajat oldindan ma’lum.

---

## Ko‘p so‘raladigan savollar

**Chegaram tugadi, ishim shoshilinch — nima qilaman?**
Rahbarga ayting. U chegarani oshiradi yoki sizga boshqa lavozim beradi. Ertaga
00:00 da o‘zi ham yangilanadi.

**Tariximni o‘chirsam bo‘ladimi?**
Yo‘q. Tarix ataylab o‘chirilmaydi — u dalil vazifasini bajaradi. Lekin uni
ko‘rish huquqi cheklangan: oddiy xodim faqat o‘zinikini ko‘radi.

**Boshqalarning savolini ko‘ramanmi?**
Yo‘q. Faqat rahbar (admin) butun jamoani ko‘radi. Har kim o‘z ishini ko‘radi.

**Bir odam ikki akkaunt bilan ishlasa?**
Har akkaunt alohida hisoblanadi. Shuning uchun ham «kim ishlatdi» degan savol
doim aniq javobga ega.

**Ovoz bilan gapirsam ham hisoblanadimi?**
Ha. Ovozli buyruq alohida chegaradan (masalan agent uchun 100 ta) hisoblanadi
va tarixda «ovozli» belgisi bilan turadi.

**Hisobotni Excel’ga yuklasam?**
U ham alohida chegaradan (agent uchun 20 ta) hisoblanadi va tarixda qoladi.

---

## Bir kunning hikoyasi (to‘liq misol)

1. **08:55.** Aziz ishga keldi, yordamchiga «O‘tgan hafta qancha sotdik?» deb
   yozdi. Javob keldi, tarixga yozildi: _Savol — Aziz_.
2. **10:30.** Mijoz narx so‘radi. Dilnoza «Narxni 12 000 ga o‘zgartir» dedi —
   yordamchi karta ko‘rsatdi: _eski narx → yangi narx_. Dilnoza tasdiqladi.
   Tarixga yozildi: _Tasdiqlandi — Dilnoza_.
3. **12:10.** Malika ombor ro‘yxatini so‘radi, lekin unga bu ruxsat
   berilmagan. Yordamchi «ruxsat yo‘q» dedi. Tarixga yozildi — hech narsa
   o‘zgarmadi.
4. **16:40.** Sardor (rahbar) oy oxiri hisobotini Excel’ga yukladi. Tarixga
   yozildi: _Eksport — Sardor, 1 240 qator_.
5. **18:00.** Sardor tarixni ochdi va kun bo‘yi kim nima qilganini ko‘rdi.
   Hech kim hech narsani «yashira olmadi» — chunki yozuv avtomatik.

---

## Eng qisqa ro‘yxat: nimalar qo‘shildi

1. **Akkauntga bog‘langan tarix** — har bir savol va amal ortida aniq odam.
2. **«Foydalanish tarixi» ro‘yxati** — ekranda ko‘rinadi, vaqt va savol bilan.
3. **Butun jamoa tarixi rahbar uchun** — bir tugma bilan.
4. **To‘liq tasdiqlash jurnali** — karta chiqdi → tasdiqlandi → natija.
5. **«Ruxsat yo‘q» ham yoziladi** — kim nimani so‘rab, olmaganini bilish.
6. **Eksport tarixi** — kim, qachon, nechta qator yuklab olgani.
7. **Kunlik chegaralar** — savol, amal, ovoz, eksport uchun alohida.
8. **Chegara lavozimga qarab** — agentga tor, rahbarga keng.
9. **Chegara tugasa tushunarli xabar** — o‘zbek, rus va ingliz tilida.
10. **Ekranda indikator** — `42/150` ko‘rinishida, to‘lsa qizil.
11. **Telefonda ham** — shu ikkita blok mobil ko‘rinishda ham bor.
12. **Hisobot uchun tayyor** — butun tarixni Excel’ga chiqarish mumkin.

---

_Batafsil texnik ma’lumot: [`AI_ASSISTANT_ARCHITECTURE.md`](./AI_ASSISTANT_ARCHITECTURE.md)
(11-bo‘lim) va [`AI_ASSISTANT_CAPABILITIES.md`](./AI_ASSISTANT_CAPABILITIES.md)._
