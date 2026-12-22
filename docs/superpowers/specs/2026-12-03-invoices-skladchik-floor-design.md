# Накладные — skladchik «pol» ko‘rinishi

## Intent
Складчик mijozni ko‘rmaydi; u guruhlaydi: dastavchik, blok, gruzchik, yo‘nalish (hudud). № bosilganda bitta zakaz yoki guruh jami modalda.

## Goals
- Rol `skladchik` / `storekeeper` / `gruzchik`: `client_name` yashirin
- Guruhlash: none | expeditor | block | gruzchik | trade_direction
- Modal: № + status + ombor/blok/ekspeditor + qty; guruhdan ochilsa — guruh jami va ro‘yxat
- Assembly + shipment bir xil pol UI

## Non-goals
- Yangi backend entity; returns sahifasi
