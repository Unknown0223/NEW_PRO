"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { compressImageForFaceUpload } from "@/lib/staff-face-drop";

type TabelSettings = {
  faceAntifraud?: { requireFaceEnrollmentOnStaffCreate?: boolean };
};

export function useStaffCreateFaceRequired(tenantSlug: string): boolean {
  const q = useQuery({
    queryKey: ["settings", "tabel", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () => {
      const { data } = await api.get<{ data: TabelSettings }>(`/api/${tenantSlug}/settings/tabel`);
      return data.data;
    }
  });
  return q.data?.faceAntifraud?.requireFaceEnrollmentOnStaffCreate === true;
}

export async function fileToFaceBase64(file: File): Promise<string> {
  const compressed = await compressImageForFaceUpload(file);
  const buf = await compressed.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

type Props = {
  tenantSlug: string;
  value: string | null;
  onChange: (base64: string | null) => void;
};

export function StaffCreateFaceField({ tenantSlug, value, onChange }: Props) {
  const required = useStaffCreateFaceRequired(tenantSlug);
  if (!required) return null;
  return (
    <label className="grid gap-1 text-xs sm:col-span-2">
      <span className="font-medium">Эталон лица *</span>
      <input
        type="file"
        accept="image/*"
        className="text-xs"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) {
            onChange(null);
            return;
          }
          void fileToFaceBase64(file).then(onChange);
        }}
      />
      <span className="text-muted-foreground">
        {value ? "Фото выбрано." : "Без фото лица карточку нельзя сохранить."}
      </span>
    </label>
  );
}
