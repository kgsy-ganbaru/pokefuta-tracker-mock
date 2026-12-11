"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import * as maplibregl from "maplibre-gl";
import type { Map as MapInstance } from "maplibre-gl";
import { PREFECTURE_LABELS, REGION_LABELS } from "@/app/utils/pokefutaGrouping";
import { readMapSnapshot, writeMapSnapshot } from "@/app/lib/pokefuta/mapNavigation";
import { JAPAN_BOUNDS, MIYAZAKI_BOUNDS, PREF_ANCHORS, REGION_ANCHORS, pointBounds, regionBounds, type Coords } from "./mapGeometry";
import type { MapEntry, OwnershipStatus } from "./mapData";

type Positioned = MapEntry & { position: Coords };
const hasPosition = (entry: MapEntry): entry is Positioned => entry.position !== null;
const PIN_ZOOM = 6.7;
const gsiStyle: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    relief: { type: "raster", tiles: ["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png"], tileSize: 256, minzoom: 5, maxzoom: 18,
      bounds: [118, 18, 156, 51], attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>' },
    overview: { type: "raster", tiles: ["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png"], tileSize: 256, minzoom: 2, maxzoom: 4,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>' },
  },
  layers: [
    { id: "water", type: "background", paint: { "background-color": "#deedf2" } },
    { id: "overview", type: "raster", source: "overview", maxzoom: 5 },
    { id: "relief", type: "raster", source: "relief", minzoom: 5 },
  ],
};

function Marker({ map, coords, children, bottom = false }: { map: MapInstance; coords: Coords; children: ReactNode; bottom?: boolean }) {
  const [element] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));
  const [longitude, latitude] = coords;
  useEffect(() => {
    if (!element) return;
    const m = new maplibregl.Marker({ element, anchor: bottom ? "bottom" : "center" })
      .setLngLat([longitude, latitude]).addTo(map);
    return () => { m.remove(); };
  }, [map, element, longitude, latitude, bottom]);
  return element && createPortal(children, element);
}

function tally(rows: MapEntry[], status: OwnershipStatus) {
  const owned = rows.filter(r => (r.count ?? 0) > 0).length;
  return `${status === "ready" ? owned : "—"} / ${rows.length}`;
}

function groupNearby(rows: Positioned[], map: MapInstance) {
  if (map.getZoom() >= 16.7) {
    // Co-located pins still need a picker at maximum zoom.
    const exact = new Map<string, Positioned[]>();
    for (const row of rows) {
      const key = row.position.join(",");
      const group = exact.get(key);
      if (group) group.push(row);
      else exact.set(key, [row]);
    }
    return [...exact.values()];
  }
  const groups: { x: number; y: number; rows: Positioned[] }[] = [];
  const box = map.getCanvas().getBoundingClientRect();
  for (const row of rows) {
    const {x,y} = map.project(row.position);
    if (x < -64 || y < -64 || x > box.width + 64 || y > box.height + 64) continue;
    const closest = groups.find(g => Math.hypot(g.x - x, g.y - y) < 52);
    if (closest) closest.rows.push(row);
    else groups.push({x,y,rows:[row]});
  }
  return groups.map(g => g.rows);
}

function layoutBadges(map: MapInstance, rows: [number, MapEntry[]][], anchors: Record<number, Coords>, width: number) {
  const {width: w,height: h} = map.getCanvas().getBoundingClientRect();
  const used: {x:number;y:number}[] = [];
  return rows.flatMap(([id, entries]) => {
    const anchor = anchors[id];
    if (!anchor) return [];
    const {x,y} = map.project(anchor);
    if (x < 0 || y < 0 || x > w || y > h) return [];
    const candidates: [number,number][] = [[0,0],[0,-38],[0,38],[-width,0],[width,0],[-width,-38],[width,38],[-width,38],[width,-38],[0,-76],[0,76]];
    const placement = candidates.map(([dx,dy]) => ({x:x+dx,y:y+dy}))
      .find(p => p.x > width/2 && p.x < w-width/2 && p.y > 22 && p.y < h-22 &&
        !used.some(other => Math.abs(p.x-other.x) < width && Math.abs(p.y-other.y) < 46));
    if (!placement) return [];
    used.push(placement);
    const point = map.unproject([placement.x,placement.y]);
    const coords: Coords = [point.lng,point.lat];
    return [{id,entries,coords}];
  });
}

