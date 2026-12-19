# AI Assistant — Phase 9 xavfsizlik va runbook

> **Sana:** 2026-12-19  
> Chiqarish oldidan xavfsizlik tekshiruvi va ishga tushirish qo‘llanmasi.  
> Phase 10 (ixtiyoriy FAQ RAG): `docs/AI_ASSISTANT_PHASE10.md`. Commit yo‘q.

## Reja

Suhbatdagi Faza 9 — «Xavfsizlik va chiqarish»:

- Cross-tenant, confirm replay, agent scope
- Barcha intent smoke
- 50 parallel so‘rov
- Runbook: yoqish, model, LLM kalit, o‘chirish
- Prod: tashqi LLM ixtiyoriy; kalitsiz rules

## Nima qo‘shildi

| Joy | Holat |
|-----|--------|
| Kill-switch | `AI_ASSISTANT_ENABLED=0` → 503, «Yordamchi hozir o‘chirilgan.» |
| Confirm | Chat ruxsati + 10/min limit; replay / boshqa user / boshqa tenant / muddat |
| O‘chirish | «O‘chirish yordamchi orqali mumkin emas.» Tool chaqirilmaydi |
| LLM | Savoldan parol, PINFL, JWT olib tashlanadi |
| Model | `AI_MODEL_ENABLED=0` → faqat qoidalar |
| Agent | Yozish rad; `agent_id` o‘ziga almashtiriladi |
| Intent smoke | Katalogdagi har intent → faqat registr tool |
| 50 parallel | claimOnce bitta g‘olib; 50 ta o‘qish so‘rovi |
| Runbook | `docs/SALEC_LOCAL_AI_RUNBOOK.md` |

Kalitsiz chat avvalgidek ishlaydi. Yangi RAG yo‘q.

## Fayllar

- `backend/src/modules/ai/ai.security.pure.ts`
- `backend/src/modules/ai/ai.config.ts`, `ai.route.ts`, `ai.ask.ts`, `ai.confirm.ts`, `ai.llm.ts`, `ai.understand.ts`
- Test: `backend/tests/ai-security.phase9.pure.test.ts`, `ai-security.phase9.ask.test.ts`
- Frontend: `assistant-errors.ts`, `frontend/tests/assistant-security.phase9.test.ts`
- Mobil 503 matni: `mobile/lib/features/ai/ai_errors.dart`
- Runbook: `docs/SALEC_LOCAL_AI_RUNBOOK.md`
