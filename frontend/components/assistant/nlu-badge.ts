export type AiNluSource = "rules" | "local" | "llm" | "mixed";

export function nluBadgeLabel(source?: string | null): string | null {
  if (source === "rules") return "Lokal";
  if (source === "local") return "Model";
  if (source === "llm") return "LLM";
  if (source === "mixed") return "aralash";
  return null;
}
