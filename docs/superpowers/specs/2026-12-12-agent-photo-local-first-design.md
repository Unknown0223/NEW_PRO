# Agent foto: avval lokal, keyin dashboard

Sana: 2026-12-12
Holat: tasdiqlangan

## Nima va nima uchun

Agent rasm oladi, lekin kartada rasm darhol chiqmaydi. Ilova avval serverga yuklashni kutadi (timeout 120 soniyagacha), keyin lokal saqlaydi. Kartani qayta ochganda ham avval server ro‘yxati kutiladi. «Несинхр. фото» 0 qoladi. Rahbar veb dashboardda foto soni va «Фото отчёты» ni ochganda yangi rasm kech yoki umuman ko‘rinmaydi, chunki rasm hali telefonda.

Maqsad: rasm olingach avval telefonda saqlansin va darhol ko‘rinsin. Internet bo‘lsa orqa fonda yuborilsin. Sinxron bo‘lgach veb dashboard va foto hisobotlar shu rasmlarni ko‘rsatsin. Videodagi qolgan ekran muammolari ham shu ishda tuzatilsin.

## Maqsadlar

- Rasm tasdiqlangach spinner kutmasdan kartada chiqadi.
- Kartani qayta ochganda lokal rasm server javobini kutmaydi.
- Yuklash UI ni ushlab turmaydi; muvaffaqiyatsiz bo‘lsa rasm navbatda qoladi.
- «Несинхр. фото» rasm navbatga tushishi bilan yangilanadi.
- Muvaffaqiyatli sinxrondan keyin veb «Визиты и отчёты», foto kartasi va «Фото отчёты» yangi rasmlarni ko‘rsatadi.
- Bosh sahifadagi bugungi summa 0 dan sakramaydi va yaxlitlanmasdan aniq chiqadi.
- «Мои заказы» ochilganda bugungi sana.
- Sana tanlash oynasi ruscha.
- Mijoz kartasida «Позвонить» va «Локация».
- Toast sarlavha va status barni yopmaydi.
- Vizit va start-visit qatorida faqat mijoz nomi.
- Thumbnail kulrang bo‘sh turmaydi: lokal fayl darhol chiziladi.

## Maqsad emas

- Telefonda qolib ketgan, hali yuborilmagan rasmlarni veb dashboardga chiqarish. Server ularni ko‘rmaydi.
- Kamera, yuz terminali, Android qayta yig‘ish.
- Qidiruvdan kodni olib tashlash. Kod qidiruvda qoladi, yorliqda chiqmaydi.
- Buyurtma yaratish yoki vizit qoidalarini o‘zgartirish.

## Muvaffaqiyatsizlik

- Rasm olingach kartada 1 daqiqalik spinner.
- Qayta ochilganda rasm yo‘qolishi.
- Internet kuchsiz bo‘lsa rasm faqat timeout dan keyin saqlanishi.
- Sinxron bo‘lgan rasm dashboardda 2 daqiqa yashirin qolishi, sahifa ochilganda ham.

## Cheklovlar

- Mavjud `PhotoReportQueue`, manfiy id, `MediaImage` lokal fayl.
- `captureAndUploadPhotoReport` ni chaqiradigan joylar: mijoz kartasi, vizit, buyurtma. Ular bitta oqimdan foydalanadi.
- Flutter testlar: `pending_photo_report_map_test.dart` va yangi oqim testlari.
- Tanlov yorlig‘i: faqat nom.
- Javob va UI matnlari: ilova ruscha, suhbat o‘zbekcha.

## Yo‘llar

1. **Har doim avval telefonga.** Rasm lokal navbatga yoziladi, kartada chiqadi, keyin fon flush. Ilova yopilsa ham rasm qoladi. Tanlangan yo‘l.
2. **Yuklashni fonda, lekin to‘g‘ridan-to‘g‘ri POST.** Tez ko‘rinadi, lekin POST va navbat ikki yo‘l. Dublikat xavfi.
3. **Faqat timeout ni qisqartirish.** Spinner qisqaradi, qolgan muammolar qoladi.

