# Sales Doctor nusxasi — qarorlar

Sales Doctor (aksitgroupcs.salesdoc.io) dan Andijon, Namangan va Qoqon uchun o‘qish nusxasi olinadi. Nusxa lokal `tmp/salesdoc-snapshot/YYYY-MM-DD/` da turadi. Git ga kirmaydi (`tmp/` e’tiborsiz). Parol repoga yozilmaydi.

SalesArena ga yozish alohida ruxsat. Avval lokal. Prod faqat aniq aytilganda, va faqat shu hujjatdagi chegarada.

## Filial

| Diler | Oblast | Ombor | Zakaz raqami |
|---|---|---|---|
| 1 | ANDIJON VILOYATI | `001` | `d0_*` |
| 2 | NAMANGAN VILOYATI | `f2-WH` | `f2-d0_*` |
| 5 | QOQON SHAXAR | `f5-WH` | lokal `qq_d0_*` / `qq_a0_*` (faqat `f5-` → `qq_`) |

Bir xil `d0_*` uch filialda ham bor. Solishtirish kaliti ombor + to‘liq raqam. Yalang `d0_*` bilan ulash mumkin emas.

Boshqa dilerlar (Farg‘ona 6, Xorazm 7, Qoraqalpog‘iston 8, Samarqand 9, Buxoro 10, Navoiy 11) bu nusxaning yozuv doirasida emas. Ularning ombori (`SD-d0_*`, bo‘sh kod) o‘zgarmaydi.

## Qaytarilgan savdo

Sale-line holati: 1 yangi, 2 yo‘lda, 3 yetkazilgan, 4 qaytarilgan, 5 bekor, 10 yangi, 11 tasdiq, 12 bekor, 13 yetkazilgan.

Holat 4 yoki qatorlar yig‘indisi manfiy bo‘lsa, hujjat ochiq qarz ham emas, haqiqiy to‘lov ham emas. `order_type=order` va `delivered` qilib qo‘yilsa karta qarz ko‘rsatadi. `order_type=return` qilib balansga to‘lovdek qo‘shilsa karta ortiqcha kredit ko‘rsatadi. Ikkalasi ham xato. Xushidbek Market `d0_6688` + `d0_6689` = 16 687 800 shu xato edi.

Qoida: `importedSalesDocReturnIsBalanceNeutral` — `order_type=return` va raqam `^(f[0-9]-)?d0_`. Bunday hujjat balansga kirmaydi. Ilova raqami (oddiy son) va `return_by_order` o‘z joyida qoladi.

Joriy prod kodi bu filtrsiz. Prod da shu hujjatni kredit qilmaslik uchun `order_type=order` qoldirilib `status=returned` qo‘yiladi. Summa, mijoz, ombor o‘zgarmaydi. Kod yangilanmasa `order_type=return` qilish kartani teskarisiga (+kredit) olib ketadi.

## Hudud

Mijoz hududi matn: `region` oblast, `district` tuman. Filtr `district` bo‘yicha tenglik. Boshqa filial tumani yozilsa, o‘sha filial filtriga tushadi.

`boundFilialTerritory`: o‘z katalog nomi qoladi, boshqa filial nomi `null`, noma’lum mahalliy nom qoladi, bo‘sh va «Город» `null`. `YANGIQORGON` Namangan, `YANGIQURGON` Qoqon. Excel dagi begona tuman Namangan kartasiga Qoqon yoki Farg‘ona qilib yozilmaydi: tuman bo‘sh, oblast va ombor o‘zgar maydi, summa tegilmaydi.

## To‘lov

Musbat Приход — haqiqiy to‘lov. Manfiy Приход — qarz nusxasi, qayta yuklanmaydi. `sd-*-align-*` qatorlari lokal va prod da har xil; birini ikkinchisiga ko‘chirish Excel tuzatishini buzadi. Prod dagi sonli ilova to‘lovlari lokalda yo‘q bo‘lishi mumkin — ular o‘chirilmaydi. 2026-12-02 dagi bekor qilingan to‘lovlar qayta ochilmaydi va qayta yopilmaydi.

## Prod yozuvi

`deploy.ps1` butun ishchi nusxani yuboradi. Tugallanmagan fayllar bor bo‘lsa ishlatilmaydi. `DATABASE_URL` prod ga qaratilmaydi. SQL serverda `docker cp` orqali `salec-postgres-1` ichida. PowerShell da `$()` va bash heredoc ishlatilmaydi; uzoq buyruq UTF-8 base64.

Yozuvdan oldin va keyin ombor bo‘yicha zakaz soni va summasi, to‘lov soni va summasi, `sales_returns` soni va summasi yozib qo‘yiladi. Farq faqat shu vazifaning uch omborida bo‘lishi kerak.
