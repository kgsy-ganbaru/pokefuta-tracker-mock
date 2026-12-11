export type MapSnapshot = {
  region: number | null;
  prefecture: number | null;
  selected: number | null;
  mode: "summary" | "pins";
  onlyMissing: boolean;
  nearby: boolean;
};

const PREFIX = "pokefuta-map-view:";
const KEY_PATTERN = /^[a-z0-9-]{5,50}$/i;

export function validMapViewKey(value: unknown): value is string {
  return typeof value === "string" && KEY_PATTERN.test(value);
}

export function readMapSnapshot(key: string | null): MapSnapshot | null {
  if (typeof window === "undefined" || !validMapViewKey(key)) return null;
  try {
    const v = JSON.parse(window.sessionStorage.getItem(PREFIX + key) ?? "null");
    if (!v || (v.region !== null && (!Number.isSafeInteger(v.region) || v.region < 1 || v.region > 6)) ||
        (v.prefecture !== null && (!Number.isSafeInteger(v.prefecture) || v.prefecture < 1 || v.prefecture > 47)) ||
        (v.selected !== null && (!Number.isSafeInteger(v.selected) || v.selected < 1)) ||
        !(v.mode === "summary" || v.mode === "pins") || (typeof v.onlyMissing !== "boolean" || typeof v.nearby !== "boolean")) return null;
    return v as MapSnapshot;
  } catch { return null; }
}

export function writeMapSnapshot(key: string, snapshot: MapSnapshot): boolean {
  if (typeof window === "undefined" || !validMapViewKey(key)) return false;
  try {
    // Restore only the most recent map visit; no ownership information is stored.
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const other = window.sessionStorage.key(i);
      if (other?.startsWith(PREFIX) && other !== PREFIX + key) window.sessionStorage.removeItem(other);
    }
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(snapshot));
    return true;
  } catch { return false; }
}

export function mapFocusHref(id: number) {
  return `/map?focus=${id}`;
}
