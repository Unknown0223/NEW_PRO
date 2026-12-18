/**
 * AI Assistant — OpenAI-compatible LLM client + multi-provider failover.
 *
 * Faqat JSON plan taklif qiladi. Noma’lum intent / xato → null (rules fallback).
 */
import { decryptApiKey } from "./ai.providers.crypto";
import {
  envFallbackRuntime,
  pickRuntimeProviders
} from "./ai.providers.pure";
import {
  loadAiAssistantSettings,
  persistRemappedProviderModels,
  updateProviderHealth
} from "./ai.providers.store";
import type { AiProviderRuntime } from "./ai.providers.types";
import { remapProviderModel } from "./ai.providers.pure";

export type LlmPlanProposal = {
  intent: string;
  params: Record<string, unknown>;
  providerId: string;
  providerName: string;
};

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

function timeoutMs(): number {
  const n = Number(process.env.ASSISTANT_LLM_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 2000 ? Math.floor(n) : 20_000;
}

function maxTokens(): number {
  const n = Number(process.env.ASSISTANT_LLM_MAX_TOKENS);
  return Number.isFinite(n) && n >= 64 ? Math.floor(n) : 800;
}

function isRetryableStatus(status: number): boolean {
  /* 404 model_not_found — boshqa model/provayderga o‘tish uchun retryable. */
  return (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    status === 404 ||
    status === 408 ||
    status === 429 ||
    status >= 500
  );
}

type ChatOpts = {
  /** Probe: json_object majburiy emas (gpt-oss reasoning bo‘sh content berishi mumkin). */
  jsonMode?: boolean;
  maxTokens?: number;
};

/**
 * HTTP status → foydalanuvchiga tushunarli xato (sozlamalar «Tekshirish»
 * va LLM xatolari uchun). Doim status kodini saqlaydi.
 */
export function friendlyProviderError(status: number, snippet?: string): string {
  const tail = snippet ? ` Tafsilot: ${snippet.slice(0, 140)}` : "";
  switch (status) {
    case 401:
      return `API key noto‘g‘ri yoki muddati tugagan (HTTP 401). Sozlamalarda API kalitingizni tekshiring.${tail}`;
    case 402:
      return `Balans yetarli emas (HTTP 402). Provayder hisobini to‘ldiring.${tail}`;
    case 403:
      return `API key‘ga ruxsat yo‘q (HTTP 403). Kalit to‘g‘ri modelga ruxsatga ega emas.${tail}`;
    case 404:
      return `Model yoki endpoint topilmadi (HTTP 404). Base URL va model nomini tekshiring.${tail}`;
    case 408:
      return `Server javob bermadi (HTTP 408 timeout). Keyinroq qayta urinib ko‘ring.${tail}`;
    case 429:
      return `So‘rovlar limiti oshdi (HTTP 429). Bir necha daqiqadan keyin qayta urinib ko‘ring.${tail}`;
    case 500:
    case 502:
    case 503:
    case 504:
      return `Provayder serverida xatolik (HTTP ${status}). Vaqtincha — so‘rov boshqa provayderga o‘tkaziladi.${tail}`;
    default:
      return `Provayder xatolik berdi (HTTP ${status}).${tail}`;
  }
}

async function chatCompletion(
  provider: AiProviderRuntime,
  messages: ChatMessage[],
  opts: ChatOpts = {}
): Promise<
  { ok: true; text: string; status: number } | { ok: false; error: string; retryable: boolean; status?: number }
> {
  const url = `${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs());
  const jsonMode = opts.jsonMode !== false;
  const tokens = opts.maxTokens ?? maxTokens();
  const model = remapProviderModel(provider.baseUrl, provider.model);
  try {
    const body: Record<string, unknown> = {
      model,
      temperature: 0,
      max_tokens: tokens,
      messages
    };
    if (jsonMode) body.response_format = { type: "json_object" };
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`
      },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const snippet = errBody.slice(0, 200).replace(/\s+/g, " ");
      return {
        ok: false,
        error: friendlyProviderError(res.status, snippet),
        retryable: isRetryableStatus(res.status),
        status: res.status
      };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null; reasoning?: string | null } }>;
    };
    const msg = json.choices?.[0]?.message;
    const text = (msg?.content ?? "").trim() || (msg?.reasoning ?? "").trim();
    if (!text) return { ok: false, error: "Bo‘sh javob", retryable: true, status: res.status };
    return { ok: true, text, status: res.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "network error";
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      error: aborted
        ? `Server javob bermadi (timeout ${Math.round(timeoutMs() / 1000)}s). Keyinroq qayta urinib ko‘ring.`
        : `Ulanishda xatolik: ${msg}. Base URL va tarmoqni tekshiring.`,
      retryable: true
    };
  } finally {
    clearTimeout(timer);
  }
}

