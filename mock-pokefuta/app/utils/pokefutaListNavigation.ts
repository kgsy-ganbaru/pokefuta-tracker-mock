import { REGION_ORDER } from "./pokefutaGrouping";

export type StatusFilterId = "board-chance" | "other-owned" | "owned";

export type ListSnapshot = {
  regionId: number;
  filterId: StatusFilterId | null;
  scrollY: number;
  regionScrollX: number;
  recentScrollX: number;
  ids: number[];
};

const STORAGE_PREFIX = "pokefuta-list:";
const MAX_SNAPSHOTS = 20;

export function readListSnapshot(key: string | null): ListSnapshot | null {
  if (!key || !/^[a-z0-9-]{1,64}$/i.test(key)) return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const data: ListSnapshot = JSON.parse(raw);
    if (
      !REGION_ORDER.includes(data.regionId) ||
      (data.filterId !== null && !["board-chance", "other-owned", "owned"].includes(data.filterId)) ||
      ![data.scrollY, data.regionScrollX, data.recentScrollX].every(Number.isFinite) ||
      !Array.isArray(data.ids) || !data.ids.every((id) => Number.isSafeInteger(id) && id > 0)
    ) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveListSnapshot(snapshot: ListSnapshot): string | null {
  try {
    const key = crypto.randomUUID();
    const existingKeys = Object.keys(sessionStorage).filter((name) => name.startsWith(STORAGE_PREFIX));
    if (existingKeys.length >= MAX_SNAPSHOTS) {
      existingKeys.slice(0, existingKeys.length - MAX_SNAPSHOTS + 1)
        .forEach((name) => sessionStorage.removeItem(name));
    }
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(snapshot));
    // Use the actual URL: Next can replace its own history state after saving.
    const homeUrl = new URL(window.location.href);
    homeUrl.searchParams.set("list", key);
    window.history.replaceState(window.history.state, "", homeUrl);
    return key;
  } catch {
    // The list and detail must still work if storage is unavailable.
    return null;
  }
}

export function readHomeListSnapshot() {
  return readListSnapshot(new URLSearchParams(window.location.search).get("list"));
}

export function detailHref(id: number, listKey: string | null) {
  return `/pokefuta/${id}${listKey ? `?list=${encodeURIComponent(listKey)}` : ""}`;
}

export function getAdjacentIds(ids: number[], id: number) {
  const index = ids.indexOf(id);
  return index < 0
    ? { previous: null, next: null }
    : { previous: ids[index - 1] ?? null, next: ids[index + 1] ?? null };
}
