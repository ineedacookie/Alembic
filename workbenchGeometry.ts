export interface SlotCoord {
  slot: number;
  x: number;
  y: number;
}

interface SpiralTrackGeometry {
  coords: SlotCoord[];
  curvePoints: Array<{x: number; y: number; dist: number}>;
  slotCurveIndex: number[];
}

export function computeSpiralTrackGeometry(
  cx: number,
  cy: number,
  potRadius: number,
  totalSlots: number,
): SpiralTrackGeometry {
  const potScale = Math.max(0.25, potRadius / 303);
  const rInner = potRadius * 0.178;
  const rOuter = Math.max(rInner + 12, potRadius - 26 * potScale);
  const turns = 2.42;
  const totalTheta = turns * Math.PI * 2;
  const samples = 920;

  const curvePoints: Array<{x: number; y: number; dist: number}> = [];
  let accumDist = 0;
  let prevX = cx;
  let prevY = cy - rInner;

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const theta = -Math.PI / 2 + t * totalTheta;
    const r = rInner + (rOuter - rInner) * t;
    const x = cx + Math.cos(theta) * r;
    const y = cy + Math.sin(theta) * r;
    if (i > 0) {
      accumDist += Math.hypot(x - prevX, y - prevY);
    }
    curvePoints.push({x, y, dist: accumDist});
    prevX = x;
    prevY = y;
  }

  // Spot 0 sits right at the center Brass Ladle hub; Spots 1..33 spiral smoothly outward to the rim
  const coords: SlotCoord[] = [{slot: 0, x: cx, y: cy}];
  const slotCurveIndex: number[] = [0];
  const totalLen = accumDist;
  const outerSlots = Math.max(1, totalSlots - 1);

  for (let s = 1; s < totalSlots; s += 1) {
    const targetDist = ((s - 1) / (outerSlots - 1)) * totalLen;
    let chosenIdx = curvePoints.length - 1;
    for (let j = 0; j < curvePoints.length; j += 1) {
      if (curvePoints[j].dist >= targetDist) {
        chosenIdx = j;
        break;
      }
    }
    const pt = curvePoints[chosenIdx];
    coords.push({slot: s, x: pt.x, y: pt.y});
    slotCurveIndex.push(chosenIdx);
  }
  return {coords, curvePoints, slotCurveIndex};
}
