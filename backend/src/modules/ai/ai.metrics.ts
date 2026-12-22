/**
 * AI Assistant — Prometheus ko‘rsatkichlari (Faza 2.5).
 *
 * `prom-client` allaqachon loyihada ishlatiladi (web-vitals). Bu yerda
 * global registrga yozamiz — mavjud `/metrics` endpoint avtomatik ko‘rsatadi.
 *
 * Metrikalar:
 *  - `salec_ai_requests_total{kind,status}` — savol/tasdiqlash/eksport soni;
 *  - `salec_ai_request_duration_seconds{kind}` — javob vaqti (gistogramma);
 *  - `salec_ai_quota_denied_total{kind,period}` — chegaraga urilishlar;
 *  - `salec_ai_quota_used{kind}` — oxirgi ko‘rilgan sarf (gauge).
 */
import client from "prom-client";

const registry = client.register;

function counter(name: string, help: string, labelNames: string[]) {
  const existing = registry.getSingleMetric(name);
  if (existing) return existing as client.Counter<string>;
  return new client.Counter({ name, help, labelNames, registers: [registry] });
}

function histogram(name: string, help: string, labelNames: string[]) {
  const existing = registry.getSingleMetric(name);
  if (existing) return existing as client.Histogram<string>;
  return new client.Histogram({
    name,
    help,
    labelNames,
    buckets: [0.1, 0.25, 0.5, 1, 2, 5, 10],
    registers: [registry]
  });
}

function gauge(name: string, help: string, labelNames: string[]) {
  const existing = registry.getSingleMetric(name);
  if (existing) return existing as client.Gauge<string>;
  return new client.Gauge({ name, help, labelNames, registers: [registry] });
}

const requests = counter("salec_ai_requests_total", "AI so‘rovlari soni", ["kind", "status"]);
const duration = histogram("salec_ai_request_duration_seconds", "AI javob vaqti", ["kind"]);
const denied = counter("salec_ai_quota_denied_total", "Kvota rad etishlari", ["kind", "period"]);
const used = gauge("salec_ai_quota_used", "Kunlik/oylik sarf", ["kind", "period"]);

/** So‘rov yakunlandi: `kind` = ask|confirm|export, `status` = ok|denied|error. */
export function recordAiRequest(kind: string, status: string, durationMs?: number): void {
  try {
    requests.inc({ kind, status });
    if (typeof durationMs === "number" && durationMs >= 0) {
      duration.observe({ kind }, durationMs / 1000);
    }
  } catch {
    /* Metrika hech qachon so‘rovni buzmaydi. */
  }
}

/** Chegara tugadi (429). */
export function recordQuotaDenied(kind: string, period: "day" | "month" = "day"): void {
  try {
    denied.inc({ kind, period });
  } catch {
    /* jim */
  }
}

/** Sarf ko‘rsatkichi (capabilities chaqirilganda yangilanadi). */
export function recordQuotaUsed(kind: string, value: number, period: "day" | "month" = "day"): void {
  try {
    used.set({ kind, period }, value);
  } catch {
    /* jim */
  }
}
