# Ombor bloki — dastavchik yig‘ish + yuk qabul

## Intent
Blokda bitta dastavchik; uning yuklari shu blokka yig‘iladi. Dastavchik yukni Face ID/biometrik va (sozlamada) foto otchet bilan qabul qiladi. Bu bayroqlar «Конфигурации»da.

## Goals
- Expeditor o‘zgarganda / blok bo‘sh bo‘lsa: ombor+dastavchik uchun yagona aktiv blok → `warehouse_block_id` avtomatik
- Blokda dastavchik saqlanganda: shu ombor+dastavchikdagi ochiq yuklarga blok yopishtirish
- Expeditor config: `fingerprint_required_for_shipment_confirm` (mavjud) + `photo_required_for_shipment_confirm`
- Confirm API: config bo‘yicha `biometric_confirmed` + `photo_key` talab; foto upload; change-log
- Skladchik entitlement: `warehouse_block_assign` (blok/yuk biriktirish)

## Non-goals
- Server-side Face ID cryptografiya; PIN fallback o‘zgartirish
- Yangi DB jadvali (foto storage key + change log yetarli)
