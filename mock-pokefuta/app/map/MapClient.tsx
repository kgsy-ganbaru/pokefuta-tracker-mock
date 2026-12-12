"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { PREFECTURE_IDS_BY_REGION_ID, PREFECTURE_LABELS, REGION_LABELS } from "@/app/utils/pokefutaGrouping";
import { mapFocusHref, readMapSnapshot, writeMapSnapshot, type MapSnapshot } from "@/app/lib/pokefuta/mapNavigation";
import { HEIGHT, WIDTH, makeProjection, shapes, type Point } from "./mapGeometry";
import type { MapEntry, OwnershipStatus } from "./mapData";

const EMPTY: MapSnapshot = {region:null,prefecture:null,selected:null,mode:"summary",onlyMissing:false,nearby:false};
type Positioned = MapEntry & {position: Point};
const isPositioned = (e:MapEntry):e is Positioned => e.position !== null;
type PinGroup = { x:number; y:number; rows:Positioned[] };

function clusterPins(rows:Positioned[], project:(p:Point)=>Point, selected:number|null) {
  const groups:PinGroup[] = [];
  const ordered = [...rows].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
  for (const row of ordered) {
    const [x,y] = project(row.position);
    const g = row.id !== selected && groups.find(p => p.rows[0].id !== selected && Math.hypot(p.x-x,p.y-y)<27);
    if (g) g.rows.push(row);
    else groups.push({x,y,rows:[row]});
  }
  // Draw the selected marker last so close markers cannot cover it.
  return groups.sort((a,b)=>Number(a.rows[0].id===selected)-Number(b.rows[0].id===selected));
}

function activate(e:KeyboardEvent<SVGGElement>, handler:()=>void) {
  if(e.key===" " || e.key==="Enter") { e.preventDefault(); handler(); }
}

