// 에셋 목록. public/assets/manifest.json의 경로를 바꾸면 임시 SVG를 실제 일러스트로 교체할 수 있다.
import type { Expression } from "../../shared/schema";

interface Manifest {
  characters: Record<string, Record<string, string>>;
  backgrounds: Record<string, string>;
  sheets: Record<string, string>;
}

let manifest: Manifest | null = null;
const base = import.meta.env.BASE_URL;

export async function loadManifest(): Promise<Manifest> {
  if (manifest) return manifest;
  const res = await fetch(`${base}assets/manifest.json`);
  manifest = (await res.json()) as Manifest;
  return manifest;
}

export function bgUrl(id: string): string {
  return base + (manifest?.backgrounds[id] ?? `assets/backgrounds/${id}.svg`);
}

export function charUrl(id: string, expr: Expression): string {
  return base + (manifest?.characters[id]?.[expr] ?? `assets/characters/${id}/${expr}.svg`);
}

export function sheetUrl(id: string): string {
  return base + (manifest?.sheets[id] ?? `assets/characters/${id}/sheet.svg`);
}

// 추억 앨범의 장면 구성. 실제 CG가 생기면 image 경로를 넣으면 된다.
export const CG: Record<string, { background: string; character?: string; expression?: Expression; image?: string }> = {
  cg_card: { background: "bookstore_evening" },
  cg_tea: { background: "bookstore_counter", character: "seoyeon", expression: "happy" },
  cg_door: { background: "street_night", character: "seoyeon", expression: "neutral" },
  cg_reading: { background: "bookstore_reading", character: "seoyeon", expression: "affectionate" },
  cg_empty_chair: { background: "bookstore_reading", character: "seoyeon", expression: "sad" },
  cg_end_next: { background: "bookstore_night", character: "seoyeon", expression: "affectionate" },
  cg_end_umbrella: { background: "street_night", character: "seoyeon", expression: "shy" },
  cg_end_after: { background: "street_rain" },
};
