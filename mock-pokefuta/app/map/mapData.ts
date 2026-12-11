import "server-only";
import { createClient } from "@/app/lib/supabase/server";
import { getCachedAuthUser } from "@/app/lib/supabase/auth";
import { getPublicCatalog } from "@/app/lib/pokefuta/publicCatalog";
import { getMapPosition, mapPositionIds } from "@/app/lib/pokefuta/mapPositions";

export type MapEntry = {
  id: number;
  regionId: number;
  prefectureId: number | null;
  city: string;
  address: string | null;
  image: string | null;
  count: number | null;
  position: [number, number] | null;
};

export type OwnershipStatus = "ready" | "guest" | "error";

export async function loadMapData(focus: number | null) {
  const [supabase, catalog, user] = await Promise.all([
    createClient(), getPublicCatalog(), getCachedAuthUser(),
  ]);
  if (!supabase || !catalog.length) return null;

  const addressIds = focus !== null && catalog.some(row => row.id === focus)
    ? [...new Set([...mapPositionIds, focus])] : mapPositionIds;
  const [addresses, ownership] = await Promise.all([
    addressIds.length
      ? supabase.from("pokefuta").select("id,address").eq("is_active", true).in("id", addressIds)
      : Promise.resolve({data: [], error: null}),
    user
      ? supabase.from("ownership").select("pokefuta_id,count").eq("user_id", user.id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const status: OwnershipStatus = ownership.error ? "error" : user ? "ready" : "guest";
  const byId = new Map((addresses.data ?? []).map((r) => [Number(r.id), r.address as string]));
  const counts = new Map((ownership.data ?? []).map((r) => [Number(r.pokefuta_id), Number(r.count ?? 0)]));
  return {
    status,
    addressError: Boolean(addresses.error),
    entries: catalog.map((r): MapEntry => {
      const address = byId.get(r.id) ?? null;
      const p = getMapPosition(r.id, r.city_name, address);
      return {
        id: r.id,
        regionId: r.region_id,
        prefectureId: r.prefecture_id,
        city: r.city_name,
        address,
        image: r.image_url,
        count: status === "ready" ? counts.get(r.id) ?? 0 : null,
        position: p ? [p.longitude, p.latitude] : null,
      };
    }),
  };
}
