import "maplibre-gl/dist/maplibre-gl.css";
import "./map.css";
import MapClient from "./MapClient";
import { loadMapData } from "./mapData";
import { validMapViewKey } from "@/app/lib/pokefuta/mapNavigation";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string | string[]; view?: string | string[] }>;
}) {
  const [query, data] = await Promise.all([searchParams, loadMapData()]);
  const focus = typeof query.focus === "string" && /^[1-9][0-9]{0,12}$/.test(query.focus)
    ? Number(query.focus) : null;
  const view = validMapViewKey(query.view) ? query.view : null;
  return (
    <main className="pft-map-page">
      <h1 className="sr-only">ポケふた所持マップ</h1>
      {data ? <MapClient key={`${view ?? "default"}:${focus ?? ""}`} {...data} focus={focus} view={view} />
        : <p role="alert" className="p-4">地図データを読み込めませんでした。時間をおいて、もう一度お試しください。</p>}
    </main>
  );
}
