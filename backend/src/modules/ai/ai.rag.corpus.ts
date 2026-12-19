/** Phase 10 — yordamchi FAQ. Faqat SALEC hujjati, tenant ma’lumoti yo‘q. */

export type FaqChunk = {
  id: string;
  title: string;
  body: string;
  hints: string[];
};

export const FAQ_CHUNKS: FaqChunk[] = [
  {
    id: "confirm-write",
    title: "Previewdan keyin tasdiqlash",
    body: "Yozish avval preview ko‘rsatadi. Keyin «Tasdiqlash» bosiladi yoki POST /ai/confirm yuboriladi. Tasdiqsiz o‘zgarish bo‘lmaydi. Token bir martalik.",
    hints: ["preview", "tasdiqlash", "confirm", "tasdiq", "yozishni tasdiq"]
  },
  {
    id: "excel-export",
    title: "Excel faylni yuklab olish",
    body: "Jadval chiqsa, javobdagi Excel tugmasi faylni yuklaydi. Savolda «Excel» yoki «fayl» desa ham eksport taklif qilinadi. Havola 10 daqiqa amal qiladi.",
    hints: ["excel", "xlsx", "fayl", "yuklab", "eksport", "csv"]
  },
  {
    id: "voice-web",
    title: "Vebda ovoz",
    body: "Veb chatda mikrofon tugmasi bor. Brauzer Web Speech orqali savolni matnga aylantiradi. Javobni TTS o‘qishi mumkin. Mobil chatda ovoz yo‘q.",
    hints: ["ovoz", "ovozni", "mikrofon", "gapirish", "speech", "tts"]
  },
  {
    id: "permission-denied",
    title: "Ruxsat yo‘q",
    body: "Yordamchi faqat sizning ruxsatingizdagi API ni chaqiradi. Access da kerakli ko‘rish yoki chat kaliti yo‘q bo‘lsa, «Ruxsat yo‘q» chiqadi. Boshqa odam ma’lumoti ochilmaydi.",
    hints: ["ruxsat", "denied", "dostup", "access", "taqiq"]
  },
  {
    id: "llm-optional",
    title: "LLM kaliti",
    body: "Tashqi LLM kaliti shart emas. Kalit yo‘q bo‘lsa qoidalar va lokal model ishlaydi. Kalit faqat JSON reja taklif qiladi. Sozlama: /settings/ai-assistant.",
    hints: ["llm", "kalit", "api key", "openai", "provayder"]
  },
  {
    id: "open-assistant",
    title: "Yordamchini ochish",
    body: "Vebda /assistant sahifasi. Mobil ilovada agent va supervayzer chat. Chat uchun assistant.chat.view ruxsati kerak.",
    hints: ["qayerdan ochaman", "assistant", "yordamchini och", "chat sahifa"]
  },
  {
    id: "agent-scope",
    title: "Agent doirasi",
    body: "Agent faqat o‘z savdosi va o‘z mijozlarini ko‘radi. Boshqa agent ma’lumoti so‘ralsa, parametr o‘ziga bog‘lanadi. Agent yozish amalini bajara olmaydi.",
    hints: ["agent doira", "boshqa agent", "faqat oz", "scope"]
  },
  {
    id: "delete-refused",
    title: "O‘chirish yo‘q",
    body: "Yordamchi hech narsani o‘chirmaydi. DELETE so‘ralsa: «O‘chirish yordamchi orqali mumkin emas.» Holatni nofaol qilish alohida yozish preview orqali.",
    hints: ["ochirish", "o'chirish", "delete", "yoq qil"]
  },
  {
    id: "mobile-chat",
    title: "Mobil chat",
    body: "Agent va supervayzer Flutter ilovasida chat bor. Savol veb bilan bir xil /ai/ask ga ketadi. Ekspeditorda chat yo‘q. Yozish pastki tasdiqlash varag‘ida.",
    hints: ["mobil chat", "flutter", "telefonda chat", "ilova chat"]
  },
  {
    id: "kill-switch",
    title: "Yordamchini o‘chirish",
    body: "AI_ASSISTANT_ENABLED=0 bo‘lsa chat 503 qaytaradi: «Yordamchi hozir o‘chirilgan.» Qayta yoqish uchun 1 qilib backendni qayta ishga tushiring.",
    hints: ["ochirilgan", "kill", "503", "yordamchi ochiq emas"]
  },
  {
    id: "rag-faq",
    title: "FAQ qidiruv",
    body: "Noma’lum «qanday / qayerdan» savollarida yordamchi lokal FAQ dan javob qidiradi. Savdo yoki qarz so‘rovi avvalgidek hisobot API sidan keladi. RAG ni AI_RAG_ENABLED=0 bilan o‘chirish mumkin.",
    hints: ["faq", "rag", "qollanma", "yo'riqnoma"]
  }
];
