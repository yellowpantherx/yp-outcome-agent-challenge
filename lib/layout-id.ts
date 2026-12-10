import config from "@/data/config.json";

export type LayoutId = "e1" | "e2" | "e3";

export const LAYOUTS: { id: LayoutId; name: string }[] = [
  { id: "e1", name: "Command" },
  { id: "e2", name: "Split" },
  { id: "e3", name: "Stage" },
];

export function activeLayout(): LayoutId {
  const value = (config as { layout?: string }).layout;
  return value === "e1" || value === "e2" || value === "e3" ? value : "e2";
}
