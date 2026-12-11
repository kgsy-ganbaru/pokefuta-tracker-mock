import "server-only";

import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { getSupabaseConfig } from "../supabase/config";

export const POKEFUTA_CATALOG_TAG = "public-pokefuta-catalog";

type PokemonRow = {
  pokemon_name: string;
  display_order: number | null;
};

export type CatalogRow = {
  id: number;
  region_id: number;
  prefecture_id: number | null;
  prefecture_order: number | null;
  city_name: string;
  difficulty_code: string;
  image_url: string | null;
  pokefuta_pokemon: PokemonRow[] | null;
};

function createCatalogClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Public catalog is not configured");
  // No cookies, authorization state, or service-role key in the shared cache.
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

async function fetchCatalog(): Promise<CatalogRow[]> {
  const { data, error } = await createCatalogClient()
    .from("pokefuta")
    .select(
      "id, region_id, prefecture_id, prefecture_order, city_name, difficulty_code, image_url, pokefuta_pokemon (pokemon_name, display_order)"
    )
    .eq("is_active", true)
    .order("region_id", { ascending: true })
    .order("prefecture_id", { ascending: true })
    .order("prefecture_order", { ascending: true });

  // Throw instead of caching a fall-back empty list after an outage.
  if (error) throw new Error("Could not read the public Pokefuta catalog");
  return data ?? [];
}

async function fetchPublicDetail(id: number) {
  const { data, error } = await createCatalogClient()
    .from("pokefuta")
    .select(
      "id, city_name, address, difficulty_code, image_url, pokefuta_pokemon (pokemon_name, display_order)"
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error("Could not read the Pokefuta detail");
  return data;
}

const cacheSettings = { revalidate: 300, tags: [POKEFUTA_CATALOG_TAG] };
// Keep a preview using a separate Supabase project isolated as well.
const catalogSource = getSupabaseConfig()?.supabaseUrl ?? "not-configured";
const cachedCatalog = unstable_cache(fetchCatalog, ["pokefuta-catalog-list-v1", catalogSource], cacheSettings);
const cachedDetail = unstable_cache(fetchPublicDetail, ["pokefuta-catalog-detail-v2", catalogSource], cacheSettings);

export async function getPublicCatalog(bypassCache = false) {
  try {
    return await (bypassCache ? fetchCatalog() : cachedCatalog());
  } catch {
    return [];
  }
}

export async function getPublicDetail(id: number) {
  try {
    return await cachedDetail(id);
  } catch {
    return null;
  }
}
