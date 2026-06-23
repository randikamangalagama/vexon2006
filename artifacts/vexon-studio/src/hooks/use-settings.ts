import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const SETTINGS_KEY = ["studioSettings"];

export type StudioSettings = {
  studio_name: string;
  studio_phone: string;
  studio_email: string;
  studio_address: string;
  [key: string]: string;
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function fetchSettings(): Promise<StudioSettings> {
  const res = await fetch(`${BASE}/api/settings`);
  if (!res.ok) throw new Error("Failed to fetch settings");
  return res.json();
}

async function saveSettings(data: Partial<StudioSettings>): Promise<StudioSettings> {
  const res = await fetch(`${BASE}/api/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save settings");
  return res.json();
}

export function useSettings() {
  return useQuery<StudioSettings>({
    queryKey: SETTINGS_KEY,
    queryFn: fetchSettings,
    staleTime: 60_000,
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveSettings,
    onSuccess: (data) => {
      qc.setQueryData(SETTINGS_KEY, data);
    },
  });
}

export { SETTINGS_KEY };
