import HomeClient from "./components/HomeClient";
import {
  fetchPokefutaRows,
  fetchRecentRows,
  fetchBoardChanceIds,
} from "./lib/pokefuta/listData";
import { getPublicCatalog } from "./lib/pokefuta/publicCatalog";
import { createClient } from "./lib/supabase/server";
import { getCachedAuthUser } from "./lib/supabase/auth";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ _health?: string | string[] }>;
}) {
  const [supabase, params] = await Promise.all([createClient(), searchParams]);

  if (!supabase) {
    return <HomeClient recentRows={[]} pokefutaRows={[]} boardChanceIds={[]} />;
  }

  const userId = getCachedAuthUser().then((user) => user?.id ?? null);

  const [recentRows, pokefutaRows, boardChanceIds] = await Promise.all([
    fetchRecentRows(supabase),
    fetchPokefutaRows(
      supabase,
      userId,
      // The existing health monitor must see a real request, not cached rows.
      getPublicCatalog(params._health !== undefined)
    ),
    fetchBoardChanceIds(supabase),
  ]);

  return (
    <HomeClient
      recentRows={recentRows}
      pokefutaRows={pokefutaRows}
      boardChanceIds={boardChanceIds}
    />
  );
}
