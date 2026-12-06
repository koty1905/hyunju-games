export interface Point { x: number; z: number }
export interface Landmark extends Point {
  id: string;
  label: string;
  width: number;
  height: number;
  door: Point;
}

// All ground, bridge, doors and walkers share this half-tile navigation grid.
export const LANDMARKS: Landmark[] = [
  { id: "bookstore", label: "문장 사이", x: 1.6, z: 2, width: 140, height: 131, door: { x: 2.5, z: 3.5 } },
  { id: "cafe", label: "오후 네 시", x: 5.8, z: 1.6, width: 143, height: 123, door: { x: 5.5, z: 3 } },
  { id: "riverside", label: "강변 산책로", x: 7.8, z: 5.8, width: 125, height: 111, door: { x: 8.5, z: 7 } },
  { id: "alley", label: "대학가 골목", x: 4.9, z: 7.6, width: 145, height: 125, door: { x: 6, z: 8.5 } },
  { id: "cinema", label: "윤서극장", x: 1.5, z: 7, width: 146, height: 135, door: { x: 2.5, z: 8.5 } },
  { id: "home", label: "주인공의 집", x: 12, z: 2.1, width: 134, height: 139, door: { x: 12, z: 3.5 } },
];

export function project({ x, z }: Point) {
  return { x: 328 + (x - z) * 33, y: 120 + (x + z) * 16.5 };
}

export function groundAt(x: number, y: number): Point {
  const across = (x - 328) / 33;
  const down = (y - 120) / 16.5;
  return { x: (down + across) / 2, z: (down - across) / 2 };
}

export const STREET_PROPS = [
  { kind: "cherry", x: 0.5, z: 0.7, height: 65, radius: .45 },
  { kind: "cherry", x: 8.2, z: 8.2, height: 67, radius: .45 },
  { kind: "tree", x: 12.5, z: 7.6, height: 55, radius: .45 },
  { kind: "tree", x: 7.9, z: 0.6, height: 50, radius: .45 },
  { kind: "bench", x: 11.7, z: 6.1, height: 16, radius: .4 },
  { kind: "lamp", x: 9, z: 3.6, height: 40, radius: .24 },
  { kind: "lamp", x: 11.2, z: 5.3, height: 40, radius: .24 },
  { kind: "lamp", x: 2.6, z: 4.5, height: 36, radius: .24 },
  { kind: "tree", x: .45, z: 4.8, height: 47, radius: .4 },
] as const;

export function walkable({ x, z }: Point) {
  if (x < 0.5 || x > 12.5 || z < 0.5 || z > 8.5) return false;
  if (x > 9 && x < 11 && (z < 4 || z > 5)) return false;
  if (STREET_PROPS.some(p => Math.hypot(p.x-x,p.z-z) <= p.radius)) return false;
  return !LANDMARKS.some((l) => Math.abs(l.x - x) <= 1 && Math.abs(l.z - z) <= 1);
}

const key = (p: Point) => p.x + "," + p.z;
const cells: Point[] = [];
for (let x = 0.5; x < 13; x += 0.5) {
  for (let z = 0.5; z < 9; z += 0.5) {
    if (walkable({ x, z })) cells.push({ x, z });
  }
}
export function nearestCell(p: Point, occupied: Point[] = []): Point {
  const available = occupied.length ? cells.filter(cell => occupied.every(other => Math.hypot(other.x - cell.x, other.z - cell.z) >= 0.65)) : cells;
  const dist = (c: Point) => (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
  return available.reduce((best, c) => dist(c) < dist(best) ? c : best);
}

// Breadth-first search prevents crossings through water or building footprints.
export function route(from: Point, to: Point): Point[] {
  const start = nearestCell(from);
  const end = nearestCell(to);
  const queue = [start];
  const parents = new Map<string, Point | null>([[key(start), null]]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (key(p) === key(end)) {
      const steps: Point[] = [];
      for (let step: Point | null = p; step; step = parents.get(key(step)) ?? null) steps.push(step);
      return steps.reverse();
    }
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const next = { x: p.x + dx, z: p.z + dz };
      if (!walkable(next) || parents.has(key(next))) continue;
      parents.set(key(next), p);
      queue.push(next);
    }
  }
  return [];
}