export default function MapClient({
  entries, status, addressError, focus, view,
}: {
  entries: MapEntry[];
  status: OwnershipStatus;
  addressError: boolean;
  focus: number | null;
  view: string | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const sheetClose = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const swipe = useRef<number | null>(null);
  const [map, setMap] = useState<MapInstance | null>(null);
  const [mapError, setMapError] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [nationZoom, setNationZoom] = useState(4);
  const [cameraTick, setCameraTick] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [stack, setStack] = useState<Positioned[]>([]);
  const router = useRouter();
  const entryMap = useMemo(() => new Map(entries.map(e => [e.id, e])), [entries]);
  const initial = useRef({ entryMap, focus, view });

  useEffect(() => {
    if (!container.current) return;
    let teardown: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      if (!container.current) return;
      const settings = initial.current;
      const saved = readMapSnapshot(settings.view);
      const first = settings.focus == null ? null : settings.entryMap.get(settings.focus);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320;
      let m: MapInstance;
      try {
        maplibregl.setWorkerUrl("/_map-assets/maplibre-gl-worker.mjs");
        m = new maplibregl.Map({
          container: container.current, style: gsiStyle, center: [135.5, 36], zoom: 3.5,
          minZoom: 2.5, maxZoom: 18, attributionControl: false, dragRotate: false,
          pitchWithRotate: false, maxPitch: 0, renderWorldCopies: false, fadeDuration: motion,
        });
      } catch {
        setMapError(true);
        return;
      }
      m.touchZoomRotate.disableRotation();
      m.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      const camera = () => {
        setZoom(m.getZoom());
        setNationZoom(m.cameraForBounds(JAPAN_BOUNDS, { padding: {left:16,right:16,top:30,bottom:44} })?.zoom ?? 4);
        setCameraTick(v => v + 1);
      };
      m.on("moveend", camera);
      m.on("resize", camera);
      m.on("error", e => { if ("sourceId" in e) setTileError(true); });
      m.on("idle", () => { if (m.areTilesLoaded()) setTileError(false); });
      if (saved) {
        m.jumpTo({ center: [saved.longitude, saved.latitude], zoom: saved.zoom });
        setOnlyMissing(saved.onlyMissing);
        setSelectedId(saved.selected);
      } else if (first?.position) {
        m.easeTo({ center: first.position, zoom: 14, offset: [0,-65], duration: 0 });
        setSelectedId(first.id);
      } else {
        m.fitBounds(JAPAN_BOUNDS, { padding: {left:16,right:16,top:30,bottom:44}, duration: 0 });
      }
      camera();
      m.on("load", () => setReady(true));
      setMap(m);
      teardown = () => { m.remove(); };
    });
    return () => { cancelAnimationFrame(frame); teardown?.(); };
  }, []);

  const grouped = useMemo(() => {
    const regions = new Map<number, MapEntry[]>();
    const prefectures = new Map<number, MapEntry[]>();
    for (const row of entries) {
      const region = regions.get(row.regionId) ?? [];
      if (!regions.has(row.regionId)) regions.set(row.regionId, region);
      region.push(row);
      if (row.prefectureId != null) {
        const pref = prefectures.get(row.prefectureId) ?? [];
        if (!prefectures.has(row.prefectureId)) prefectures.set(row.prefectureId, pref);
        pref.push(row);
      }
    }
    return {regions,prefectures};
  }, [entries]);

  const positioned = useMemo(() => entries.filter(hasPosition), [entries]);
  const visiblePins = useMemo(() => positioned.filter(p => status !== "ready" || !onlyMissing || p.count === 0), [onlyMissing, positioned, status]);
  // Camera position, not just zoom, determines screen-space overlap and visibility.
  const clusters = useMemo(() => {
    if (!map || !ready || cameraTick < 1 || zoom < PIN_ZOOM) return [];
    return groupNearby(visiblePins, map);
  }, [map, ready, cameraTick, visiblePins, zoom]);
  const selected = selectedId === null ? null : entryMap.get(selectedId);
  const isNational = zoom < nationZoom + 0.52;
  const showIndividual = zoom >= PIN_ZOOM;
  const badges = useMemo(() => {
    if (!map || !ready || cameraTick < 1) return [];
    if (isNational) return layoutBadges(map, [...grouped.regions], REGION_ANCHORS, 84);
    const candidates = [...grouped.prefectures]
      .filter(([,rows]) => !showIndividual || !rows.some(hasPosition))
      .sort(([a],[b]) => Number(b === 43)-Number(a === 43) || a-b);
    return layoutBadges(map, candidates, PREF_ANCHORS, 65);
  }, [map, ready, cameraTick, isNational, showIndividual, grouped]);
  const animation = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 340;

  function showNational() {
    setSelectedId(null); setStack([]);
    map?.fitBounds(JAPAN_BOUNDS, { padding: {left:16,right:16,top:30,bottom:44}, duration: animation() });
  }

  function selectPin(id: number, from?: HTMLElement) {
    setStack([]);
    origin.current = from ?? null;
    setSelectedId(id);
    requestAnimationFrame(() => sheetClose.current?.focus({ preventScroll:true }));
  }
  function closeSheet() {
    setSelectedId(null);
    requestAnimationFrame(() => origin.current?.isConnected && origin.current.focus({ preventScroll:true }));
  }

  function openEntry(id: number) {
    if (!map) return;
    const key = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36);
    const center = map.getCenter();
    const saved = writeMapSnapshot(key, {longitude:center.lng,latitude:center.lat,zoom:map.getZoom(),selected:id,onlyMissing});
    if (!saved) { router.push(`/pokefuta/${id}`); return; }
    // Save the camera in the history entry that sits immediately before the form.
    window.history.replaceState(window.history.state, "", `/map?view=${key}`);
    router.push(`/pokefuta/${id}?mapBack=${key}`);
  }

  const tileUnavailable = !ready && tileError;
  return (
    <div className="pft-map-shell">
      <div className="pft-map-tools">
        <span className="pft-map-legend">
          {status === "ready" ? <><span className="pft-map-dot pft-map-dot-owned" />所持 <span className="pft-map-dot" />未所持</>
            : status === "guest" ? <Link href="/account">ログインして所持状況を表示</Link>
            : <span role="status">所持情報を読み込めませんでした</span>}
        </span>
        <button type="button" onClick={showNational} className="pft-map-chip" disabled={!map}>全国</button>
        {status === "ready" && (
          <label className="pft-map-chip pft-map-toggle">
            <input type="checkbox" checked={onlyMissing} onChange={e => { setOnlyMissing(e.target.checked); closeSheet(); setStack([]); }} />
            未所持のみ
          </label>
        )}
      </div>

      <div className="pft-map-stage">
        <div className="pft-map-canvas" ref={container} aria-label="日本地図" />
        {(mapError || tileUnavailable) && <p className="pft-map-feedback" role="alert">地図を表示できません。ブラウザーや通信環境をご確認ください。</p>}
        {!ready && !mapError && !tileUnavailable && <p className="pft-map-feedback" role="status">地図を読み込み中…</p>}

        {map && ready && badges.map(({id,entries:rows,coords}) => {
          const name = isNational ? REGION_LABELS[id] : PREFECTURE_LABELS[id];
          return <Marker key={`${isNational ? "region" : "pref"}-${id}`} map={map} coords={coords}>
            <button type="button" className="pft-map-badge" aria-label={`${name} ${tally(rows,status)} に拡大`} onClick={() => {
              closeSheet(); setStack([]);
              const bounds = isNational ? regionBounds(id) : id === 43 ? MIYAZAKI_BOUNDS : pointBounds([PREF_ANCHORS[id]], .55);
              map.fitBounds(bounds, { padding: isNational ? 34 : 30, duration: animation(), maxZoom: 8.5 });
            }}><small>{name}</small>{tally(rows,status)}</button>
          </Marker>;
        })}

        {map && ready && showIndividual && clusters.map(group => {
          const head = group[0];
          if (group.length > 1) {
            const center: Coords = [group.reduce((sum,e)=>sum+e.position[0],0)/group.length,group.reduce((sum,e)=>sum+e.position[1],0)/group.length];
            return <Marker key={`g-${head.id}`} map={map} coords={center}><button className="pft-map-badge" type="button" aria-label={`近くのポケふた ${group.length}件`} onClick={() => {
              closeSheet();
              if (map.getZoom() >= 15.5 || group.every(e => e.position.join() === head.position.join())) {
                setStack(group);
              } else {
                map.easeTo({ center, zoom: Math.min(map.getZoom()+1.8,16.8), duration: animation() });
              }
            }}>{onlyMissing && status === "ready" ? `未所持 ${group.length}` : tally(group,status)}</button></Marker>;
          }
          const ownership = head.count === null ? "unknown" : head.count > 0 ? "owned" : "missing";
          const labels = {unknown:"所持状況不明",owned:"所持",missing:"未所持"};
          return <Marker key={`pin-${head.id}`} map={map} coords={head.position} bottom>
            <button className={`pft-map-pin pft-map-pin-${ownership}${selectedId === head.id ? " pft-map-pin-selected" : ""}`} aria-label={`${head.city}のポケふた（${labels[ownership]}）`} type="button" onClick={e => selectPin(head.id,e.currentTarget)}>
              <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true">
                <path d="M13 32S2 20 2 13a11 11 0 1 1 22 0c0 7-11 19-11 19Z" stroke="currentColor" strokeWidth="1.8" />
                {ownership === "owned" && <path d="m8.5 13 3 3 6-6" fill="none" stroke="#502508" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
                {ownership === "unknown" && <path d="M9 13h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
              </svg>
            </button>
          </Marker>;
        })}

        {stack.length > 0 && (
          <section className="pft-map-sheet" aria-label="近くのポケふた">
            <button type="button" className="pft-map-close" aria-label="閉じる" onClick={() => setStack([])}>×</button>
            <ul className="max-h-36 overflow-auto pr-11">
              {stack.map(e => <li key={e.id}><button className="pft-map-chip my-1" type="button" onClick={() => selectPin(e.id)}>{e.city} {e.address}</button></li>)}
            </ul>
          </section>
        )}
        {selected?.position && (
          <section className="pft-map-sheet" aria-label={`${selected.city}のポケふた`} onKeyDown={e => { if(e.key === "Escape") closeSheet(); }}>
            <div className="pft-map-sheet-drag" aria-hidden="true"
              onPointerDown={e => { swipe.current=e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerCancel={() => { swipe.current=null; }}
              onPointerUp={e => { const start=swipe.current; swipe.current=null; if(start !== null && e.clientY-start > 40) closeSheet(); }}><span /></div>
            <button ref={sheetClose} type="button" className="pft-map-close" aria-label="カードを閉じる" onClick={closeSheet}>×</button>
            <div className="pft-map-card-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selected.image ?? "/no-image.png"} alt={`${selected.city}のポケふた`} />
              <div>
                <h2>{selected.city}のポケふた</h2>
                <p>{selected.address || (addressError ? "住所を読み込めませんでした" : "住所未登録")}</p>
                <p>{selected.count === null ? status === "guest" ? "所持枚数はログイン後に表示" : "所持枚数を読み込めませんでした" : `所持 ${selected.count} 枚`}</p>
                {status === "guest" ? <Link className="pft-map-chip mt-1 inline-flex" href="/account">ログイン</Link>
                  : <button className="pft-back-button mt-1" type="button" onClick={() => openEntry(selected.id)}>入力する</button>}
              </div>
            </div>
          </section>
        )}
      </div>
      <p className="pft-map-note">集計：所持した種類 / 登録総数。ピンは位置確認済みの {positioned.length} / {entries.length} 件。</p>
    </div>
  );
}
