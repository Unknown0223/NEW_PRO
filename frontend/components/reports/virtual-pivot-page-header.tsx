import { PageHeader } from "@/components/dashboard/page-header";
import type { ReactNode } from "react";

type Props = {
  title: ReactNode;
  /** Row count label after «SavdoDesk Virtual Pivot · », e.g. `строк: 12` or `—`. */
  rowSummary: ReactNode;
  headingId?: string;
};

/** Shared shell chrome for SavdoDesk virtual-pivot workspaces (Stage 5 strangler). */
export function VirtualPivotPageHeader({ title, rowSummary, headingId }: Props) {
  return (
    <PageHeader
      headingId={headingId}
      className="border-0 pb-0"
      title={title}
      description={
        <>
          SavdoDesk Virtual Pivot · {rowSummary}
        </>
      }
    />
  );
}
