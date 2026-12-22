# SALEC AI yordamchi — ishga tushirish va o‘chirish

> Oddiy qo‘llanma. Tashqi LLM kaliti shart emas. Chat kalitsiz ham ishlaydi.

## Yoqish

1. Backend ishlasin (`PORT=18080` lokal).
2. `AI_ASSISTANT_ENABLED` bo‘sh yoki `1` bo‘lsin.
3. Foydalanuvchida `assistant.chat.view` bo‘lsin (Access).
4. Veb: `/assistant`. Mobil: agent/supervayzer chat.

Tekshiruv: «shu oy savdo» → jadval yoki aniq rad. Kalit yo‘q bo‘lsa nishon «Lokal» yoki «Model».

## Lokal model

- Model fayli: `backend/data/ai-intent/model.json`.
- O‘chirish: `AI_MODEL_ENABLED=0` — faqat qoidalar qoladi, chat ishlayveradi.
- Qayta o‘qitish: `docs/AI_ASSISTANT_PHASE3.md`.

## LLM kalit (ixtiyoriy)

- UI: `/settings/ai-assistant` (faqat admin).
- Yoki env: `ASSISTANT_API_BASE`, `ASSISTANT_API_KEY`, `ASSISTANT_MODEL`.
- Kalit bo‘lmasa rules + lokal model ishlaydi.
- LLM faqat JSON plan taklif qiladi. Parol, PINFL, JWT savoldan olib tashlanadi.
- Noma’lum intent bajarilmaydi; xato bo‘lsa qoidalar qoladi.

Kalitni chatga, logga yoki gitga yozmang.

## FAQ qidiruv (ixtiyoriy RAG)

- Default yoqiq. Noma’lum «qanday ochaman / qanday tasdiqlayman» savoliga lokal FAQ javob beradi.
- Savdo, qarz, ombor savoli avvalgidek hisobotdan keladi.
- O‘chirish: `AI_RAG_ENABLED=0`. Chat ishlayveradi.
- pgvector ixtiyoriy. Kengaytma yo‘q bo‘lsa lokal qidiruv qoladi. Majburan lokal: `AI_RAG_PGVECTOR=0`.
- FAQ da tenant savdosi yo‘q. Tashqi LLM shart emas.

## Yozishni o‘chirish

`AI_WRITE_ENABLED=0` — o‘qish qoladi, preview/confirm yopiladi.

## Butun yordamchini o‘chirish

`AI_ASSISTANT_ENABLED=0` va backendni qayta ishga tushiring.

- `/ai/ask`, `/ai/confirm`, `/ai/capabilities`, `/ai/examples`, eksport → **503**
- Matn: «Yordamchi hozir o‘chirilgan.»
- Qayta yoqish: `AI_ASSISTANT_ENABLED=1` va restart.

## Limitlar

| Env | Default | Ma’nosi |
|-----|---------|---------|
| `AI_ASK_RATE_MAX` | 30 | savol / daqiqa |
| `AI_CONFIRM_RATE_MAX` | 10 | tasdiqlash / daqiqa |
| `AI_CONFIRM_TTL_SEC` | 300 | tasdiq tokeni |
| `AI_EXPORT_TTL_SEC` | 600 | eksport tokeni |

## Xavfsizlik qoidalari

- Yordamchi DB ga kirmaydi; foydalanuvchi JWT si bilan mavjud API.
- Agent faqat o‘z doirasida; yozish preview → confirm.
- Confirm token bir martalik; boshqa odam yoki tenant ishlata olmaydi.
- O‘chirish (`DELETE`) yordamchi orqali yo‘q.
- Boshqa tenant slug → 403.

## Tez nosozlik

| Belgi | Nima qilish |
|-------|-------------|
| 503 | Kill-switch; `AI_ASSISTANT_ENABLED` ni tekshiring |
| 403 chat | Access da «Помощник — чат» |
| 429 | Biroz kuting |
| LLM yo‘q | Kalit shart emas; rules ishlashi kerak |
| Model g‘alati | `AI_MODEL_ENABLED=0` |

Phase 9: `docs/AI_ASSISTANT_PHASE9.md`. Phase 10 FAQ: `docs/AI_ASSISTANT_PHASE10.md`.