export default function MapClient({
  entries,status,addressError,focus,view,
}: {
  entries:MapEntry[];
  status:OwnershipStatus;
  addressError:boolean;
  focus:number|null;
  view:string|null;
}) {
  const router=useRouter();
  const heading=useRef<HTMLHeadingElement>(null);
  const cardClose=useRef<HTMLButtonElement>(null);
  const origin=useRef<HTMLElement|SVGElement|null>(null);
  const dragStart=useRef<number|null>(null);
  const [chooser,setChooser]=useState<Positioned[]>([]);
  const [imageError,setImageError]=useState<number|null>(null);
  const byId=useMemo(()=>new Map(entries.map(e=>[e.id,e])),[entries]);
  const [screen,setScreen]=useState<MapSnapshot>(()=>{
    const item=focus===null?null:byId.get(focus);
    return item?{...EMPTY,region:item.regionId,prefecture:item.prefectureId,selected:item.id,mode:"pins",nearby:item.position!==null}:EMPTY;
  });
  useEffect(()=>{
    const old=readMapSnapshot(view);
    if(!old) return;
    const frame=requestAnimationFrame(()=>setScreen(old));
    return ()=>cancelAnimationFrame(frame);
  },[view]);

  const {region,prefecture,mode,selected: selectedId,onlyMissing,nearby}=screen;
  const selected=selectedId===null?null:byId.get(selectedId);
  const scope=useMemo(()=>entries.filter(e=>(region===null||e.regionId===region) && (prefecture===null||e.prefectureId===prefecture)),[entries,region,prefecture]);
  const positioned=useMemo(()=>scope.filter(isPositioned),[scope]);
  const nearPoint=nearby?selected?.position:null;
  const frame=useMemo(()=>makeProjection(region,prefecture,positioned.map(e=>e.position),nearPoint),[region,prefecture,positioned,nearPoint]);
  const pins=useMemo(()=>mode==="pins"?clusterPins(
    positioned.filter(p=>{const [x,y]=frame.point(p.position);return x>=0&&x<=WIDTH&&y>=0&&y<=HEIGHT&&(status!=="ready"||!onlyMissing||p.count===0||p.id===selectedId);}),frame.point,selectedId
  ):[],[mode,positioned,status,onlyMissing,frame,selectedId]);
  const highlighted=useMemo(()=>new Set(prefecture!==null?[prefecture]:region!==null?PREFECTURE_IDS_BY_REGION_ID[region]:shapes.map(s=>s.id)),[region,prefecture]);

  const jump=(r:number|null,p:number|null)=>{
    setChooser([]);
    setScreen(s=>({...s,region:r,prefecture:p,selected:null,nearby:false}));
    requestAnimationFrame(()=>{window.scrollTo({top:0,behavior:"auto"});heading.current?.focus({preventScroll:true});});
  };
  const close=()=>{
    setScreen(s=>({...s,selected:null,nearby:false}));
    requestAnimationFrame(()=>origin.current?.isConnected && origin.current.focus({preventScroll:true}));
  };
  const pick=(id:number,from?:HTMLElement|SVGElement)=>{
    setChooser([]);
    origin.current=from??null;
    setScreen(s=>({...s,selected:id}));
    requestAnimationFrame(()=>cardClose.current?.focus({preventScroll:true}));
  };
  const openEntry=(id:number)=>{
    const key=globalThis.crypto?.randomUUID?.()??Date.now().toString(36);
    if(!writeMapSnapshot(key,{...screen,selected:id})){router.push(`/pokefuta/${id}`);return;}
    window.history.replaceState(window.history.state,"",`${mapFocusHref(id)}&view=${key}`);
    router.push(`/pokefuta/${id}?mapBack=${key}`);
  };
  const switchMode=(next:MapSnapshot["mode"])=>{
    if(next===mode)return;
    setChooser([]);
    setScreen(s=>({...s,mode:next,selected:null,nearby:false}));
  };

  const navigation=region===null?Object.entries(REGION_LABELS).map(([id,name])=>{
    const r=Number(id);
    return {name,region:r,prefecture:null,rows:entries.filter(e=>e.regionId===r)};
  }):prefecture===null?(PREFECTURE_IDS_BY_REGION_ID[region]??[]).map(p=>({
    name:PREFECTURE_LABELS[p],region,prefecture:p,rows:scope.filter(e=>e.prefectureId===p)
  })):[];

  function countText(rows:MapEntry[]) {
    return `${status==="ready"?rows.filter(e=>(e.count??0)>0).length:"—"} / ${rows.length}`;
  }
  const scopeName=prefecture!==null?PREFECTURE_LABELS[prefecture]:region!==null?REGION_LABELS[region]:"全国";
  return (
    <div className="pft-simple-map">
      <header className="pft-map-heading">
        <div><p>ポケふたマップ</p><h1 ref={heading} tabIndex={-1}>{scopeName}</h1></div>
        <div className="pft-map-modes" role="group" aria-label="地図の表示">
          <button type="button" aria-pressed={mode==="summary"} onClick={()=>switchMode("summary")}>集計</button>
          <button type="button" aria-pressed={mode==="pins"} onClick={()=>switchMode("pins")}>ピン</button>
        </div>
      </header>
      <nav className="pft-map-breadcrumb" aria-label="地図の範囲">
        {region===null?<span aria-current="page">全国</span>:<button type="button" onClick={()=>jump(null,null)}>全国</button>}
        {region!==null&&<><span aria-hidden="true">›</span>{prefecture===null?<span aria-current="page">{REGION_LABELS[region]}</span>:<button type="button" onClick={()=>jump(region,null)}>{REGION_LABELS[region]}</button>}</>}
        {prefecture!==null&&<><span aria-hidden="true">›</span><span aria-current="page">{PREFECTURE_LABELS[prefecture]}</span></>}
        {nearby&&<button type="button" className="ml-auto" onClick={()=>setScreen(s=>({...s,nearby:false}))}>県全体</button>}
      </nav>
      <div className="pft-map-stage">
        <svg className="pft-map-figure" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-label={`${scopeName}の地図`}>
          <g transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`} aria-hidden="true">
            {shapes.map(({id,d})=><path key={id} d={d} vectorEffect="non-scaling-stroke" fillRule="evenodd"
              fill={highlighted.has(id)?"#d8e8ce":"#ebf1e9"} stroke="#fbfdf9" strokeWidth="1.05" />)}
          </g>
          {pins.map(({x,y,rows})=>{
            const head=rows[0],cluster=rows.length>1;
            const ownership=head.count===null?"unknown":head.count>0?"owned":"missing";
            const stateLabel={owned:"所持",missing:"未所持",unknown:"所持状況不明"}[ownership];
            const open=(target?:SVGElement)=>{
              if(!cluster){pick(head.id,target);return;}
              if(region===null && rows.every(r=>r.regionId===head.regionId)){jump(head.regionId,null);return;}
              if(prefecture===null && head.prefectureId!==null && rows.every(r=>r.prefectureId===head.prefectureId)){jump(head.regionId,head.prefectureId);return;}
              close();setChooser(rows);
            };
            return <g key={head.id} transform={`translate(${x},${y})`}
              role="button" tabIndex={0} aria-label={cluster?`近くのポケふた ${rows.length}件`:`${head.city}のポケふた（${stateLabel}）`}
              className={`pft-map-svg-pin pft-map-svg-${ownership} ${!cluster&&selectedId===head.id?"is-selected":""}`}
              onClick={e=>open(e.currentTarget)} onKeyDown={e=>activate(e,()=>open(e.currentTarget))}>
              <circle r="20" fill="transparent" stroke="none" />
              {cluster?<><circle className="pft-map-cluster" r="13" /><text y="4" textAnchor="middle">{rows.length}</text></>:
                <><path d="M0 2C0 2-9-9-9-15a9 9 0 0 1 18 0C9-9 0 2 0 2Z" strokeWidth="1.6"/>
                  {ownership==="owned"&&<path d="m-4-15 3 3 5-5" fill="none" stroke="#503014" strokeWidth="1.7" strokeLinecap="round" />}
                  {ownership==="unknown"&&<path d="M-3-15h6" fill="none" strokeWidth="1.6" strokeLinecap="round" />}</>}
            </g>;
          })}
        </svg>
        <a className="pft-map-credit" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">地図：Natural Earth（簡略化）</a>
        {chooser.length>0&&<section className="pft-map-sheet" aria-label="近くのポケふた">
          <button type="button" className="pft-map-close" aria-label="閉じる" onClick={()=>setChooser([])}>×</button>
          <ul className="max-h-40 overflow-auto pr-10">{chooser.map(r=><li key={r.id}><button className="pft-map-choice" type="button" onClick={()=>pick(r.id)}>{r.city} {r.address}</button></li>)}</ul>
        </section>}
        {selected&&mode==="pins"&&<section className="pft-map-sheet" aria-label={`${selected.city}のポケふた`} onKeyDown={e=>{if(e.key==="Escape")close();}}>
          <div className="pft-map-sheet-drag" aria-hidden="true"
            onPointerDown={e=>{dragStart.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);}}
            onPointerCancel={()=>{dragStart.current=null;}}
            onPointerUp={e=>{const y=dragStart.current;dragStart.current=null;if(y!==null&&e.clientY-y>38)close();}}><span /></div>
          <button ref={cardClose} type="button" className="pft-map-close" aria-label="カードを閉じる" onClick={close}>×</button>
          <div className="pft-map-card-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selected.image&&imageError!==selected.id?selected.image:"/no-image.png"} alt="" onError={()=>setImageError(selected.id)} />
            <div>
              <h2>{selected.city}のポケふた</h2>
              <p>{selected.address||(addressError?"住所を読み込めませんでした":"住所未登録")}</p>
              <p>{selected.count===null?status==="guest"?"所持枚数はログイン後に表示":"所持枚数を読み込めませんでした":`所持 ${selected.count} 枚`}</p>
              {!selected.position&&<p className="pft-map-missing">詳しい位置は未確認（ピンなし）</p>}
              {status==="guest"?<Link className="pft-map-choice mt-1 inline-flex" href="/account">ログイン</Link>:
                <button className="pft-back-button mt-1" type="button" onClick={()=>openEntry(selected.id)}>入力する</button>}
            </div>
          </div>
        </section>}
      </div>

      {status!=="ready"&&<p className="pft-map-note" role="status">{status==="guest"?<Link href="/account">ログインして所持状況を表示</Link>:"所持情報を読み込めませんでした"}</p>}
      {mode==="summary" ? <section className="pft-map-overview" aria-label="所持状況の集計">
        <p>所持 <strong>{countText(scope)}</strong><span>所持した種類 / 登録済みの種類</span></p>
      </section> : <div className="pft-map-tools">
        <p><span className="pft-map-dot is-owned" /> 所持 <span className="pft-map-dot" /> 未所持</p>
        {status==="ready"&&<label><input type="checkbox" checked={onlyMissing} onChange={e=>{
          const checked=e.currentTarget.checked;setChooser([]);setScreen(s=>({...s,onlyMissing:checked,selected:null,nearby:false}));
        }} /> 未所持のみ</label>}
        <p className="pft-map-note basis-full">{positioned.length===0?"この範囲には位置確認済みのピンがありません。":`位置確認済み ${positioned.length} / ${scope.length} 件`}</p>
      </div>}

      {navigation.length>0&&<section aria-label={region===null?"地方を選ぶ":"都道府県を選ぶ"}>
        <h2 className="pft-map-list-title">{region===null?"地方を選ぶ":"都道府県を選ぶ"}</h2>
        <div className="pft-map-choices">{navigation.map(c=><button type="button" key={c.name} className="pft-map-choice" onClick={()=>jump(c.region,c.prefecture)}>
          <span>{c.name}</span>{mode==="summary"&&<strong>{countText(c.rows)}</strong>}<span aria-hidden="true">›</span>
        </button>)}</div>
      </section>}
    </div>
  );
}
