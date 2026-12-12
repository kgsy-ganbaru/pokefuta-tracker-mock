import "./map.css";
import MapClient from "./MapClient";
import { loadMapData } from "./mapData";
import { validMapViewKey } from "@/app/lib/pokefuta/mapNavigation";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string | string[]; view?: string | string[] }>;
}) {
  const query = await searchParams;
  const focus = typeof query.focus === "string" && /^[1-9][0-9]{0,12}$/.test(query.focus)
    ? Number(query.focus) : null;
  const data = await loadMapData(focus);
  const view = validMapViewKey(query.view) ? query.view : null;
  return (
    <main className="pft-map-page">
      {data ? <MapClient key={`${view ?? "default"}:${focus ?? ""}`} {...data} focus={focus} view={view} />
        : <p role="alert" className="p-4">地図データを読み込めませんでした。時間をおいて、もう一度お試しください。</p>}
    </main>
  );
}