function parseProposal(text: string): { intent: string; params: Record<string, unknown> } | null {
  try {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const obj = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    const intent = typeof obj.intent === "string" ? obj.intent.trim() : "";
    if (!intent) return null;
    const params =
      obj.params != null && typeof obj.params === "object" && !Array.isArray(obj.params)
        ? (obj.params as Record<string, unknown>)
        : {};
    return { intent, params };
  } catch {
    return null;
  }
}

/** Intent → majburiy/ixtiyoriy param sxemasi (LLM uchun qisqa qo‘llanma). */
const INTENT_PARAM_SCHEMAS: Record<string, string> = {
  overview: "params: {} (4 ta umumiy hisobot chaqiriladi)",
  "dashboard.stats": "params: {}",
  "dashboard.finance": "params: {}",
  "sales.summary": "params: {from, to} — YYYY-MM-DD",
  "sales.trend": "params: {from, to}",
  "sales.by_agent": "params: {from, to, limit?}",
  "sales.by_product": "params: {from, to, limit?}",
  "sales.by_client": "params: {from, to, limit?, search?}",
  "payments.list": "params: {from, to, limit?, search?}",
  "orders.list": "params: {search?, status?, from?, to?, limit?}",
  "orders.detail": "params: {order_id} — butun raqam",
  "returns.list": "params: {from, to, limit?}",
  "returns.detail": "params: {return_id}",
  "clients.list": "params: {search?, limit?}",
  "products.list": "params: {search?, limit?}",
  "staff.list": "params: {search?, limit?}",
  "tasks.list": "params: {search?, limit?}",
  "payroll.list": "params: {year, month} — joriy yil/oy",
  "stock.balances": "params: {search?, limit?}",
  "stock.transfer": "params: {from, to, limit?}",
  "consignment.list": "params: {from, to, limit?}",
  "tabel.list": "params: {year, month, search?}",
  "tabel.marks": "params: {year, month, search?}",
  "reports.visits": "params: {from, to, limit?}",
  "kpi.plan": "params: {from, to, limit?}",
  "branch.stats": "params: {branch_id?, from?, to?}",
  "inventory.turnover": "params: {from, to, limit?}",
  "price.matrix": "params: {search?, limit?}",
  "price.as-of": "params: {search?, as_of?, limit?}",
  "finance.receivables": "params: {search?, limit?}",
  "finance.cashflow": "params: {from, to, cash_desk_id?}",
  "finance.pnl": "params: {from, to}",
  "finance.expenses": "params: {from, to, limit?}",
  "finance.expenses_summary": "params: {from, to}",
  "finance.cash_desks": "params: {}",
  "help.capabilities": "params: {}",
  "write.set_price": "params: {product_id?|sku?|search?, price, price_type: retail|wholesale|optom|gros|cost}",
  "write.order_status": "params: {order_id, status} — status: tasdiqlandi|bekor|yuborildi|...",
  "write.create_employee": "params: {first_name, login, password, phone?}",
  "write.update_employee": "params: {agent_id|search, is_active?}",
  "write.create_client": "params: {name, phone?}",
  "write.update_client": "params: {client_id|search, name?}",
  "write.create_product": "params: {sku, name, price?}",
  "write.update_product": "params: {product_id?|sku?|search, name?|price?}",
  "write.create_task": "params: {title, assignee?|search?}",
  "write.update_settings": "params: {key, value} — masalan {\"company_name\": \"...\"}"
};

