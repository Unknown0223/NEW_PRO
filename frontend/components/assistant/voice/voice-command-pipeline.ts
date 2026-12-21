/**
 * AI Assistant — ovozli buyruq quvuri (purega yaqin, React’siz).
 *
 * Bu qatlam matnni tekshiradi: boshqaruv buyrug‘i, uyg‘otish so‘zi, band
 * holat. Hook (`use-voice-assistant.ts`) faqat holat va mikrofon bilan
 * shug‘ullanadi — mantiq shu yerda, testda oson.
 */
import { detectLocalControl, extractVoiceCommand, type LocalVoiceControl } from "./voice-utils";

export type VoiceMode = "idle" | "wake" | "command";

const PENDING_COMMAND_MS = 10_000;

export type VoiceCommandPipelineDeps = {
  /** Buyruqni yuborish (matn o‘zgartirilmaydi — backend ham tekshiradi). */
  onCommand: (text: string) => void;
  onNewChat: () => void;
  /** Oxirgi javobning ovozli matni (takrorlash). */
  getLastAnswer: () => string;
  speak: (text: string) => void;
  stopSpeaking: () => void;
  isBusy: () => boolean;
  /** TTS hozir gapiryapti — mikrofon o‘z ovozini eshitmasligi uchun. */
  isSpeaking: () => boolean;
  isEnabled: () => boolean;
  isWakeEnabled: () => boolean;
  getMode: () => VoiceMode;
  /** Tasdiqlash kutilayotgan amal bormi (preview kartasi ochiq). */
  hasPendingAction?: () => boolean;
  /** «Tasdiqlayman» — amalni bajarish. */
  onConfirm?: () => void;
  /** «Bekor qil» — preview kartasini yopish (hech narsa saqlanmaydi). */
  onCancelAction?: () => void;
  getWakeWords: () => readonly string[];
  setMode: (mode: VoiceMode) => void;
  setHeard: (text: string) => void;
  setError: (text: string) => void;
};

export type VoiceCommandPipeline = {
  handleTranscript: (raw: string) => void;
  clearPending: () => void;
  dispose: () => void;
};

/** Ovozli buyruq quvurini yaratadi (ichki timer bilan). */
export function createVoiceCommandPipeline(deps: VoiceCommandPipelineDeps): VoiceCommandPipeline {
  let pending: number | null = null;

  const clearPending = () => {
    if (pending !== null) {
      window.clearTimeout(pending);
      pending = null;
    }
  };

  const sendCommand = (text: string) => {
    clearPending();
    deps.stopSpeaking();
    deps.setHeard(text);
    deps.setMode(deps.isWakeEnabled() ? "wake" : "command");
    deps.onCommand(text);
  };

  const armPendingCommand = () => {
    clearPending();
    deps.setMode("command");
    pending = window.setTimeout(() => {
      pending = null;
      deps.setMode(deps.isWakeEnabled() ? "wake" : "command");
    }, PENDING_COMMAND_MS);
  };

  const hasPending = () => Boolean(deps.hasPendingAction?.());

  const handleControl = (control: LocalVoiceControl) => {
    if (control === "confirm") {
      if (hasPending()) deps.onConfirm?.();
      else deps.setError("Tasdiqlash uchun ochiq amal yo‘q.");
      return;
    }
    if (control === "stop" || control === "cancel") {
      deps.stopSpeaking();
      /* Ochiq tasdiqlash bo‘lsa — «bekor qil» amalni ham bekor qiladi. */
      if (control === "cancel" && hasPending()) deps.onCancelAction?.();
      deps.setMode(deps.isWakeEnabled() ? "wake" : "command");
      return;
    }
    if (control === "repeat") {
      const last = deps.getLastAnswer();
      if (last) deps.speak(last);
      return;
    }
    if (control === "new") {
      deps.onNewChat();
      return;
    }
    sendCommand("Nima qila olasan?");
  };

  const handleTranscript = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const control = detectLocalControl(text);
    if (control) {
      handleControl(control);
      return;
    }
    if (!deps.isEnabled()) return;
    /* Yordamchi o‘z javobini o‘qiyapti — aks-sado buyruq bo‘lib ketmasin. */
    if (deps.isSpeaking()) return;
    if (deps.isBusy()) {
      deps.setError("Yordamchi band — javob tugagach qayta ayting.");
      return;
    }
    const parsed = extractVoiceCommand(text, deps.getWakeWords());
    if (deps.isWakeEnabled() && !parsed.wake) {
      /* Uyg‘otish so‘zi aytilmagan. Faqat «buyruq kutilmoqda» rejimida qabul qilamiz. */
      if (deps.getMode() === "command") sendCommand(text);
      else deps.setHeard(text);
      return;
    }
    if (parsed.wake && parsed.wakeOnly) {
      deps.setHeard(text);
      armPendingCommand();
      return;
    }
    sendCommand(text);
  };

  return { handleTranscript, clearPending, dispose: clearPending };
}
