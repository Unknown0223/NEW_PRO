"use client";

import { FilterSearchableSelect } from "@/components/ui/filter-searchable-select";
import { api } from "@/lib/api";
import { getUserFacingError } from "@/lib/error-utils";
import { staffPickerDisplayName } from "@/lib/person-display";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

type OptionUser = { id: number; name: string; role: string; manager_user_id: number | null };

/** Xodim kartasi: bevosita rahbar (faqat nom). */
export function StaffManagerField({ tenantSlug, userId }: { tenantSlug: string; userId: number }) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const options = useQuery({
    queryKey: ["staff-transfer-options", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () =>
      (await api.get<{ data: { users: OptionUser[]; managers?: OptionUser[] } }>(`/api/${tenantSlug}/staff-transfers/options`)).data.data
  });
  const users = options.data?.users ?? [];
  const managers = options.data?.managers ?? users;
  const current = (managers.find((u) => u.id === userId) ?? users.find((u) => u.id === userId))?.manager_user_id ?? "";
  const role = (managers.find((u) => u.id === userId) ?? users.find((u) => u.id === userId))?.role ?? "";
  const canClear = role === "director";
  const save = useMutation({
    mutationFn: async (manager_user_id: number | null) =>
      api.put(`/api/${tenantSlug}/staff-transfers/managers/${userId}`, { manager_user_id }),
    onSuccess: async () => {
      setMsg(null);
      await qc.invalidateQueries({ queryKey: ["staff-transfer-options", tenantSlug] });
    },
    onError: (e) => setMsg(getUserFacingError(e))
  });

  if (options.isError) return null;
  return (
    <div className="flex max-w-md flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">Непосредственный руководитель</span>
      <FilterSearchableSelect
        emptyLabel={canClear ? "Не указан" : "Выберите руководителя"}
        includeEmptyOption={canClear}
        value={current === "" ? "" : String(current)}
        disabled={options.isLoading || save.isPending}
        onValueChange={(v) => {
          if (!v && !canClear) return;
          save.mutate(v ? Number(v) : null);
        }}
        options={managers
          .filter((u) => u.id !== userId)
          .map((u) => ({ value: String(u.id), label: staffPickerDisplayName(u) }))}
      />
      {msg && <span className="text-xs text-destructive">{msg}</span>}
    </div>
  );
}
