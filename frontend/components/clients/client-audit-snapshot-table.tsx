"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import {
  CLIENT_AUDIT_FIELD_ROWS,
  snapshotFieldLabel,
  type ClientAuditSnapshotColumn,
  type ClientTeamSnapshot
} from "@/lib/client-audit-history";

function TeamBlock({ title, team }: { title: string; team: ClientTeamSnapshot }) {
  return (
    <div className="py-1">
      <p className="text-[var(--salec-color-text-secondary)]">{title}:</p>
      {team.empty ? (
        <p className="text-[var(--salec-color-text-muted)]">(Пусто)</p>
      ) : (
        <>
          {team.agent ? (
            <p className="text-[var(--salec-color-text-secondary)]">
              <span className="font-semibold text-[var(--salec-color-text-primary)]">Агент:</span> {team.agent}
              {team.agentDays ? (
                <>
                  <br />
                  <span>({team.agentDays})</span>
                </>
              ) : null}
            </p>
          ) : null}
          {team.expeditor ? (
            <p className="text-[var(--salec-color-text-secondary)]">
              <span className="font-semibold text-[var(--salec-color-text-primary)]">Доставщик:</span>{" "}
              {team.expeditor}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

type Props = {
  clientName: string;
  createdBy: string;
  createdAtShort: string;
  columns: ClientAuditSnapshotColumn[];
};

export function ClientAuditSnapshotTable({ clientName, createdBy, createdAtShort, columns }: Props) {
  return (
    <div className="min-w-0 rounded-2xl bg-[var(--salec-color-surface-card)] p-6 shadow-sm">
      <PageHeader
        headingId="client-audit-snapshot-title"
        className="mb-5 border-0 px-1 pb-0"
        title={`История клиента: ${clientName}`}
        description={`Создано: ${createdBy} от ${createdAtShort}`}
      />

      <div className="audit-scroll min-w-0 overflow-x-auto pb-2">
        <table className="w-max min-w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[260px] border border-border bg-[var(--salec-color-surface-card)] px-4 py-3 text-left font-normal text-[var(--salec-color-text-muted)]">
                Дата
              </th>
              <th className="w-8 border border-border bg-[var(--salec-color-surface-card)]" aria-hidden />
              {columns.map((col) => (
                <th
                  key={col.id}
                  className="min-w-[240px] whitespace-nowrap border border-border bg-[var(--salec-color-surface-card)] px-4 py-3 text-left font-semibold text-[var(--salec-color-action-primary)]"
                >
                  {col.date}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CLIENT_AUDIT_FIELD_ROWS.map((row, idx) => {
              const striped = idx % 2 === 1;
              return (
                <tr
                  key={row.key}
                  className={striped ? "bg-[var(--salec-color-surface-muted)]/70" : "bg-[var(--salec-color-surface-card)]"}
                >
                  <td
                    className={`sticky left-0 z-10 border border-border px-4 py-2.5 text-[var(--salec-color-text-muted)] ${
                      striped ? "bg-[var(--salec-color-surface-muted)]" : "bg-[var(--salec-color-surface-card)]"
                    }`}
                  >
                    {snapshotFieldLabel(row.key)}
                  </td>
                  <td className="border border-border" />
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      className="border border-border px-4 py-2.5 text-[var(--salec-color-text-secondary)]"
                    >
                      {col.values[row.key] ?? ""}
                    </td>
                  ))}
                </tr>
              );
            })}

            <tr>
              <td className="sticky left-0 z-10 border border-border bg-[var(--salec-color-surface-card)] px-4 py-2.5 align-top text-[var(--salec-color-text-muted)]">
                Направления
              </td>
              <td className="border border-border" />
              {columns.map((col) => (
                <td key={col.id} className="border border-border px-4 py-2.5 align-top">
                  {col.team1 || col.team2 ? (
                    <div className="space-y-3">
                      {col.team1 ? (
                        <div className="border-b border-border pb-3">
                          <TeamBlock title="Направление 1" team={col.team1} />
                        </div>
                      ) : null}
                      {col.team2 ? <TeamBlock title="Направление 2" team={col.team2} /> : null}
                    </div>
                  ) : null}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
