import type { FastifyRequest } from "fastify";
import { MOBILE_FIELD_ROLE_NAMES } from "../../lib/constants";
import { ADMIN_AND_OPERATOR_LIKE_ROLES } from "../../lib/tenant-user-roles";
import { getAccessUser } from "../auth/auth.prehandlers";

/** GPS monitoring: collector ham o‘z pingini yuboradi. */
export const LOCATION_PING_POST_ROLES = [
  ...MOBILE_FIELD_ROLE_NAMES,
  "collector",
  ...ADMIN_AND_OPERATOR_LIKE_ROLES
] as const;

export function parseFieldUserId(request: FastifyRequest): number | null {
  const viewer = getAccessUser(request);
  const uid = Number.parseInt(viewer.sub, 10);
  return Number.isFinite(uid) && uid > 0 ? uid : null;
}

type PingTarget =
  | { ok: true; agentId: number; selfPing: boolean }
  | { ok: false; status: number; code: string };

/** agent/expeditor — faqat self; supervisor/collector — self yoki agent_id. */
export function resolveLocationPingTarget(
  request: FastifyRequest,
  bodyAgentId: number | undefined
): PingTarget {
  const viewer = getAccessUser(request);
  const role = viewer.role ?? "";
  const self = parseFieldUserId(request);
  if (!self) return { ok: false, status: 400, code: "BadUser" };

  if (role === "agent" || role === "expeditor") {
    if (bodyAgentId != null && bodyAgentId !== self) {
      return { ok: false, status: 403, code: "Forbidden" };
    }
    return { ok: true, agentId: self, selfPing: true };
  }

  if (bodyAgentId != null) {
    return {
      ok: true,
      agentId: bodyAgentId,
      selfPing: bodyAgentId === self && (role === "supervisor" || role === "collector")
    };
  }

  if (role === "supervisor" || role === "collector") {
    return { ok: true, agentId: self, selfPing: true };
  }

  return { ok: false, status: 400, code: "AgentIdRequired" };
}
