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
| **Ovozli javob (TTS)** | Xabar ostidagi «O‘qish» tugmasi + **avto-o‘qish** (sozlama, settings’da) |
| **Real vaqtda interim** | Aytilayotgan matn darhol ko‘rinadi (streaming) |
| **Avtomatik gap aniqlash** | 2.5 s jimlik → buyruq bajariladi (VAD worker ichida) |
| **Uy so‘zi (wake word)** | «Salec, buyurtmalar» — «Salec» qirqiladi, qolgan qismi buyruq (sozlama bilan) |
| **Til tanlash** | UZ ↔ EN/RU (overlay’dagi UZ/EN yoki Settings’da); en-ru-uk modeli |
| **Progress** | Model yuklanishida foiz ko‘rsatiladi (birinchi safar ~34 MB) |
| **Web Speech fallback** | tinyasr yuklanmasa → brauzerning o‘z STT’si (ogohlantirish bilan) |
| **Multithreading** | `ASR_ISOLATION=1` → COOP/COEP → mt wasm (~2× tez); default o‘chirilgan |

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

## Yaxshilangan qo‘shimchalar (to‘liq)

1. **Ikki rejim** — chat ichida ovozli kiritish va butun sahifada global buyruq.
2. **Hotkey** — `Ctrl+Shift+Space` (yoki `Alt+V`), `Esc` — bekor qilish.
3. **Jimlik aniqlash** — 2.5 s sukut → avtomatik yuborish; interim real vaqtda.
4. **TTS** — javob ovozda o‘qiladi; **avto-o‘qish** sozlamada yoqiladi
   (`Settings → AI Yordamchi → Ovozli boshqaruv`).
5. **Model keshi** — IndexedDB: birinchi safar ~34 MB, keyin ochiq ishlaydi;
   yuklanishda **progress bar** (foiz).
6. **Fallback** — wasm yuklanmasa → **Web Speech API** (brauzer STT, ogohlantirish
   bilan); u ham bo‘lmasa — aniq xato xabari.
7. **Uy so‘zi** — «Salec» qirqish (stripWakeWord); sozlama bilan yoqiladi/o‘chiriladi.
8. **Ikki model** — `uz.tzf` (default) va `en-ru-uk.tzf` — UZ/EN tanlash bilan
   (Settings yoki overlay’dagi UZ/EN).
9. **Multithreading** — `ASR_ISOLATION=1` env bilan opt-in (COOP/COEP headers,
   `next.config.mjs`); `crossOriginIsolated` bo‘lsa engine avtomatik mt build’ni
   tanlaydi. Default o‘chirilgan — tizim buzilmasligi uchun.
10. **TTS sinovi** — Settings’da «Ovozni sinash» tugmasi.

## O‘rnatish / ishlatish

1. Modelni birinchi marta ochishda internet kerak (~34 MB; keshdan keyin yo‘q).
2. Mikrofon ruxsati — birinchi bosishda so‘raladi.
3. MT tezlikni oshirish uchun (ixtiyoriy): deploy’da `ASR_ISOLATION=1`
   qo‘ying. Agar `NEXT_PUBLIC_API_URL` (cross-origin API) ishlatilsa —
   COEP credentialless cookie auth’ni buzishi mumkin: MT bilan API ni
   same-origin proxy’da saqlang yoki MT’ni yoqmaslik qoladigan yechim.

## Litsenziya (muhim!)

**tinyasr GPL-3.0-or-later.** Ushbu integratsiya tinyasr kodidan foydalanadi —
agar ilovani tarqatsangiz, kodni ochiq manba qilish shart (GPL).
Model: `uz.tzf` [kotib.ai](https://kotib.ai) hamkorligida o‘qitilgan.

## Texniki tavsif (modullar)

```
lib/asr/
  asr-engine.ts        worker + wasm (mt mumkin) + progress + IndexedDB kesh
  asr-mic.ts           AudioWorklet: 16 kHz, 40 ms bo‘laklar
  asr-config.ts        modellar, til, avto-o‘qish, wake word (localStorage)
  voice-commands.ts    buyruq parser + stripWakeWord («Salec»)
  web-speech.ts        fallback: brauzer Web Speech API
  speak.ts             TTS (speechSynthesis, uz ovozi)
  asr-worker-src.ts    tinyasr worker manbalari (GPL-3.0)
components/
  voice/voice-fab.tsx  global FAB + overlay (progress, UZ/EN, fallback badge)
  settings/voice-settings-section.tsx  Settings bo‘limi (til, avto-o‘qish, wake)
```

## Tekshiruv

- `tests/voice-commands.test.ts` — **23/23 passed** (navigatsiya, amallar, fallback, wake word)
- `tsc --noEmit` — yangi kodda 0 xato
- ESLint — 0 error
- Dev server: `/login` 200, `/asr/tinyasr.wasm` 200
