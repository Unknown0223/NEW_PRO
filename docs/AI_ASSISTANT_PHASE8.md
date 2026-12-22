# AI Assistant — Phase 8 mobil chat

> **Sana:** 2026-12-19  
> Agent va supervayzer Flutter ilovasida matnli chat.  
> Phase 9 (xavfsizlik / runbook): `docs/AI_ASSISTANT_PHASE9.md`. Ovoz mobilga qo‘shilmagan. Commit yo‘q.

## Reja

Suhbatdagi Faza 8:

- Agent/supervisor chat, bir xil `/ai/ask`
- Write confirm sheet
- Scope veb bilan bir xil
- Matn; ovoz keyin

Eski arxitektura yo‘l xaritasida RAG «FAZA 8» deb yozilgan. Joriy fazalar tartibi: 7 ovoz, **8 mobil**, 9 xavfsizlik, 10 RAG.

## Nima qo‘shildi

| Joy | Holat |
|-----|--------|
| Marshrut | `/assistant` — faqat agent va supervayzer |
| Kirish | Bosh sahifa tugmasi, agent menyusi, supervayzer menyusi |
| Ruxsat | `assistant.chat.view`; yo‘q bo‘lsa tugma yashirin |
| Default | Agent va supervayzer presetida `assistant.chat.view` + `assistant.reports.view`; ekspeditorda yo‘q |
| Savol | `POST /api/:slug/ai/ask` — veb bilan bir xil JWT va RBAC |
| Misollar | `GET /ai/examples` (faqat ruxsatdagi savollar) |
| Yozish | Preview → pastki tasdiqlash varag‘i → `POST /ai/confirm` |
| Kutish | Tasdiq ochiq turganda yangi savol yuborilmaydi |
| Ekspeditor | Chat yo‘q |

Ovoz (mikrofon / TTS) bu fazada yo‘q. Backend yangi endpoint ochilmadi. Tashqi LLM kaliti shart emas.

## Fayllar

- `mobile/lib/features/ai/*`
- `mobile/lib/core/api/ai_api.dart`
- `mobile/lib/routing/app_router.dart`, `role_guard.dart`
- Agent / supervayzer menyu va bosh sahifa
- Test: `mobile/test/unit/ai_assistant_phase8_test.dart`
- Widget: `mobile/test/unit/ai_assistant_phase8_widget_test.dart`
- Default ruxsat: `backend/src/modules/access/role-permission-presets.ts`
- Test: `backend/tests/ai-mobile-chat.phase8.pure.test.ts`

Mavjud tenantlarda rol ruxsatlari Access da saqlangan. Seed faqat bo‘sh rolni to‘ldiradi. Eski agent/supervayzer rolida chat kaliti bo‘lmasa, Access da «Помощник — чат» va «отчёты» yoqiladi.
