# AI Assistant — Phase 7 ovoz

> **Sana:** 2026-12-19  
> `/assistant` da savolni ovoz bilan berish va javobni ixtiyoriy o‘qish.  
> Phase 8 (mobil chat): `docs/AI_ASSISTANT_PHASE8.md`. tinyasr qo‘shilmagan. Qayta o‘qitish yo‘q. Commit yo‘q.

## Qaror

Web Speech API (nutq → matn) + brauzer `speechSynthesis` (javobni o‘qish).  
Audio bizning backendga yuborilmaydi. Yangi native ASR binary va GPL `tinyasr` yo‘q.

## Nima qo‘shildi

| Joy | Holat |
|-----|--------|
| Composer | «Gapirish» / «To‘xtatish»; tinglashda «Tinglanmoqda…» |
| Tanilgan matn | Composer ga tushadi; yuborish avvalgidek `/ai/ask` + RBAC |
| Javob | «Ovozda o‘qish»; yangi savolda o‘qish to‘xtaydi |
| API yo‘q | Mikrofon/TTS yashirin; yozib yuborish qoladi |
| Xato | O‘zbekcha: ruxsat, qo‘llab-quvvatlanmagan brauzer, mikrofon, tarmoq |

## Til va fallback

1. Nutqni tanish: avval `uz-UZ`.
2. Brauzer `language-not-supported` qaytarsa: `ru-RU`.
3. U ham rad etilsa: `lang` bo‘sh — brauzer default tili, nutq baribir yozib olinadi.
4. TTS: `uz-UZ` ovozi, bo‘lmasa `ru-RU`, bo‘lmasa tizim default ovozi.

Eslatma: Chrome Web Speech API audio ni Google nutq xizmatiga yuborishi mumkin. Bu brauzer API si; SALEC backend audio olmaydi va uchinchi tomonga uzatmaydi.

## Fayllar

- `frontend/lib/asr/*`
- `frontend/components/assistant/composer-voice.tsx`
- `frontend/components/assistant/use-assistant-voice.ts`
- `frontend/components/assistant/composer.tsx`, `assistant-workspace.tsx`, `assistant-message.tsx`
- Test: `frontend/tests/assistant-voice.phase7.test.ts`
