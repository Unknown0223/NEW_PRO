# AI Assistant — Phase 3 lokal intent model

> **Sana:** 2026-12-18  
> Qoidalar birinchi. Lokal TF-IDF + logistic model zaif/noma’lum savolda yordam beradi. LLM ixtiyoriy, kalit shart emas.

## Ma’lumot

| Fayl | Vazifa |
|------|--------|
| `backend/data/ai-intent/train.jsonl` | O‘qitish savollari (o‘zbek + rus) |
| `backend/data/ai-intent/heldout.jsonl` | Haqiqiy held-out; train ga kirmaydi |
| `backend/data/ai-intent/model.json` | O‘qitilgan model (sir emas) |

Held-out savollar inson yozgandek: savdo, qarz, ombor, tabel, filial, moliya, yozish. Sintetik 15k shablon va patch `intent-model.json` ishlatilmagan.

**Hajm (shu o‘qitish):** train **426**, held-out **123**.

## Qayta o‘qitish

```bash
cd backend
npx tsx scripts/ai-intent-train.ts
npx tsx scripts/ai-intent-eval.ts
```

Train skript held-out qatorlarini o‘qitishga qo‘shmaydi va bir xil savol sizib chiqsa to‘xtaydi. Eval faqat `heldout.jsonl` da `understand()` aniqligini chiqaradi.

## understand() qanday ishlaydi

1. `detectIntent` — qoidalar.
2. Ball ≥ 6 (ko‘p so‘zli kalit) → qoidalar qoladi.
3. Ball 0 yoki zaif → `predictLocalIntent` (faqat lokal `model.json`, tashqi URL yo‘q).
4. Model ishonchli bo‘lsa intent lokal; aks holda sinonim/qoida yoki `help.capabilities`.
5. Slotlar avvalgidek savoldan olinadi. LLM `ai.ask.ts` da ixtiyoriy overlay.

## Haqiqiy held-out natija

| Qatlam | Aniqlik |
|--------|---------|
| Faqat qoidalar | 35.8% (44/123) |
| Faqat lokal model | 94.3% (116/123) |
| `understand()` (qoida + model) | **95.9% (118/123)** |

Maqsad ≥90% haqiqiy held-out. Sintetik to‘plam bilan o‘lchanmagan.

Qolgan xatolar (5): tabel belgilari / oylik, filial / savdo, kassa / savdo, mahsulot ro‘yxati / savdo, vizit / ombor aylanishi.

Phase 4 javob UX: `docs/AI_ASSISTANT_PHASE4.md`. Phase 5 web UX: `docs/AI_ASSISTANT_PHASE5.md`. Phase 6+ (rollar, ovoz, mobil, RAG) boshlanmagan.
