/// <reference types="vite/client" />
// 배포 하위 경로를 기준으로 무대, 인물, 지도 텍스처를 찾는다.
import type { Expression } from "../../shared/schema";
import type { Presentation } from "../../engine/state";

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

const renderedBackgrounds = new Set([
  "bookstore_evening", "bookstore_counter", "bookstore_reading", "bookstore_night",
  "street_rain", "street_night", "alley", "cafe", "cinema", "riverside", "home_evening",
]);

export function bgUrl(id: string): string {
  if (renderedBackgrounds.has(id)) return illustrationUrl("bg-" + id);
  return base + (manifest?.backgrounds[id] ?? `assets/backgrounds/${id}.svg`);
}

export function charUrl(id: string, expr: Expression): string {
  if (id === "seoyeon") return illustrationUrl(`seoyeon-${expr === "neutral" ? "default" : expr}`);
  if (expr === "neutral" && ["jiwoo", "harin", "doyoon"].includes(id)) return illustrationUrl(`${id}-default`);
  return base + (manifest?.characters[id]?.[expr] ?? `assets/characters/${id}/${expr}.svg`);
}

export function illustrationUrl(id: string): string {
  return `${base}assets/rendered/${id}.webp`;
}

// 차분한 대화에서만 추천·외출 자세를 쓰고, 갈등 장면에서는 해당 표정을 우선한다.
// 저장 썸네일과 본 무대에서 같은 선택 규칙을 쓴다.
export function portraitUrl(id: string, expr: Expression, background: string): string {
  if (id === "seoyeon" && ["neutral", "happy", "shy", "affectionate"].includes(expr)) {
    if (background.startsWith("street")) return illustrationUrl("seoyeon-rain");
    if (background === "bookstore_evening" && expr !== "shy") return illustrationUrl("seoyeon-recommend");
  }
  return charUrl(id, expr);
}

export function stageIllustration(p: Pick<Presentation, "background" | "character" | "music">): string | null {
  // 같은 배경을 쓰는 약속 불이행 장면과 구별하고, 문장마다 표정이 바뀌어도 차림을 유지한다.
  if (p.character === "seoyeon" && p.background === "bookstore_reading" && p.music === "reading") {
    return illustrationUrl("seoyeon-reading");
  }
  return null;
}

export function sheetUrl(id: string): string {
  return base + (manifest?.sheets[id] ?? `assets/characters/${id}/sheet.svg`);
}

// 추억 앨범의 장면 구성. 실제 CG가 생기면 image 경로를 넣으면 된다.
export const CG: Record<string, { background: string; character?: string; expression?: Expression; image?: string }> = {
  cg_card: { background: "bookstore_evening" },
  cg_tea: { background: "bookstore_counter", character: "seoyeon", expression: "happy" },
  cg_door: { background: "street_night", character: "seoyeon", expression: "neutral" },
  cg_reading: { background: "bookstore_reading", character: "seoyeon", expression: "affectionate", image: illustrationUrl("seoyeon-reading") },
  cg_empty_chair: { background: "bookstore_reading", character: "seoyeon", expression: "sad" },
  cg_end_next: { background: "bookstore_night", character: "seoyeon", expression: "affectionate", image: illustrationUrl("seoyeon-reading") },
  cg_end_umbrella: { background: "street_night", character: "seoyeon", expression: "shy" },
  cg_end_after: { background: "street_rain" },
};
