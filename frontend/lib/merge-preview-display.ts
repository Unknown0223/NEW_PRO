import type { ClientRefDisplayMaps } from "@/lib/client-ref-display-maps";

export function mergePreviewFieldText(
  fieldKey: string,
  raw: string,
  maps: ClientRefDisplayMaps | undefined,
  stored: {
    sales_channel?: string | null;
    client_type_code?: string | null;
    client_format?: string | null;
    category?: string | null;
  }
): string {
  if (!maps || raw === "—") return raw;
  if (fieldKey === "channel") {
    const code = stored.sales_channel?.trim();
    return (code && maps.salesChannel?.[code]) || raw;
  }
  if (fieldKey === "ctype") {
    const code = stored.client_type_code?.trim();
    return (code && maps.clientType?.[code]) || raw;
  }
  if (fieldKey === "fmt") {
    const code = stored.client_format?.trim();
    return (code && maps.clientFormat?.[code]) || raw;
  }
  if (fieldKey === "cat") {
    const code = stored.category?.trim();
    return (code && maps.category?.[code]) || raw;
  }
  return raw;
}
