import {
  fmtLastSeen,
  mapDbRoleToType,
  regionOfTerritory
} from "./gps-monitoring.helpers";
import { clampBatteryPct, normalizeGpsNetworkType } from "./gps-monitoring.ping-meta";
import { ONLINE_MAX_AGE_MS, type GpsEmployeeDto } from "./gps-monitoring.types";
import {
  gpsEmployeeSegment,
  type ReportCatalogNameRow
} from "../reports/report-display-labels.pure";

export type GpsEmployeeUserRow = {
  id: number;
  login: string;
  name: string;
  code: string | null;
  role: string;
  territory: string | null;
  branch: string | null;
  trade_direction: string | null;
  agent_type: string | null;
  supervisor_user_id: number | null;
  warehouse_id: number | null;
};

export type GpsEmployeePingRow = {
  agent_id: number;
  recorded_at: Date;
  latitude: unknown;
  longitude: unknown;
  battery_pct: number | null;
  network_type: string | null;
};

export function toGpsEmployeeDto(
  u: GpsEmployeeUserRow,
  opts: {
    vanWh: Set<number>;
    ping: GpsEmployeePingRow | undefined;
    activeOnDate: boolean;
    now: number;
    directions: ReportCatalogNameRow[];
  }
): GpsEmployeeDto {
  const lastAt = opts.ping?.recorded_at ?? null;
  const online = lastAt != null && opts.now - lastAt.getTime() <= ONLINE_MAX_AGE_MS;
  const type = mapDbRoleToType(u.role, {
    vanSelling: u.warehouse_id != null && opts.vanWh.has(u.warehouse_id),
    agentType: u.agent_type
  });
  return {
    id: String(u.id),
    code: (u.code?.trim() || u.login).toUpperCase(),
    name: u.name,
    territory: u.territory?.trim() || u.branch?.trim() || "—",
    segment: gpsEmployeeSegment(
      u.trade_direction,
      opts.directions,
      u.branch,
      type.toUpperCase().slice(0, 3)
    ),
    type,
    supervisorId: u.supervisor_user_id != null ? String(u.supervisor_user_id) : null,
    battery: clampBatteryPct(opts.ping?.battery_pct ?? null),
    network: opts.ping ? normalizeGpsNetworkType(opts.ping.network_type) : null,
    online,
    lastSeen: fmtLastSeen(lastAt),
    region: regionOfTerritory(u.territory ?? u.branch),
    activeOnDate: opts.activeOnDate
  };
}
