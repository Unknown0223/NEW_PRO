export type CapabilityFlag = { id: string; allowed: boolean };

export type PromptLike = { text: string; tools?: string[] };

/** Capabilities kelmasa (hali yuklanmagan) — shablonlar qoladi. */
export function filterAssistantPrompts<T extends PromptLike>(
  items: T[],
  caps: CapabilityFlag[] | null
): T[] {
  if (!caps) return items;
  const allowed = new Set(caps.filter((c) => c.allowed).map((c) => c.id));
  return items.filter((item) => {
    if (!item.tools?.length) return allowed.size > 0;
    return item.tools.some((id) => allowed.has(id));
  });
}
