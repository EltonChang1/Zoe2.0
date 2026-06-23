import type { ApiObjectType } from "@/lib/api/types";
import type { ObjectCategory } from "@/data/types";

export function displayObjectType(
  type: ApiObjectType | ObjectCategory | string | null | undefined,
) {
  return type === "track" ? "song" : (type ?? "");
}