const FEW_SHOT_EXAMPLES: Array<{ q: string; a: string }> = [
  { q: "Bugun savdo qancha bo‘ldi?", a: `{"intent":"sales.summary","params":{"from":"${todayPlaceholder()}","to":"${todayPlaceholder()}"}}` },
  { q: "Oxirgi 7 kun to‘lovlar", a: `{"intent":"payments.list","params":{"from":"${todayPlaceholder(-7)}","to":"${todayPlaceholder()}"}}` },
  { q: "Ombordagi qoldiq", a: `{"intent":"stock.balances","params":{}}` },
  { q: "Buyurtma #42 tafsilotlari", a: `{"intent":"orders.detail","params":{"order_id":42}}` },
  { q: "Ish haqi shu oy", a: `{"intent":"payroll.list","params":{"year":2026,"month":11}}` },
  { q: "Nima qila olasan?", a: `{"intent":"help.capabilities","params":{}}` }
];

function todayPlaceholder(offsetDays = 0): string {
  // Prompt yozilishida bir marta hisoblanadi (testlar uchun barqaror format).
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function buildLlmSystemPrompt(intentCatalog: string[], today: string): string {
  const schemas = intentCatalog
    .map((name) => `- ${name}: ${INTENT_PARAM_SCHEMAS[name] ?? "params: {}"}`)
    .join("\n");
  const shots = FEW_SHOT_EXAMPLES.map((s) => `Savol: ${s.q}\nJavob: ${s.a}`).join("\n");
  return [
    "Siz SalesArena (SALEC) savdo-sotuv tizimining AI yordamchisisiz.",
    "Vazifangiz — foydalanuvchi savolini to‘g‘ri intentga xos JSON planaga aylantirish.",
    "",
    "QAT’IY QOIDALAR:",
    "1. Faqat JSON qaytaring: {\"intent\":\"...\",\"params\":{...}}. Boshqa matn, markdown, SQL, URL, izoh yozmang.",
    "2. Intent faqat ro‘yxatdagi nomlardan biri bo‘lishi shart.",
    "3. Sana parametrlari doim YYYY-MM-DD formatida.",
    "4. Savolda aniq sana/raqam bo‘lmasa — parametrdan tashqari qoldiring (boshqa to‘ldiriladi).",
    `5. Bugungi sana (Asia/Tashkent): ${today}.`,
    "",
    "INTENTLAR VA PARAM SXEMALARI:",
    schemas,
    "",
    "MISOLLAR (shu uslubda javob bering):",
    shots,
    "",
    "Noma’lum / yordam so‘rovi → {\"intent\":\"help.capabilities\",\"params\":{}}"
  ].join("\n");
}

async function orderedProviders(tenantId: number): Promise<AiProviderRuntime[]> {
  const stored = await loadAiAssistantSettings(tenantId);
  const list = pickRuntimeProviders(stored);
  const env = envFallbackRuntime();
  if (env && list.length === 0) return [env];
  if (env) return [...list, env];
  return list;
}

/**
 * Birinchi muvaffaqiyatli provayderdan JSON plan.
 * Ulanish uzilsa / kvota / 5xx → keyingisiga avtomatik.
 */
export async function proposePlanFromLlm(input: {
  tenantId: number;
  question: string;
  today: string;
  intentCatalog: string[];
  /** Oldingi suhbat xabarlari (kontekst uchun, oxirgi 6 ta). */
  history?: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<LlmPlanProposal | null> {
  const providers = await orderedProviders(input.tenantId);
  if (!providers.length) return null;

  const messages: ChatMessage[] = [
    { role: "system", content: buildLlmSystemPrompt(input.intentCatalog, input.today) }
  ];
  for (const item of (input.history ?? []).slice(-6)) {
    const content = item.text.slice(0, 400);
    if (!content) continue;
    messages.push({ role: item.role === "assistant" ? "assistant" : "user", content });
  }
  messages.push({ role: "user", content: input.question.slice(0, 1000) });

  for (const provider of providers) {
    const result = await chatCompletion(provider, messages);
    if (result.ok) {
      const parsed = parseProposal(result.text);
      if (!parsed || !input.intentCatalog.includes(parsed.intent)) {
        await updateProviderHealth(input.tenantId, provider.id, {
          ok: false,
          error: parsed ? `unknown intent: ${parsed.intent}` : "invalid json"
        });
        continue;
      }
      await updateProviderHealth(input.tenantId, provider.id, { ok: true });
      return {
        intent: parsed.intent,
        params: parsed.params,
        providerId: provider.id,
        providerName: provider.name
      };
    }
    if (result.retryable) {
      await updateProviderHealth(input.tenantId, provider.id, { ok: false, error: result.error });
      continue;
    }
    await updateProviderHealth(input.tenantId, provider.id, { ok: false, error: result.error });
  }
  return null;
}

/** Sozlamalar «Tekshirish» tugmasi — bitta yoki barcha (failover tartibida). */
export async function probeProviders(input: {
  tenantId: number;
  providerId?: string;
}): Promise<Array<{ id: string; name: string; ok: boolean; error?: string; ms: number; httpStatus?: number }>> {
  const stored = await persistRemappedProviderModels(input.tenantId);
  let list: AiProviderRuntime[] = pickRuntimeProviders({
    ...stored,
    providers: stored.providers.map((p) => ({ ...p, cooldownUntil: null }))
  });
  const env = envFallbackRuntime();
  if (env && !list.some((p) => p.id === env.id)) list = [...list, env];
  if (input.providerId) {
    list = list.filter((p) => p.id === input.providerId);
    if (!list.length) {
      const row = stored.providers.find((p) => p.id === input.providerId);
      if (row?.baseUrl && row.model) {
        const baseUrl = row.baseUrl.replace(/\/+$/, "");
        list = [
          {
            id: row.id,
            name: row.name,
            baseUrl,
            model: remapProviderModel(baseUrl, row.model),
            apiKey: decryptApiKey(row.apiKeyEnc) || "no-key",
            priority: row.priority
          }
        ];
      }
    }
  }

  const out: Array<{ id: string; name: string; ok: boolean; error?: string; ms: number; httpStatus?: number }> = [];
  for (const provider of list) {
    const started = Date.now();
    /* Probe: oddiy ping — json_object + past max_tokens gpt-oss da bo‘sh javob beradi. */
    const noKey = !provider.apiKey || provider.apiKey === "no-key";
    const result = noKey
      ? {
          ok: false as const,
          error:
            "API kiritilmagan. Sozlamalarda provayder uchun API kiriting yoki tarmoqda env orqali belgilang.",
          retryable: false
        }
      : await chatCompletion(
          provider,
          [
            { role: "system", content: "Reply with the single word: pong" },
            { role: "user", content: "ping" }
          ],
          { jsonMode: false, maxTokens: 256 }
        );
    const ms = Date.now() - started;
    if (result.ok) {
      await updateProviderHealth(input.tenantId, provider.id, { ok: true });
      out.push({ id: provider.id, name: provider.name, ok: true, ms, httpStatus: result.status });
    } else {
      await updateProviderHealth(input.tenantId, provider.id, { ok: false, error: result.error });
      out.push({
        id: provider.id,
        name: provider.name,
        ok: false,
        error: result.error,
        ms,
        httpStatus: "status" in result ? result.status : undefined
      });
    }
  }
  return out;
}
