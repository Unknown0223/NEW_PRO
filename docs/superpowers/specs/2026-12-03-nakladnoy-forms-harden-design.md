# Nakladnoy formalari — kamchiliklarni yopish

## Intent
Заявки va Накладные dagi shablon/export/print formalar **haqiqiy** ishlasin: soxta variantlar yo‘q, sozlamalar API ga mos, invoices guruhlash to‘g‘ri.

## Goals
- Invoice katalogida faqat backend qo‘llab-quvvatlaydigan shablon(lar)
- Invoices `groupBy` default = expeditor (dizayn)
- Invoices bulk modal: register yo‘q; preview tanlangan/enabled invoices shablon
- Invoice «maydon» checkboxlari — API ga ketmasa UI dan olib tashlanadi (faqat groupBy qoladi)

## Non-goals
- Yangi Excel layout 2.1.0–2.1.6 / macro / VAT engine
- Returns bulk Excel (print-only qoladi)
