/**
 * AI Assistant — HTTP marshrutlar.
 *
 * POST /api/:slug/ai/ask        — savol → plan → bajarish (yoki preview token)
 * POST /api/:slug/ai/confirm    — bir martalik token orqali amalni bajarish
 * GET  /api/:slug/ai/capabilities — foydalanuvchiga ruxsat berilgan tool’lar
 * GET  /api/:slug/ai/examples   — misol savollar
 * GET  /api/:slug/ai/exports/:token — xlsx/csv faylni yuklab olish
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { AI_CONFIG } from "./ai.config";
import { handleAiAsk } from "./ai.ask";
import { runTool } from "./ai.exec";
import { handleConfirm } from "./ai.confirm";
import { verifyToken, tokenBelongsTo } from "./ai.token";
import { claimOnce } from "./ai.store";
import { buildCsv, buildXlsx, exportFilename } from "./ai.export";
import { auditAi } from "./ai.audit";
import { answerFromRun } from "./ai.answer";
import { getTool, listCapabilities, AI_EXAMPLES } from "./ai.registry";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import { loadPermissionState } from "./ai.guard";
import { registerAiProviderRoutes } from "./ai.providers.route";
import { normalizeVoiceCommand } from "./ai.voice";
import {
  CONTROL_SPEECH,
  canceledSpeech,
  detectTextLanguage,
  emptySpeech,
  langFromLocale,
  voiceLocale,
  wakeSpeech
} from "./ai.language";
import { enrichAnswer } from "./ai.enrich";
import { peekQuota } from "./ai.quota";
import { actorOf, bad, limitsOf, takeQuota } from "./ai.route.context";
import { registerAiGovernanceRoutes } from "./ai.route.governance";
import type { AiActor, AiAnswer, AiTableResult } from "./ai.types";

const AskBody = z.object({
  question: z.string().trim().min(1).max(1000).optional(),
  exportFormat: z.enum(["xlsx", "csv"]).optional(),
  /** Brauzerda aytilgan buyruq — tarixda «ovozli» deb yoziladi. */
  voice: z.boolean().optional()
});

const ConfirmBody = z.object({
  token: z.string().min(1),
  /** Natija ovozli matni qaysi tilda bo‘lishi (ovozli tasdiqlash uchun). */
  lang: z.enum(["uz", "ru", "en"]).optional()
});

/**
 * Ovozli buyruq: brauzer ASR bergan matn. Uyg‘otish so‘zi va boshqaruv
 * buyruqlari shu yerda ajratiladi, keyin oddiy `ask` oqimi ishlaydi.
 */
const VoiceBody = z.object({
  transcript: z.string().trim().min(1).max(1600),
  lang: z.string().trim().max(16).optional(),
  exportFormat: z.enum(["xlsx", "csv"]).optional()
});

/** Boshqaruv kalitlari (capabilities uchun). */
const CONTROL_KEYS = Object.keys(CONTROL_SPEECH);

/** Joriy sarf holati (capabilities uchun): to‘rt tur bo‘yicha. */
async function usageSnapshot(actor: AiActor) {
  const limits = await limitsOf(actor.tenantId, actor.role);
  const kinds = ["ask", "write", "voice", "export"] as const;
  const entries = await Promise.all(
    kinds.map(async (kind) => {
      const state = await peekQuota({
        tenantId: actor.tenantId,
        userId: actor.userId as number,
        kind,
        limit: limits[kind]
      });
      return [kind, state] as const;
    })
  );
  return Object.fromEntries(entries) as Record<
    (typeof kinds)[number],
    Awaited<ReturnType<typeof peekQuota>>
  >;
}

