export type MapSnapshot = {
  longitude: number;
  latitude: number;
  zoom: number;
  selected: number | null;
  onlyMissing: boolean;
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
    if (!v || !Number.isFinite(v.longitude) || Math.abs(v.longitude) > 180 ||
        !Number.isFinite(v.latitude) || Math.abs(v.latitude) > 85 ||
        !Number.isFinite(v.zoom) || v.zoom < 0 || v.zoom > 18 ||
        (v.selected !== null && (!Number.isSafeInteger(v.selected) || v.selected < 1)) ||
        typeof v.onlyMissing !== "boolean") return null;
    return v as MapSnapshot;
  } catch { return null; }
}

export function writeMapSnapshot(key: string, snapshot: MapSnapshot): boolean {
  if (typeof window === "undefined" || !validMapViewKey(key)) return false;
  try {
    // Keep only the most recent map visit; ownership is never stored here.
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
