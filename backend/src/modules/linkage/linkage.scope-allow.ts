import type { LinkageConstraintScope } from "./linkage.types";

/** Return-ombor-only (`open_routing_masters`) — mijoz cheklovi yo‘q. */
export function scopeAllowsClient(scope: LinkageConstraintScope, clientId: number): boolean {
  if (!scope.constrained || scope.open_routing_masters) return true;
  return scope.client_ids.includes(clientId);
}

export function scopeClientIdsFilter(scope: LinkageConstraintScope): number[] | undefined {
  if (!scope.constrained || scope.open_routing_masters) return undefined;
  return scope.client_ids;
}
