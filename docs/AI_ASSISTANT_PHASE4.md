# AI Assistant — Phase 4 javob UX

> **Sana:** 2026-12-18  
> Javob matni va jadval: aniq sarlavha, bo‘sh holat, dummy filial qatori, locale, zaif slot.  
> Phase 5 web UX: `docs/AI_ASSISTANT_PHASE5.md`. Qayta o‘qitish yo‘q. Commit yo‘q.

## Nima o‘zgardi

| Savol | Oldin | Keyin |
|-------|--------|--------|
| Bugungi savdo | Sarlavha «Savdo dinamikasi», bo‘sh trend | «Bugungi savdo», bir kunlik bo‘sh trend yo‘q |
| Filial | Birinchi qator `—` | Dummy qator yashirin, Andijon noli qoladi |
| Ombor (bo‘sh) | «Yozuv topilmadi» | «Ombor qoldig‘i» bo‘yicha yozuv topilmadi |
| продажи сегодня | Sarlavha o‘zbekcha | «Продажи сегодня» |
| Buyurtma tafsilotlari (raqamsiz) | Xatolik | «Buyurtma raqamini yozing.» |
| asdf qwerty xyz | Salom / yordam | Aniqlashtirish savoli |

Held-out `understand()` **95.9%** (118/123) — Phase 3 bilan bir xil.

## Fayllar

- `backend/src/modules/ai/ai.answer.ts`, `ai.answer.ux.ts`, `ai.titles.ts`
- `ai.ask.ts`, `ai.ask.write.ts`, `ai.format.ts`, `ai.labels.ts`
- `ai.tools.read.ts`, `ai.tools.read.format.ts`, `ai.tools.read.phase1.ts`, `ai.tools.read.ops.ts`, `ai.tools.write.ts`
- Test: `backend/tests/ai-answer-ux.phase4.pure.test.ts`
