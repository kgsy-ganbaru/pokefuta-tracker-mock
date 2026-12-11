import outlines from "./japanOutline.json";
import { PREFECTURE_IDS_BY_REGION_ID } from "@/app/utils/pokefutaGrouping";

export type Point = [number, number];
type Box = [number, number, number, number];
type Shape = {d: string; box: number[]};
export const shapes = Object.entries(outlines).map(([id,shape]) => ({id:Number(id),...(shape as Shape)}));
const shapeFor = new Map(shapes.map(s => [s.id,s]));
export const WIDTH = 420;
export const HEIGHT = 280;
const NATION = [280, 12, 2610, 2770] as Box;

function baseProject([longitude,latitude]:Point):Point {
  return [(longitude-120)*100,(46-latitude)*125];
}

export function makeProjection(region: number | null, pref: number | null, pinPositions: Point[], nearby?: Point | null) {
  const ids = pref != null ? [pref] : region != null ? PREFECTURE_IDS_BY_REGION_ID[region] ?? [] : [];
  const boxes = ids.flatMap(id => {
    const s = shapeFor.get(id);
    return s ? [s.box] : [];
  });
  if (boxes.length) {
    for (const p of pinPositions) {
      const [x,y] = baseProject(p);
      boxes.push([x,y,x,y]);
    }
  }
  const [px,py] = nearby ? baseProject(nearby) : [0,0];
  const [x0,y0,x1,y1] = nearby ? [px-7,py-5,px+7,py+11] : boxes.length ?
    [Math.min(...boxes.map(b=>b[0])), Math.min(...boxes.map(b=>b[1])),
      Math.max(...boxes.map(b=>b[2])), Math.max(...boxes.map(b=>b[3]))] : NATION;
  const scale = Math.min((WIDTH-34)/(x1-x0 || 1),(HEIGHT-36)/(y1-y0 || 1));
  const x = (WIDTH-(x0+x1)*scale)/2;
  const y = (HEIGHT-(y0+y1)*scale)/2;
  return {x,y,scale,point(coords:Point):Point {
    const [px,py]=baseProject(coords);
    return [x+px*scale,y+py*scale];
  }};
}
