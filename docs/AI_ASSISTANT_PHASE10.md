# AI Assistant — Phase 10 ixtiyoriy RAG (FAQ)

> **Sana:** 2026-12-19  
> Reja: arxitektura yo‘l xaritasida «pgvector RAG (FAQ) — ixtiyoriy, Phase 10».  
> Joriy tartib: 7 ovoz, 8 mobil, 9 xavfsizlik, **10 RAG**. Commit yo‘q.

## Reja

`docs/AI_ASSISTANT_ARCHITECTURE.md`:

> pgvector RAG (FAQ) — ixtiyoriy, Phase 10

RAG ixtiyoriy. Chat RAG siz va tashqi LLM kalitisiz ishlayveradi. Tenant savdo/qarz ma’lumoti tashqariga chiqmaydi. FAQ faqat SALEC qo‘llanmasi.

## Nima qo‘shildi

| Joy | Holat |
|-----|--------|
| Qachon | Tool yo‘q, intent `help.capabilities`, salom/yordam emas |
| Qidiruv | Avval pgvector (kengaytma bo‘lsa), aks holda lokal TF-IDF |
| Korpus | `ai.rag.corpus.ts` — tasdiqlash, Excel, ovoz, ruxsat, LLM, mobil |
| O‘chirish | `AI_RAG_ENABLED=0` — eski «tushunmadim» javobi |
| pgvector | Kengaytma yo‘q yoki `AI_RAG_PGVECTOR=0` → lokal qidiruv |
| Ma’lumot | «shu oy savdo» avvalgidek hisobot API |
| Kalit | LLM shart emas |

Ob-havo kabi begona savol FAQ uydirmaydi.

## Fayllar

- `backend/src/modules/ai/ai.rag.ts`, `ai.rag.corpus.ts`, `ai.rag.retrieve.pure.ts`, `ai.rag.pgvector.ts`
- `ai.ask.ts`, `ai.config.ts`, `ai.types.ts`
- Test: `backend/tests/ai-rag.phase10.pure.test.ts`, `ai-rag.phase10.ask.test.ts`
- Frontend tip: `rag_source` (ixtiyoriy)
- Qo‘llanma: `docs/SALEC_LOCAL_AI_RUNBOOK.md`
