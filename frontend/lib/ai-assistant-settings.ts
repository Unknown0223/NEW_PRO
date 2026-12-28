import type { AiProviderDraft, AiProviderTier } from "@/components/settings/ai-assistant-provider-card";

export type AiProviderSaveRow = {
  id?: string;
  name: string;
  tier: AiProviderTier;
  baseUrl: string;
  model: string;
  enabled: boolean;
  priority: number;
  clearApiKey?: boolean;
  apiKey?: string | null;
};

export function removeProviderDraft(providers: AiProviderDraft[], id: string): AiProviderDraft[] {
  return providers.filter((p) => p.id !== id);
}

export function shouldPersistProviderRemove(id: string): boolean {
  return !id.startsWith("new_");
}

export function toAiProviderSaveBody(
  enabled: boolean,
  providers: AiProviderDraft[]
): { enabled: boolean; providers: AiProviderSaveRow[] } {
  return {
    enabled,
    providers: providers.map((p, idx) => ({
      id: p.id.startsWith("new_") ? undefined : p.id,
      name: p.name.trim(),
      tier: p.tier,
      baseUrl: p.baseUrl.trim(),
      model: p.model.trim(),
      enabled: p.enabled,
      priority: p.priority || idx + 1,
      ...(p.clearApiKey ? { clearApiKey: true, apiKey: null } : {}),
      ...(p.apiKey.trim() ? { apiKey: p.apiKey.trim() } : {})
    }))
  };
}
