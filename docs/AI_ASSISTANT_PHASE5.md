# AI Assistant — Phase 5 web UX

> **Sana:** 2026-12-19  
> `/assistant` ekrani: o‘zbekcha chrome, NLU nishoni, yuklash/xato/bo‘sh/eksport/tasdiq.  
> Phase 6 (rollar): `docs/AI_ASSISTANT_PHASE6.md`. Phase 7 (ovoz): `docs/AI_ASSISTANT_PHASE7.md`. Qayta o‘qitish yo‘q. Commit yo‘q.

## Nima o‘zgardi

| Joy | Oldin | Keyin |
|-----|--------|--------|
| Nishon | `local` va noma’lum → «Lokal» | `rules` Lokal, `local` Model, `llm` LLM, `mixed` aralash; noma’lum yashirin |
| `types.ts` | `nlu_source` da `"local"` yo‘q | `"rules" \| "local" \| "llm" \| "mixed"` |
| Menyu | «Помощник» | «AI Yordamchi» (qolgan menyu ruscha) |
| Xato | Umumiy «Server va AI sozlamalarini tekshiring» | O‘zbekcha: tarmoq, 401, 403, 429 |
| Eksport | JWT bor, xato jim | Yuklanmoqda + o‘zbekcha xato |
| Tasdiq | HTTP 200 + «Xatolik» ham «bajarildi» | Xato javob bajarilgan deb belgilanmaydi; kutilayotgan tasdiqda izoh |
| Jadval | Xom kalit chiqishi mumkin | `client_name` → «Ko‘rsatkich»; bo‘sh jadval o‘zbekcha |
| Misollar | Filial yo‘q | «Filial bo'yicha statistika» |

`message-parts.tsx` bo‘lindi: `table-view.tsx`, `export-button.tsx`, `action-card.tsx`.

## Fayllar

- `frontend/components/assistant/*`
- `frontend/components/dashboard/nav-config.ts` (faqat yordamchi yorlig‘i)
- Test: `frontend/tests/assistant-web-ux.phase5.test.ts`