1-yo‘l tanlandi: lokal nusxa yagona manba, yuborish faqat navbat orqali.

## Qanday ishlaydi

### Foto oqimi

Rasm olingach siqiladi, `PhotoReportQueue.enqueue` ga yoziladi va funksiya darhol lokal `ClientPhotoReport` qaytaradi. UI spinner kutmaydi. Toast: rasm saqlandi.

Keyin, tarmoq bo‘lsa, `PhotoReportQueue.flush` fonda ishga tushadi. Muvaffaqiyatda navbat tozalanadi, karta server rasmiga yangilanadi, «Несинхр. фото» kamayadi. Xato bo‘lsa rasm navbatda qoladi, mavjud «Синхронизация фото» ishlaydi.

`replacePhotoReport` ham avval yangi rasmni lokal saqlaydi, keyin yuboradi. Eski rasm yangisi saqlangach o‘chadi.

`autoFlushProvider` internet qaytganda navbatni yuborishda davom etadi. Flush dan keyin pending hisoblagich invalidate qilinadi.

### Karta ochilishi

`_loadPhotos` avval SQLite dagi pending rasmlarni chiqaradi, keyin server ro‘yxatini qo‘shadi. Spinner faqat lokal rasm ham, server rasm ham hali yo‘q bo‘lsa.

`_photoUploading` foto qatorini butunlay spinnerga almashtirmaydi. Yangi rasm darhol stripda.

Thumbnail: lokal yo‘l `Image.file` bilan darhol. `gaplessPlayback` yoqiladi, kulrang bo‘sh kadr qisqaradi.

Buyurtma ekrani pending fotoni allaqachon hisoblaydi. Lokal-first shu qoidani buzmaydi: navbatdagi rasm «bugun foto bor» deb hisoblanadi.

### Dashboard

Veb allaqachon `client_photo_reports` ni o‘qiydi. Asosiy tuzatish — rasm serverga tezroq yetishi.

Qo‘shimcha: supervisor snapshot va foto feed `STALE.report` (2 daqiqa) va `refetchOnWindowFocus: false`. Sahifa ochilganda yoki oynaga qaytganda yangi sinxron rasmlar chiqishi uchun foto bilan bog‘liq so‘rovlar fokusda yangilanadi yoki stale vaqti qisqaradi. Telefondagi yuborilmagan rasm dashboardda chiqmaydi.

### Qolgan ekranlar

- Bosh sahifa: dashboard hali kelmagan bo‘lsa, bugungi lokal buyurtmalar summasi. Yakuniy qiymat `formatMoneySpaced`, `2.2M` emas.
- «Мои заказы» `initState` da sanani bugunga qaytaradi.
- `MaterialApp` ga `locale: Locale('ru')` va `flutter_localizations`. Kalendar: Отмена / ОК.
- Tugmalar: Позвонить, Локация.
- `showAgentToast` sarlavha ostida, status bar ustida emas.
- `AgentVisitOutletCard` va `StartVisitClientTile`: subtitle da kod yo‘q. Qidiruv kodi qoladi.

## Quruvchiga qoldirilgan

- Flush ni capture dan keyin qanday chaqirish: to‘g‘ridan-to‘g‘ri `PhotoReportQueue.flush` yoki mavjud sync engine.
- Dashboard uchun fokusda refetch yoki `STALE.live`. Biri yetarli, ikkalasi shart emas.
- `flutter_localizations` SDK dan, yangi tashqi paket shart emas.
- Testlar: enqueue keyin UI qaytishi, pending birinchi yuklanishi, sana bugunga qaytishi. Widget test iloji bo‘lmasa unit test.
- Fayl 400 satrdan oshsa, mavjud flow faylidan kichik yordamchini ajratish.
