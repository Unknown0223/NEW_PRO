# Ovozli boshqaruv (Voice Control) — SALEC AI

**Holat:** bajarildi (2026-12-17) · **Filial:** `arena/4fb42104-new-pro`

Sahifalarni va AI yordamchini **real vaqtda ovoz bilan boshqarish** —
[to'liq on-device tinyasr](https://github.com/dkaraush/tinyasr) (WebAssembly)
yordamida: audio qurilmadan chiqmaydi, hech qanday serverga yuborilmaydi.

## Nima qiladi

| Reja | Tavsif |
|---|---|
| **Global ovozli boshqaruv** | Pastki o'ngdagi mikrofon (FAB) yoki `Ctrl+Shift+Space` → tinglash → buyruq avtomatik bajariladi |
| **Ovozli kiritish (chat)** | AI yordamchi composer'ida mikrofon → gap → matn → Enter bilan yuborish |
| **Ovozli javob (TTS)** | Xabar ostidagi «O‘qish» tugmasi — javob ovozda o‘qiladi (browser speechSynthesis) |
| **Real vaqtda interim** | Aytilayotgan matn darhol ko‘rinadi (streaming) |
| **Avtomatik gap aniqlash** | 2.5 s jimlik → buyruq bajariladi (VAD worker ichida) |

## Buyruqlar (o‘zbekcha, lotin)

**Navigatsiya** («och» prefiksi ixtiyoriy):
`Bosh panel` · `AI yordamchi` · `Buyurtmalar` · `To‘lovlar` · `Mijozlar` ·
`Ombor` · `Moliya` · `Hisobotlar` · `Rasxodlar` · `Qaytarishlar` ·
`Yetkazib beruvchilar` · `Hujjatlar` · `Sozlamalar` · `Audit` ·
`Bildirishnomalar` · `Valyuta kurslari` · `Bank o‘tkazmalari` · …

**Amallar:** `Yangi suhbat` · `Orqaga` · `Yuklab olish` (eksport) ·
`Yordam` · `To‘xtatish`

**Qolgan hamma narsa** → AI yordamchiga savol sifatida yuboriladi
(masalan: «Bugun savdo qancha?» → `/assistant?voice=…`).

## Arxitektura

```
public/asr/                    wasm (1.6 MB) + asr-sw.js
lib/asr/
  asr-worker-src.ts            tinyasr worker manbalari (GPL-3.0)
  asr-engine.ts                singleton worker: boot → model → session
  asr-mic.ts                   AudioWorklet: 16 kHz, 40 ms bo‘laklar
  voice-commands.ts            o‘zbekcha buyruq → navigate/action/ask-ai
  speak.ts                     TTS (speechSynthesis, uz ovoz)
hooks/
  use-asr-session.ts           session: start/stop/interim/final
  use-voice-command.ts         global: hotkey + jimlik taymeri + router
components/voice/voice-fab.tsx FAB + overlay (dashboard layout’ida)
```

**Model:** `uz.tzf.gz` (~34 MB, birinchi ishlatishda yuklanadi → IndexedDB kesh).
Manba: `public/asr/models/` (lokal, `.gitignore`da) → bo‘lmasa GitHub reposi.
Til: `uz-Latn` (default) · `uz-Cyrl` · `ru` · `en`.

## Yaxshilangan qo‘shimchalar

1. **Ikki rejim** — chat ichida ovozli kiritish va butun sahifada global buyruq.
2. **Hotkey** — `Ctrl+Shift+Space` (yoki `Alt+V`), `Esc` — bekor qilish.
3. **Jimlik aniqlash** — 2.5 s sukut → avtomatik yuborish; interim real vaqtda.
4. **TTS** — javob ovozda o‘qiladi (browser ovozi, on-device).
5. **Model keshi** — IndexedDB: birinchi safar ~34 MB, keyin ochiq ishlaydi.
6. **Fallback** — wasm yuklanmasa: aniq xato xabari (statusda ko‘rinadi).

## O‘rnatish / ishlatish

1. Modelni birinchi marta ochishda internet kerak (~34 MB).
2. Mikrofon ruxsati — birinchi bosishda so‘raladi.
3. Multithreading (COOP/COEP) hozircha **yoqilmagan** — bitta thread ishlaydi
   (taxminan 40–60× real vaqt: bir daqiqalik nutq ~1–2 s). Keyinroq
   `next.config` headers bilan mt qo‘shish mumkin.

## Litsenziya (muhim!)

**tinyasr GPL-3.0-or-later.** Ushbu integratsiya tinyasr kodidan foydalanadi —
agar ilovani tarqatsangiz, kodni ochiq manba qilish shart (GPL).
Model: `uz.tzf` [kotib.ai](https://kotib.ai) hamkorligida o‘qitilgan.

## Tekshiruv

- `tests/voice-commands.test.ts` — **17/17 passed** (navigatsiya, amallar, fallback)
- `tsc --noEmit` — yangi kodda 0 xato
- ESLint — 0 error
