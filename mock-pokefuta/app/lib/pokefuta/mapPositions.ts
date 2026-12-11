import positions from "./mapPositions.json";

export type MapPosition = {
  city: string;
  officialId: number;
  reviewedAddress: string;
  longitude: number;
  latitude: number;
};

const positionsById: Partial<Record<string, MapPosition>> = positions;

export function getMapPosition(id: number, city: string | null, address: string | null) {
  const position = positionsById[id];
  return position && position.city === city && position.reviewedAddress === address ? position : null;
}

export const mapPositionIds = Object.keys(positionsById).map(Number);
