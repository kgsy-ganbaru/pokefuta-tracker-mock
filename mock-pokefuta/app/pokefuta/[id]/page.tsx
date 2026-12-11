import { getMapPosition } from "@/app/lib/pokefuta/mapPositions";
import { validMapViewKey } from "@/app/lib/pokefuta/mapNavigation";
import { Suspense } from "react";
import { createClient, type SupabaseServerClient } from "@/app/lib/supabase/server";
import { getCachedAuthUser } from "@/app/lib/supabase/auth";
import { getPublicDetail } from "@/app/lib/pokefuta/publicCatalog";
import DetailClient from "./DetailClient";

type OwnerRow = {
  users: { nickname: string | null } | null;
  count: number;
};

async function OwnerList({ supabase, id }: { supabase: SupabaseServerClient; id: number }) {
  const { data } = await supabase
    .from("ownership")
    .select("count, users (nickname)")
    .eq("pokefuta_id", id)
    .order("count", { ascending: false });
  const owners = (data ?? []) as unknown as OwnerRow[];

  if (owners.length === 0) {
    return <p className="text-sm text-gray-500">このポケふたを所持している利用者はいません。</p>;
  }

  return (
    <div className="max-h-64 overflow-y-auto pr-2">
      <ul className="divide-y">
        {owners.map((owner, index) => (
          <li
            key={`${owner.users?.nickname ?? ""}-${owner.count}-${index}`}
            className="flex justify-between py-2 text-sm"
          >
            <span>{owner.users?.nickname ?? ""}</span>
            <span>{owner.count} 枚</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function PokefutaDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ list?: string | string[]; mapBack?: string | string[] }>;
}) {
  const [{ id }, { list, mapBack }] = await Promise.all([params, searchParams]);
  const numericId = Number(id);

  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    return <p className="p-4">正しいページを開けませんでした。</p>;
  }

  const supabasePromise = createClient();
  const userPromise = getCachedAuthUser();

  // Public artwork can load while the authenticated ownership count is fetched.
  const [pokefuta, supabase, { user, count }] = await Promise.all([
    getPublicDetail(numericId),
    supabasePromise,
    Promise.all([supabasePromise, userPromise]).then(async ([supabase, user]) => {
      if (!supabase || !user) return { user, count: 0 };
      const { data } = await supabase
        .from("ownership")
        .select("count")
        .eq("pokefuta_id", numericId)
        .eq("user_id", user.id)
        .maybeSingle();
      return { user, count: data?.count ?? 0 };
    }),
  ]);

  if (!supabase) {
    return <p className="p-4">ポケふたの情報を取得できませんでした。</p>;
  }

  if (!pokefuta) {
    return <p className="p-4">該当するポケふたが見つかりませんでした。</p>;
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 pb-16">
      <DetailClient
        key={numericId}
        mapBack={validMapViewKey(mapBack) ? mapBack : null}
        hasMapPosition={Boolean(getMapPosition(numericId, pokefuta.city_name, pokefuta.address))}
        listKey={typeof list === "string" ? list : null}
        pokefuta={{
          ...pokefuta,
          pokemon_names: (pokefuta.pokefuta_pokemon ?? [])
            .slice()
            .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
            .map((row) => row.pokemon_name),
        }}
        isLoggedIn={!!user}
        initialCount={count}
      />
      <section className="bg-white border rounded-xl p-5">
        <h2 className="text-md font-semibold mb-2">所持利用者</h2>
        <Suspense fallback={<p role="status" className="text-sm text-gray-500">読み込み中…</p>}>
          <OwnerList supabase={supabase} id={numericId} />
        </Suspense>
      </section>
    </main>
  );
}
