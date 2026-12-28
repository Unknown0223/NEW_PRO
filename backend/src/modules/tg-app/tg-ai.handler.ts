import { logger } from "../../config/logger";
import { tgChatAction, tgDownloadFile, tgGetFile, tgSend, tgSendAudio, tgSendVoice, type TgMessage } from "./tg-api";
import { askStaffAssistant } from "./tg-ai.ask";
import {
  clipAskQuestion,
  formatAiAnswerForTelegram,
  isStaffAskText,
  speakableAiAnswer,
  telegramVoiceFile,
  telegramWriteOnlyText,
  TG_VOICE_MAX_BYTES,
  TG_VOICE_MAX_SEC
} from "./tg-ai.pure";
import { speakTelegramAnswer, transcribeTelegramAudio } from "./tg-ai.speech";
import { resolveIdentity } from "./tg-identity";
import { dropIncoming, type ChatCtx } from "./tg-screen";
import { L } from "./tg-text";
import { esc } from "./tg-ui.pure";

async function replyText(ctx: ChatCtx, text: string): Promise<void> {
  await tgSend(ctx.chatId, text);
}

export async function tryStaffAssistantMessage(ctx: ChatCtx, msg: TgMessage): Promise<boolean> {
  const voice = telegramVoiceFile(msg);
  const typed = (msg.text ?? "").trim();
  if (!voice && !isStaffAskText(typed)) return false;

  const id = await resolveIdentity(ctx.tenantId, ctx.telegramId, ctx.row.active_client_id);
  if (id.kind !== "staff") return false;

  await dropIncoming(ctx, msg.message_id);
  await tgChatAction(ctx.chatId, "typing");

  let question = typed;
  if (voice) {
    if (voice.duration > TG_VOICE_MAX_SEC) {
      await replyText(ctx, L(ctx.lang, "Ovoz 90 soniyadan uzun. Qisqaroq yuboring yoki yozing.", "Голос длиннее 90 секунд. Пришлите короче или напишите текстом."));
      return true;
    }
    try {
      const meta = await tgGetFile(voice.fileId);
      if (!meta.file_path) throw new Error("no_path");
      if ((meta.file_size ?? 0) > TG_VOICE_MAX_BYTES) {
        await replyText(ctx, L(ctx.lang, "Ovoz fayli katta. Qisqaroq yuboring.", "Файл слишком большой. Пришлите короче."));
        return true;
      }
      const bytes = await tgDownloadFile(meta.file_path);
      if (bytes.length > TG_VOICE_MAX_BYTES) {
        await replyText(ctx, L(ctx.lang, "Ovoz fayli katta. Qisqaroq yuboring.", "Файл слишком большой. Пришлите короче."));
        return true;
      }
      const heard = await transcribeTelegramAudio({
        tenantId: ctx.tenantId,
        userId: id.user.id,
        bytes,
        mime: voice.mime,
        lang: ctx.lang
      });
      if (!heard) {
        await replyText(
          ctx,
          L(
            ctx.lang,
            "Ovozni tanib bo‘lmadi. Savolni matn qilib yozing. Ovoz uchun AI sozlamasida STT qo‘llab-quvvatlaydigan provayder kerak.",
            "Не удалось распознать голос. Напишите вопрос текстом. Для голоса нужен провайдер с STT в настройках ИИ."
          )
        );
        return true;
      }
      question = heard;
      await replyText(ctx, L(ctx.lang, `Eshitildi: <i>${esc(heard).slice(0, 240)}</i>`, `Распознано: <i>${esc(heard).slice(0, 240)}</i>`));
    } catch (e) {
      logger.warn({ err: e }, "tg-ai voice download failed");
      await replyText(ctx, L(ctx.lang, "Ovozni yuklab bo‘lmadi. Qayta yuboring yoki yozing.", "Не удалось скачать голос. Пришлите ещё раз или напишите."));
      return true;
    }
  }

  question = clipAskQuestion(question);
  const asked = await askStaffAssistant({
    staff: id,
    question,
    locale: ctx.lang,
    conversationId: `tg-${ctx.telegramId}`
  });
  if (!asked.ok) {
    if (asked.reason === "no_chat") {
      await replyText(ctx, L(ctx.lang, "Yordamchi ruxsati yo‘q. Accessda «Помощник — открыть чат» ni yoqing.", "Нет доступа к помощнику. Включите «Помощник — открыть чат»."));
      return true;
    }
    if (asked.reason === "write") {
      await replyText(ctx, telegramWriteOnlyText(ctx.lang));
      return true;
    }
    if (asked.reason === "rate") {
      await replyText(ctx, L(ctx.lang, "Juda ko‘p savol. Bir daqiqadan keyin yozing.", "Слишком много вопросов. Напишите через минуту."));
      return true;
    }
    await replyText(ctx, asked.message || L(ctx.lang, "Hozir javob berib bo‘lmadi. Keyinroq urinib ko‘ring.", "Сейчас ответить не удалось. Попробуйте позже."));
    return true;
  }

  const text = formatAiAnswerForTelegram(asked.answer, ctx.lang);
  await replyText(ctx, text);
  if (asked.answer.actions.length === 0) {
    const audio = await speakTelegramAnswer({
      tenantId: ctx.tenantId,
      userId: id.user.id,
      text: speakableAiAnswer(asked.answer)
    });
    if (audio) {
      const voiceOk = await tgSendVoice(ctx.chatId, audio.bytes, audio.mime).then(() => true).catch(() => false);
      if (!voiceOk && audio.mime.includes("mpeg")) await tgSendAudio(ctx.chatId, audio.bytes).catch(() => undefined);
    }
  }
  return true;
}