export async function registerAiRoutes(app: FastifyInstance): Promise<void> {
  await registerAiProviderRoutes(app);
  await registerAiGovernanceRoutes(app);

  app.post("/api/:slug/ai/ask", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const permState = await loadPermissionState(actor);
    if (!hasAssistantChat(permState)) {
      return bad(reply, request, 403, "ForbiddenPermission", "Помощник ruxsati yo‘q");
    }
    const parsed = AskBody.safeParse(request.body);
    if (!parsed.success) {
      return bad(reply, request, 400, "ValidationError", "Savol maydoni kerak");
    }
    /* Kunlik chegara: savol (ovozli buyruq — ovoz chegarasidan). */
    if (!(await takeQuota(request, reply, actor, parsed.data.voice ? "voice" : "ask"))) return;
    return handleAiAsk({
      app,
      request,
      reply,
      actor,
      question: parsed.data.question ?? "",
      exportFormat: parsed.data.exportFormat,
      spoken: parsed.data.voice,
      bad: (status, code, message) => bad(reply, request, status, code, message)
    });
  });

  app.get("/api/:slug/ai/voice", { preHandler: [jwtAccessVerify] }, async (_request, reply) => {
    return reply.send({
      wakeWords: AI_CONFIG.voiceWakeWords,
      languages: ["uz-UZ", "ru-RU", "en-US"],
      maxTranscript: AI_CONFIG.voiceMaxTranscript,
      controls: CONTROL_KEYS
    });
  });

  app.post("/api/:slug/ai/voice", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const permState = await loadPermissionState(actor);
    if (!hasAssistantChat(permState)) {
      return bad(reply, request, 403, "ForbiddenPermission", "Помощник ruxsati yo‘q");
    }
    const parsed = VoiceBody.safeParse(request.body);
    if (!parsed.success) {
      return bad(reply, request, 400, "ValidationError", "Ovozli buyruq matni kerak");
    }
    /* Kunlik chegara: ovozli buyruq. */
    const voiceLang = parsed.data.lang ? langFromLocale(parsed.data.lang) : "uz";
    if (!(await takeQuota(request, reply, actor, "voice", voiceLang))) return;
    const recognized = normalizeVoiceCommand(parsed.data.transcript, {
      wakeWords: AI_CONFIG.voiceWakeWords
    });
    const normalized = recognized.normalized.slice(0, AI_CONFIG.voiceMaxTranscript);
    /* Til: brauzer aytgan bo‘lsa — o‘shanisi, aks holda matndan aniqlanadi. */
    const langCode = parsed.data.lang
      ? langFromLocale(parsed.data.lang)
      : detectTextLanguage(recognized.transcript);
    const lang = voiceLocale(langCode);
    const meta = {
      transcript: recognized.transcript.slice(0, 1600),
      normalized,
      wakeWord: recognized.wakeWord,
      lang,
      langCode
    };

    if (recognized.wakeOnly) {
      return reply.send({
        kind: "wake",
        ...meta,
        title: "Tinglayapman",
        speech: wakeSpeech(langCode)
      });
    }
    if (recognized.empty) {
      return reply.send({
        kind: "empty",
        ...meta,
        title: "Buyruq eshitilmadi",
        speech: emptySpeech(langCode)
      });
    }
    if (recognized.control) {
      const controlSpeech =
        recognized.control === "cancel"
          ? canceledSpeech(langCode)
          : CONTROL_SPEECH[recognized.control][langCode];
      return reply.send({
        kind: "control",
        control: recognized.control,
        ...meta,
        title: "Boshqaruv buyrug‘i",
        speech: controlSpeech
      });
    }
    return handleAiAsk({
      app,
      request,
      reply,
      actor,
      question: recognized.command,
      exportFormat: parsed.data.exportFormat,
      voice: meta,
      bad: (status, code, message) => bad(reply, request, status, code, message)
    });
  });

  app.post("/api/:slug/ai/confirm", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const parsed = ConfirmBody.safeParse(request.body);
    if (!parsed.success) return bad(reply, request, 400, "ValidationError", "Token kerak");
    /* Kunlik chegara: tasdiqlangan (bajarilgan) amal. */
    if (!(await takeQuota(request, reply, actor, "write", parsed.data.lang ?? "uz"))) return;
    const { answer, denied } = await handleConfirm(app, actor, parsed.data);
    /* Tasdiqlash natijasi ham to‘liq shaklda qaytadi: faktlar, keyingi
         qadamlar va ovozli matn (ovozli tasdiqlashda o‘qiladi). */
    const langCode = parsed.data.lang;
    return reply.send(
      enrichAnswer({
        answer: answer as AiAnswer,
        question: "",
        voice: langCode
          ? {
              transcript: "",
              normalized: "",
              lang: voiceLocale(langCode),
              langCode
            }
          : undefined
      })
    );
  });

  app.get(
    "/api/:slug/ai/capabilities",
    { preHandler: [jwtAccessVerify] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const actor = actorOf(request);
      if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
      const state = await loadPermissionState(actor);
      const chat = hasAssistantChat(state);
      return reply.send({
        capabilities: chat ? listCapabilities(state) : [],
        writeEnabled: AI_CONFIG.writeEnabled,
        voice: {
          wakeWords: AI_CONFIG.voiceWakeWords,
          languages: ["uz-UZ", "ru-RU", "en-US"],
          maxTranscript: AI_CONFIG.voiceMaxTranscript
        },
        features: {
          chat,
          reports: state.unrestricted || state.keys.has("assistant.reports.view"),
          tasksView: state.unrestricted || state.keys.has("assistant.tasks.view"),
          tasksCreate: state.unrestricted || state.keys.has("assistant.tasks.create")
        },
        /* Kunlik chegaralar va joriy sarf (UI indikatori shundan). */
        limits: await limitsOf(actor.tenantId, actor.role),
        usage: chat && actor.userId ? await usageSnapshot(actor) : null
      });
    }
  );

  app.get("/api/:slug/ai/examples", { preHandler: [jwtAccessVerify] }, async (_request, reply) => {
    return reply.send({ examples: AI_EXAMPLES });
  });

  app.get(
    "/api/:slug/ai/exports/:token",
    { preHandler: [jwtAccessVerify] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const actor = actorOf(request);
      if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
      const token = (request.params as { token: string }).token;
      const verified = verifyToken(token);
      if (!verified.ok || verified.payload.kind !== "export") {
        return bad(
          reply,
          request,
          400,
          "ValidationError",
          "Eksport tokeni noto‘g‘ri yoki muddati tugagan"
        );
      }
      const payload = verified.payload;
      if (!tokenBelongsTo(payload, actor.userId, actor.tenantId)) {
        return bad(reply, request, 403, "ForbiddenRole", "Token boshqa foydalanuvchiga tegishli");
      }
      /* Kunlik chegara: eksport (token tekshirilgandan keyin). */
      if (!(await takeQuota(request, reply, actor, "export"))) return;
      const ok = await claimOnce(
        payload.jti,
        Math.max(1, Math.floor((payload.exp - Date.now()) / 1000))
      );
      if (!ok) return bad(reply, request, 400, "ValidationError", "Token allaqachon ishlatilgan");

      const runs: Array<{ tool: string; payload: unknown }> = [];
      for (const call of payload.calls ?? []) {
        const tool = getTool(call.tool);
        if (!tool) continue;
        const run = await runTool(app, actor, tool, call.params);
        if (run.status === "ok") runs.push({ tool: tool.id, payload: run.payload });
      }
      const groups: AiTableResult[] = runs.flatMap((r) => {
        const g = answerFromRun({
          actor,
          toolId: r.tool,
          run: {
            tool: r.tool,
            status: "ok",
            statusCode: 200,
            payload: r.payload,
            message: undefined,
            durationMs: 0
          },
          intent: "export",
          slots: {},
          maxRows: AI_CONFIG.maxExportRows
        }).groups?.[0];
        if (!g) return [];
        return [{ title: g.title, summary: g.summary ?? "", columns: g.columns, rows: g.rows }];
      });
      const title = `AI hisoboti (${new Date().toISOString().slice(0, 10)})`;
      let buffer: Buffer;
      let filename: string;
      let contentType: string;
      const wantCsv = payload.params?.fmt === "csv";
      if (wantCsv) {
        const out = buildCsv(groups, title);
        buffer = Buffer.from(out.content, "utf8");
        filename = exportFilename(title, "csv");
        contentType = "text/csv; charset=utf-8";
      } else {
        const out = await buildXlsx(
          groups,
          title,
          groups.map((g) => g.summary || "")
        );
        buffer = out.buffer;
        filename = exportFilename(title, "xlsx");
        contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      }
      void auditAi({
        actor,
        action: "export",
        status: "ok",
        rows: groups.reduce((n, g) => n + g.rows.length, 0)
      });
      return reply
        .header("Content-Type", contentType)
        .header("Content-Disposition", `attachment; filename="${filename}"`)
        .send(buffer);
    }
  );
}
