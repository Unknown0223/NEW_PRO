import { logger } from "../../config/logger";
import { orderedProviders } from "../ai/ai.llm";
import type { AiProviderRuntime } from "../ai/ai.providers.types";
import { audioEndpoint, audioFilename, sttModelFor, ttsModelFor, ttsVoiceFor } from "./tg-ai.pure";

async function providersFor(tenantId: number, userId: number): Promise<AiProviderRuntime[]> {
  return orderedProviders(tenantId, userId);
}

export async function transcribeTelegramAudio(input: {
  tenantId: number;
  userId: number;
  bytes: Buffer;
  mime: string;
  lang: "uz" | "ru";
}): Promise<string | null> {
  const providers = await providersFor(input.tenantId, input.userId);
  const filename = audioFilename(input.mime);
  for (const p of providers) {
    try {
      const form = new FormData();
      form.append("file", new Blob([new Uint8Array(input.bytes)], { type: input.mime || "audio/ogg" }), filename);
      form.append("model", sttModelFor(p.baseUrl));
      form.append("language", input.lang);
      const res = await fetch(audioEndpoint(p.baseUrl, "transcriptions"), {
        method: "POST",
        headers: { authorization: `Bearer ${p.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(45_000)
      });
      if (!res.ok) continue;
      const body = (await res.json().catch(() => null)) as { text?: string } | null;
      const text = body?.text?.trim();
      if (text) return text;
    } catch (e) {
      logger.debug({ err: e, provider: p.id }, "tg-ai stt failed");
    }
  }
  return null;
}

export async function speakTelegramAnswer(input: {
  tenantId: number;
  userId: number;
  text: string;
}): Promise<{ bytes: Buffer; mime: string } | null> {
  const spoken = input.text.trim();
  if (!spoken) return null;
  const providers = await providersFor(input.tenantId, input.userId);
  for (const p of providers) {
    for (const format of ["opus", "mp3"] as const) {
      try {
        const res = await fetch(audioEndpoint(p.baseUrl, "speech"), {
          method: "POST",
          headers: {
            authorization: `Bearer ${p.apiKey}`,
            "content-type": "application/json"
          },
          body: JSON.stringify({
            model: ttsModelFor(),
            voice: ttsVoiceFor(),
            input: spoken.slice(0, 400),
            response_format: format
          }),
          signal: AbortSignal.timeout(30_000)
        });
        if (!res.ok) continue;
        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.length > 200) return { bytes, mime: format === "opus" ? "audio/ogg" : "audio/mpeg" };
      } catch (e) {
        logger.debug({ err: e, provider: p.id, format }, "tg-ai tts failed");
      }
    }
  }
  return null;
}
