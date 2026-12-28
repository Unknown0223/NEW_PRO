# AI Assistant — Phase 6 rollar / RBAC

> **Sana:** 2026-12-19  
> Yordamchi joriy foydalanuvchi ruxsati doirasida javob beradi va yozadi.  
> Phase 7 (ovoz): `docs/AI_ASSISTANT_PHASE7.md`. Qayta o‘qitish yo‘q. Commit yo‘q.

## Nima o‘zgardi

| Joy | Oldin | Keyin |
|-----|--------|--------|
| O‘qish ask | `app.inject` darhol | Avval `gateTool`; rad bo‘lsa inject yo‘q |
| Rad matni | «Bu ma’lumotni ko‘rishga ruxsat yo‘q» | «Ombor qoldig‘i» kabi mavzu nomi, permission kodi yo‘q |
| `/ai/examples` | Barcha misollar | Faqat ruxsat etilgan tool misollari |
| Yordam | Umumiy «savdo, ombor…» | Faqat ruxsatdagi imkoniyat va misol |
| `/assistant` | Barcha tezkor shablon | Capabilities `allowed: false` bo‘lsa yashirin |
| Confirm | Gate `claimOnce` dan oldin | Shu tartib; operator `write.set_price` radida token yonmaydi |

Yangi RBAC tizimi yo‘q: `loadPermissionState` + `tool.anyOf` + assistant feature kalitlari.

## Test

- `backend/tests/ai-roles.phase6.pure.test.ts`
- `backend/tests/ai-roles.phase6.ask.test.ts`
- `frontend/tests/assistant-roles.phase6.test.ts`
