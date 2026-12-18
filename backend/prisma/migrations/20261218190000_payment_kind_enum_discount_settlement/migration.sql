-- Migration: payment_kind_enum ga 'discount_settlement' qo'shish
-- Sabab: client-balances 'discount_settlement' yozuvini entry_kind (varchar) orqali yozadi,
-- lekin DB trigger uni payment_kind_enum ga cast qiladi va enumda qiymat yo'qligi uchun
-- INSERT xato berardi (consignment limit settlement oqimi).
ALTER TYPE payment_kind_enum ADD VALUE IF NOT EXISTS 'discount_settlement';
