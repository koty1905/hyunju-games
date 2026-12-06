// 매개변수형 애니메이션풍 인물 일러스트 생성기.
// 같은 얼굴 구조에 표정 매개변수만 바꿔 인물별 디자인의 일관성을 지킨다.
// 실제 일러스트가 준비되면 public/assets/manifest.json의 경로만 바꾸면 된다.
import type { Expression } from "../../src/shared/schema";

export interface CharacterDesign {
  id: string;
  sex: "f" | "m";
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  hairLight: string;
  hairStyle: "long_low" | "short_bob" | "black_bob" | "short_m";
  iris: [string, string];
  outfit: "cardigan" | "apron" | "sweater" | "coat";
  outfitMain: string;
  outfitShade: string;
  inner: string;
  glasses?: boolean;
  accessory?: "hairclip" | "none";
}

export const DESIGNS: Record<string, CharacterDesign> = {
  seoyeon: {
    id: "seoyeon", sex: "f", skin: "#fde8dc", skinShade: "#f1c9b8",
    hair: "#4a2f28", hairShade: "#2f1d19", hairLight: "#7b5446", hairStyle: "long_low",
    iris: ["#9a6440", "#4a2a1a"], outfit: "cardigan", outfitMain: "#efe3cf", outfitShade: "#d9c7ab", inner: "#fbf8f2",
    accessory: "hairclip",
  },
  jiwoo: {
    id: "jiwoo", sex: "f", skin: "#fbe4d4", skinShade: "#efc3ac",
    hair: "#a8703f", hairShade: "#7a4e2a", hairLight: "#d39b62", hairStyle: "short_bob",
    iris: ["#c08443", "#5a3415"], outfit: "apron", outfitMain: "#6b4f3a", outfitShade: "#4f3a2a", inner: "#f7f4ee",
  },
  harin: {
    id: "harin", sex: "f", skin: "#fbe9e0", skinShade: "#ecc8ba",
    hair: "#1f1f27", hairShade: "#0f0f15", hairLight: "#45465a", hairStyle: "black_bob",
    iris: ["#59607a", "#22263a"], outfit: "sweater", outfitMain: "#4f5d7a", outfitShade: "#3a4560", inner: "#e9ecf3",
    glasses: true,
  },
  doyoon: {
    id: "doyoon", sex: "m", skin: "#f8e0cf", skinShade: "#e6bea6",
    hair: "#22252b", hairShade: "#121418", hairLight: "#474c57", hairStyle: "short_m",
    iris: ["#5a5048", "#241e1a"], outfit: "coat", outfitMain: "#3d4a5c", outfitShade: "#2b3544", inner: "#f4f5f7",
  },
};

interface Face {
  // 눈썹: 안쪽/바깥쪽 끝의 높이 변화(음수 = 위)
  browInner: number;
  browOuter: number;
  eye: "open" | "closed_happy" | "half" | "wide" | "narrow" | "soft" | "down";
  irisShift: [number, number];
  mouth: Expression;
  blush: number;
  sweat?: boolean;
}

const FACES: Record<Expression, Face> = {
  neutral: { browInner: 0, browOuter: 0, eye: "open", irisShift: [0, 0], mouth: "neutral", blush: 0.12 },
  happy: { browInner: -4, browOuter: -2, eye: "closed_happy", irisShift: [0, 0], mouth: "happy", blush: 0.3 },
  shy: { browInner: -6, browOuter: 2, eye: "half", irisShift: [-7, 4], mouth: "shy", blush: 0.6 },
  surprised: { browInner: -14, browOuter: -12, eye: "wide", irisShift: [0, 0], mouth: "surprised", blush: 0.15 },
  worried: { browInner: -10, browOuter: 4, eye: "open", irisShift: [-3, 3], mouth: "worried", blush: 0.12, sweat: true },
  sad: { browInner: -12, browOuter: 6, eye: "down", irisShift: [0, 6], mouth: "sad", blush: 0.1 },
  angry: { browInner: 9, browOuter: -5, eye: "narrow", irisShift: [0, 0], mouth: "angry", blush: 0.08 },
  affectionate: { browInner: -5, browOuter: 0, eye: "soft", irisShift: [0, 2], mouth: "affectionate", blush: 0.45 },
};

const OUTLINE = "#5b3a33";

function eyeSvg(d: CharacterDesign, f: Face, cx: number, cy: number, side: -1 | 1, uid: string): string {
  const male = d.sex === "m";
  const w = male ? 30 : 33;
  const lash = male ? 4.5 : 6.5;
  const lashColor = "#2a1b18";
  const [ix, iy] = f.irisShift;
  const irisX = cx + ix * (side === 1 ? 1 : 1) + 2 * side * -1 * 0;
  if (f.eye === "closed_happy") {
    return `<path d="M ${cx - w} ${cy + 6} Q ${cx} ${cy - 22} ${cx + w} ${cy + 6}" fill="none" stroke="${lashColor}" stroke-width="${lash}" stroke-linecap="round"/>
      <path d="M ${cx + side * (w - 2)} ${cy + 2} l ${side * 9} -5" stroke="${lashColor}" stroke-width="${lash * 0.6}" stroke-linecap="round"/>`;
  }
  // 눈꺼풀 모양: 윗선 높이(top)와 기울기(tilt), 아랫선(bottom)
  let top = -26;
  let bottom = 22;
  let tilt = 0;
  let irisR = 21;
  if (f.eye === "half") top = -12;
  if (f.eye === "soft") top = -15;
  if (f.eye === "down") top = -14;
  if (f.eye === "wide") {
    top = -31;
    bottom = 26;
    irisR = 17;
  }
  if (f.eye === "narrow") {
    top = -16;
    tilt = 9;
    irisR = 19;
  }
  if (male) {
    top += 5;
    bottom -= 3;
  }
  const inner = cx - side * w; // 코 쪽
  const outer = cx + side * w;
  // 윗눈꺼풀 곡선: 화난 표정은 안쪽이 내려간다
  const innerTop = cy + top + tilt;
  const outerTop = cy + top - tilt * 0.3;
  const sclera = `M ${inner} ${cy + 2} C ${inner + side * 6} ${innerTop}, ${outer - side * 14} ${outerTop}, ${outer} ${cy - 4} C ${outer - side * 8} ${cy + bottom}, ${inner + side * 10} ${cy + bottom}, ${inner} ${cy + 2} Z`;
  const icx = irisX + ix * 0.6;
  const icy = cy + 3 + iy;
  const clip = `eye-${uid}-${side === 1 ? "r" : "l"}`;
  const grad = `iris-${uid}`;
  const upper = `M ${inner - side * 2} ${cy + 3} C ${inner + side * 6} ${innerTop - 2}, ${outer - side * 14} ${outerTop - 3}, ${outer + side * 4} ${cy - 5}`;
  return `<clipPath id="${clip}"><path d="${sclera}"/></clipPath>
    <path d="${sclera}" fill="#fffdfb"/>
    <g clip-path="url(#${clip})">
      <path d="M ${inner - 10} ${cy + top - 10} H ${outer + 10} V ${cy + top + 9} H ${inner - 10} Z" fill="${d.skinShade}" opacity="0.35"/>
      <ellipse cx="${icx}" cy="${icy}" rx="${irisR * 0.86}" ry="${irisR * 1.12}" fill="url(#${grad})"/>
      <ellipse cx="${icx}" cy="${icy + 2}" rx="${irisR * 0.4}" ry="${irisR * 0.55}" fill="${d.iris[1]}"/>
      <ellipse cx="${icx}" cy="${icy - irisR * 0.75}" rx="${irisR * 0.95}" ry="${irisR * 0.5}" fill="#1a0f0c" opacity="0.32"/>
      <ellipse cx="${icx}" cy="${icy + irisR * 0.62}" rx="${irisR * 0.6}" ry="${irisR * 0.28}" fill="#ffffff" opacity="0.18"/>
      <circle cx="${icx - 7}" cy="${icy - 9}" r="${irisR * 0.3}" fill="#ffffff"/>
      <circle cx="${icx + 7}" cy="${icy + 9}" r="${irisR * 0.13}" fill="#ffffff" opacity="0.9"/>
    </g>
    <path d="${upper}" fill="none" stroke="${lashColor}" stroke-width="${lash}" stroke-linecap="round"/>
    ${f.eye === "narrow" ? "" : `<path d="M ${inner + side * 4} ${innerTop - 9} C ${inner + side * 12} ${innerTop - 18}, ${outer - side * 16} ${outerTop - 18}, ${outer - side * 2} ${cy - 14}" fill="none" stroke="${OUTLINE}" stroke-width="1.6" opacity="0.35" stroke-linecap="round"/>`}
    ${male ? "" : `<path d="M ${outer + side * 2} ${cy - 5} q ${side * 8} -3 ${side * 11} -10" fill="none" stroke="${lashColor}" stroke-width="3" stroke-linecap="round"/>`}
    <path d="M ${inner + side * 10} ${cy + bottom - 1} Q ${cx} ${cy + bottom + 4} ${outer - side * 6} ${cy + bottom - 6}" fill="none" stroke="${OUTLINE}" stroke-width="1.6" opacity="0.55"/>`;
}

function browSvg(d: CharacterDesign, f: Face, cx: number, cy: number, side: -1 | 1): string {
  const inner = cx - side * 26;
  const outer = cx + side * 30;
  const yI = cy + f.browInner;
  const yO = cy + f.browOuter + 4;
  const thick = d.sex === "m" ? 6 : 3.4;
  return `<path d="M ${inner} ${yI} Q ${cx + side * 4} ${Math.min(yI, yO) - 7} ${outer} ${yO}" fill="none" stroke="${d.hairShade}" stroke-width="${thick}" stroke-linecap="round" opacity="0.9"/>`;
}

function mouthSvg(f: Face): string {
  const m = f.mouth;
  const c = "#a64b52";
  switch (m) {
    case "happy":
      return `<path d="M 281 412 Q 300 440 319 412 Q 300 420 281 412 Z" fill="#9c3f48"/><path d="M 290 425 Q 300 433 310 425 Q 300 428 290 425 Z" fill="#e88c8f"/>`;
    case "shy":
      return `<path d="M 289 420 q 5 -4 11 0 q 6 4 11 0" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
    case "surprised":
      return `<ellipse cx="300" cy="421" rx="7" ry="9" fill="#8d3a42"/>`;
    case "worried":
      return `<path d="M 287 423 q 7 -6 13 -1 q 6 4 13 -1" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
    case "sad":
      return `<path d="M 287 425 Q 300 414 313 425" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
    case "angry":
      return `<path d="M 285 421 Q 300 417 315 422" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    case "affectionate":
      return `<path d="M 285 415 Q 300 429 315 415" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`;
    default:
      return `<path d="M 289 419 Q 300 423 311 419" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
  }
}

function backHair(d: CharacterDesign): string {
  switch (d.hairStyle) {
    case "long_low":
      return `<path d="M 300 118 C 150 118 140 270 160 390 C 172 470 150 560 168 650 C 180 700 230 712 250 690 C 236 610 246 560 244 520 C 270 560 330 560 356 520 C 354 560 364 610 350 690 C 370 712 420 700 432 650 C 450 560 428 470 440 390 C 460 270 450 118 300 118 Z" fill="${d.hair}"/>
        <path d="M 168 640 C 180 690 220 700 246 686" fill="none" stroke="${d.hairShade}" stroke-width="3" opacity="0.6"/>`;
    case "short_bob":
      return `<path d="M 300 120 C 160 120 150 260 165 360 C 172 420 185 470 220 482 L 380 482 C 415 470 428 420 435 360 C 450 260 440 120 300 120 Z" fill="${d.hair}"/>`;
    case "black_bob":
      return `<path d="M 300 116 C 155 116 145 270 160 380 C 166 440 180 486 214 500 L 386 500 C 420 486 434 440 440 380 C 455 270 445 116 300 116 Z" fill="${d.hair}"/>`;
    case "short_m":
      return `<path d="M 300 116 C 170 116 168 250 182 330 L 418 330 C 432 250 430 116 300 116 Z" fill="${d.hair}"/>`;
  }
}

function frontHair(d: CharacterDesign): string {
  const shine = `<path d="M 232 170 C 262 150 330 148 368 166" fill="none" stroke="${d.hairLight}" stroke-width="7" stroke-linecap="round" opacity="0.55"/>`;
  switch (d.hairStyle) {
    case "long_low":
      return `<path d="M 192 318 C 176 190 250 132 304 134 C 362 136 428 190 410 318 C 404 292 396 276 388 268 C 386 296 380 312 372 322 C 368 290 360 266 348 252 C 344 284 334 302 322 312 C 322 280 316 256 304 240 C 296 270 284 296 266 314 C 270 286 266 262 258 250 C 248 280 230 304 210 320 C 214 296 214 280 210 268 C 204 286 198 304 192 318 Z" fill="${d.hair}"/>
        <path d="M 198 290 C 186 360 192 450 214 530 C 222 500 222 430 218 360 Z" fill="${d.hair}"/>
        <path d="M 404 290 C 416 360 410 450 388 530 C 380 500 380 430 384 360 Z" fill="${d.hair}"/>
        <path d="M 258 250 C 250 280 232 302 214 318" fill="none" stroke="${d.hairShade}" stroke-width="2.5" opacity="0.6"/>
        <path d="M 304 240 C 298 270 286 294 270 310" fill="none" stroke="${d.hairShade}" stroke-width="2.5" opacity="0.6"/>
        <path d="M 348 252 C 344 280 336 298 326 308" fill="none" stroke="${d.hairShade}" stroke-width="2.5" opacity="0.6"/>
        ${shine}
        ${d.accessory === "hairclip" ? `<g transform="rotate(-22 380 230)"><rect x="362" y="222" width="38" height="9" rx="4" fill="#e7b16a"/><rect x="366" y="224" width="30" height="3" rx="1.5" fill="#fff3d6" opacity="0.8"/></g>` : ""}`;
    case "short_bob":
      return `<path d="M 186 330 C 170 200 246 136 302 136 C 360 136 432 196 416 330 C 408 300 398 284 392 278 C 384 300 370 312 352 318 C 356 292 352 270 344 256 C 330 284 306 300 282 306 C 290 284 288 264 282 252 C 266 282 240 304 214 318 C 216 300 214 286 208 276 C 200 296 192 314 186 330 Z" fill="${d.hair}"/>
        <path d="M 188 300 C 176 380 190 450 222 486 C 222 440 214 380 210 330 Z" fill="${d.hair}"/>
        <path d="M 414 300 C 426 380 412 450 380 486 C 380 440 388 380 392 330 Z" fill="${d.hair}"/>
        ${shine}`;
    case "black_bob":
      return `<path d="M 188 330 C 172 196 248 132 302 132 C 358 132 432 196 414 330 L 404 300 L 386 318 L 376 292 L 356 312 L 344 286 L 322 306 L 310 282 L 290 306 L 278 284 L 256 310 L 244 288 L 222 314 L 212 292 L 198 320 Z" fill="${d.hair}"/>
        <path d="M 190 300 C 178 380 188 460 214 500 C 222 460 216 390 212 330 Z" fill="${d.hair}"/>
        <path d="M 412 300 C 424 380 414 460 386 500 C 378 460 384 390 390 330 Z" fill="${d.hair}"/>
        ${shine}`;
    case "short_m":
      return `<path d="M 190 300 C 178 190 250 128 304 130 C 362 132 428 190 412 300 C 404 280 398 268 392 262 C 388 280 380 290 370 296 C 368 274 362 258 352 248 C 344 272 330 286 314 292 C 316 270 312 254 304 244 C 294 268 276 284 256 292 C 260 272 258 258 252 250 C 240 272 222 290 206 298 C 206 284 204 274 200 268 C 196 280 192 292 190 300 Z" fill="${d.hair}"/>
        <path d="M 192 280 C 184 320 188 352 198 372 C 200 346 200 316 204 292 Z" fill="${d.hair}"/>
        <path d="M 410 280 C 418 320 414 352 404 372 C 402 346 402 316 398 292 Z" fill="${d.hair}"/>
        ${shine}`;
  }
}

function torsoPath(d: CharacterDesign): string {
  const male = d.sex === "m";
  const sx = male ? 112 : 140;
  const ex = 600 - sx;
  return `M ${sx} 900 C ${sx} 690 ${sx + 40} 600 ${male ? 250 : 258} 548 L ${male ? 350 : 342} 548 C ${ex - 40} 600 ${ex} 690 ${ex} 900 Z`;
}

// 옷 주름: 어깨에서 가슴으로 흐르는 부드러운 곡선 몇 개 (빛 반대쪽인 오른쪽에 더 많이)
function folds(d: CharacterDesign): string {
  const c = d.outfitShade;
  return `<g fill="none" stroke="${c}" stroke-linecap="round" opacity="0.45">
    <path d="M 205 640 C 222 690 228 750 222 820" stroke-width="2.5"/>
    <path d="M 392 628 C 380 690 382 760 392 840" stroke-width="3"/>
    <path d="M 420 690 C 410 730 412 780 424 830" stroke-width="2"/>
    <path d="M 238 600 C 250 612 258 630 262 652" stroke-width="2"/>
  </g>`;
}

function body(d: CharacterDesign): string {
  const male = d.sex === "m";
  const sx = male ? 112 : 140;
  const ex = 600 - sx;
  const neck = `<path d="M ${male ? 262 : 268} 430 L ${male ? 258 : 266} 548 L ${male ? 342 : 334} 548 L ${male ? 338 : 332} 430 Z" fill="${d.skin}"/>
    <path d="M ${male ? 262 : 268} 450 Q 300 486 ${male ? 338 : 332} 450 L ${male ? 338 : 332} 470 Q 300 500 ${male ? 262 : 268} 470 Z" fill="${d.skinShade}" opacity="0.7"/>
    <path d="M ${male ? 324 : 318} 440 L ${male ? 330 : 324} 546" stroke="${d.skinShade}" stroke-width="10" opacity="0.45"/>`;
  const torso = `M ${sx} 900 C ${sx} 690 ${sx + 40} 600 ${male ? 250 : 258} 548 L ${male ? 350 : 342} 548 C ${ex - 40} 600 ${ex} 690 ${ex} 900 Z`;
  switch (d.outfit) {
    case "cardigan":
      return `${neck}
        <path d="${torso}" fill="${d.inner}"/>
        <path d="M 258 548 L 300 640 L 342 548" fill="none" stroke="#e5ddd0" stroke-width="3"/>
        <path d="M ${sx} 900 C ${sx} 690 ${sx + 40} 600 258 548 L 268 552 L 286 900 Z" fill="${d.outfitMain}"/>
        <path d="M ${ex} 900 C ${ex} 690 ${ex - 40} 600 342 548 L 332 552 L 314 900 Z" fill="${d.outfitMain}"/>
        <path d="M 268 552 L 286 900" stroke="${d.outfitShade}" stroke-width="4"/>
        <path d="M 332 552 L 314 900" stroke="${d.outfitShade}" stroke-width="4"/>
        ${[700, 770, 840].map((y) => `<circle cx="${292 - (y - 700) * 0.02}" cy="${y}" r="5" fill="#c8b18c"/>`).join("")}
        <path d="M ${sx + 20} 760 C ${sx + 40} 700 ${sx + 70} 660 ${sx + 110} 640" fill="none" stroke="${d.outfitShade}" stroke-width="3" opacity="0.6"/>
        <path d="M ${ex - 20} 760 C ${ex - 40} 700 ${ex - 70} 660 ${ex - 110} 640" fill="none" stroke="${d.outfitShade}" stroke-width="3" opacity="0.6"/>
        ${folds(d)}`;
    case "apron":
      return `${neck}
        <path d="${torso}" fill="${d.inner}"/>
        <path d="M 252 560 L 270 548 L 300 600 L 330 548 L 348 560 L 300 640 Z" fill="#ffffff" stroke="#dcd6cc" stroke-width="2"/>
        <path d="M 230 640 L 370 640 L 392 900 L 208 900 Z" fill="${d.outfitMain}"/>
        <path d="M 230 640 L 250 570" stroke="${d.outfitShade}" stroke-width="10"/>
        <path d="M 370 640 L 350 570" stroke="${d.outfitShade}" stroke-width="10"/>
        <rect x="270" y="700" width="60" height="40" rx="6" fill="${d.outfitShade}"/>
        ${folds(d)}`;
    case "sweater":
      return `${neck}
        <path d="${torso}" fill="${d.outfitMain}"/>
        <path d="M 262 548 Q 300 580 338 548 L 344 562 Q 300 600 256 562 Z" fill="${d.outfitShade}"/>
        <path d="M 270 552 Q 300 572 330 552" fill="none" stroke="${d.inner}" stroke-width="5"/>
        ${[620, 660, 700, 740, 780, 820, 860].map((y) => `<path d="M ${sx + 40} ${y} H ${ex - 40}" stroke="${d.outfitShade}" stroke-width="1.5" opacity="0.35"/>`).join("")}
        ${folds(d)}`;
    case "coat":
      return `${neck}
        <path d="${torso}" fill="${d.outfitMain}"/>
        <path d="M 252 548 L 300 660 L 348 548 Z" fill="${d.inner}"/>
        <path d="M 262 548 L 282 600 L 300 560 L 318 600 L 338 548" fill="${d.inner}" stroke="#d9dce2" stroke-width="2"/>
        <path d="M 250 548 L 300 700 L 222 620 Z" fill="${d.outfitShade}"/>
        <path d="M 350 548 L 300 700 L 378 620 Z" fill="${d.outfitShade}"/>
        <path d="M 300 700 L 300 900" stroke="${d.outfitShade}" stroke-width="3"/>
        ${folds(d)}`;
  }
}

export function characterSvg(d: CharacterDesign, expr: Expression): string {
  const f = FACES[expr];
  const uid = `${d.id}-${expr}`;
  const male = d.sex === "m";
  const face = male
    ? "M 196 296 C 194 380 222 436 300 474 C 378 436 406 380 404 296 C 404 196 196 196 196 296 Z"
    : "M 200 300 C 198 384 230 440 300 476 C 370 440 402 384 400 300 C 400 200 200 200 200 300 Z";
  const eyeY = male ? 338 : 336;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <defs>
    <radialGradient id="iris-${uid}" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="${d.iris[0]}" stop-opacity="0.85"/>
      <stop offset="55%" stop-color="${d.iris[0]}"/>
      <stop offset="100%" stop-color="${d.iris[1]}"/>
    </radialGradient>
    <linearGradient id="faceShade-${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${d.skinShade}" stop-opacity="0.9"/>
      <stop offset="28%" stop-color="${d.skinShade}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="face-${uid}"><path d="${face}"/></clipPath>
    <clipPath id="torso-${uid}"><path d="${torsoPath(d)}"/></clipPath>
    <linearGradient id="hair-${uid}" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0%" stop-color="${d.hairLight}"/>
      <stop offset="30%" stop-color="${d.hair}"/>
      <stop offset="100%" stop-color="${d.hairShade}"/>
    </linearGradient>
    <linearGradient id="hairBack-${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${d.hair}"/>
      <stop offset="100%" stop-color="${d.hairShade}"/>
    </linearGradient>
    <!-- 주광은 왼쪽 위(서점 조명). 오른쪽으로 갈수록 그늘이 진다 -->
    <linearGradient id="side-${uid}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fff6e8" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#3a1f2a" stop-opacity="0.28"/>
    </linearGradient>
    <filter id="soft-${uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
  </defs>
  ${backHair(d).replaceAll(`fill="${d.hair}"`, `fill="url(#hairBack-${uid})"`)}
  ${body(d)}
  <rect x="0" y="540" width="600" height="360" fill="url(#side-${uid})" clip-path="url(#torso-${uid})"/>
  <ellipse cx="${male ? 194 : 198}" cy="345" rx="13" ry="24" fill="${d.skin}" stroke="${OUTLINE}" stroke-width="1.5" opacity="0.95"/>
  <ellipse cx="${male ? 406 : 402}" cy="345" rx="13" ry="24" fill="${d.skin}" stroke="${OUTLINE}" stroke-width="1.5" opacity="0.95"/>
  <path d="${face}" fill="${d.skin}" stroke="${OUTLINE}" stroke-width="2"/>
  <g clip-path="url(#face-${uid})">
    <rect x="180" y="200" width="240" height="300" fill="url(#faceShade-${uid})"/>
    <path d="M 210 300 C 214 400 250 446 300 470 C 260 430 236 380 230 300 Z" fill="${d.skinShade}" opacity="0.25"/>
    <rect x="180" y="200" width="240" height="300" fill="url(#side-${uid})"/>
    <ellipse cx="300" cy="312" rx="110" ry="20" fill="${d.skinShade}" opacity="0.45" filter="url(#soft-${uid})"/>
    <ellipse cx="262" cy="372" rx="14" ry="6" fill="#fffaf3" opacity="0.35" filter="url(#soft-${uid})"/>
  </g>
  <g filter="url(#soft-${uid})" opacity="${f.blush}">
    <ellipse cx="240" cy="386" rx="27" ry="11" fill="#f48f8f"/>
    <ellipse cx="360" cy="386" rx="27" ry="11" fill="#f48f8f"/>
  </g>
  ${f.blush > 0.4 ? `<g stroke="#e57373" stroke-width="2" opacity="0.55" stroke-linecap="round"><path d="M 226 384 l 6 -8"/><path d="M 238 386 l 6 -8"/><path d="M 250 388 l 6 -8"/><path d="M 350 388 l 6 -8"/><path d="M 362 386 l 6 -8"/><path d="M 374 384 l 6 -8"/></g>` : ""}
  ${eyeSvg(d, f, 245, eyeY, -1, uid)}
  ${eyeSvg(d, f, 355, eyeY, 1, uid)}
  <path d="M 301 372 q -4 9 1 12" fill="none" stroke="${OUTLINE}" stroke-width="1.8" opacity="0.5" stroke-linecap="round"/>
  ${mouthSvg(f)}
  ${d.glasses ? `<g fill="none" stroke="#2d2d35" stroke-width="3.2"><rect x="203" y="302" width="86" height="70" rx="30" fill="#ffffff" fill-opacity="0.08"/><rect x="311" y="302" width="86" height="70" rx="30" fill="#ffffff" fill-opacity="0.08"/><path d="M 289 330 Q 300 322 311 330"/><path d="M 203 326 L 190 320"/><path d="M 397 326 L 410 320"/></g><path d="M 214 312 l 18 -6" stroke="#ffffff" stroke-width="4" opacity="0.6" stroke-linecap="round"/>` : ""}
  ${frontHair(d).replaceAll(`fill="${d.hair}"`, `fill="url(#hair-${uid})"`)}
  <g fill="none" stroke="${d.hairLight}" stroke-linecap="round" opacity="0.35">
    <path d="M 246 160 C 236 200 232 240 236 268" stroke-width="2"/>
    <path d="M 330 158 C 342 196 348 232 344 262" stroke-width="2"/>
    <path d="M 214 196 C 204 236 202 270 206 300" stroke-width="1.6"/>
  </g>
  <g opacity="0.78">${browSvg(d, f, 245, 294, -1)}${browSvg(d, f, 355, 294, 1)}</g>
  ${f.sweat ? `<path d="M 410 270 q 8 14 0 22 q -8 -8 0 -22 Z" fill="#bfe3f5" stroke="#7fb6d3" stroke-width="1.5"/>` : ""}
</svg>`;
}

export function designSheetSvg(d: CharacterDesign, exprs: readonly Expression[], name: string): string {
  const cell = 300;
  const cols = 4;
  const rows = Math.ceil(exprs.length / cols);
  const items = exprs
    .map((e, i) => {
      const x = (i % cols) * cell;
      const y = Math.floor(i / cols) * (cell + 40);
      const inner = characterSvg(d, e)
        .replace(/<svg[^>]*>/, "")
        .replace("</svg>", "");
      return `<g transform="translate(${x} ${y})"><rect width="${cell}" height="${cell + 30}" fill="#fffaf4" stroke="#eadfce"/><g transform="translate(-75 -40) scale(0.75)">${inner}</g><rect y="${cell}" width="${cell}" height="30" fill="#f3e6d6"/><text x="${cell / 2}" y="${cell + 21}" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#5b3a33">${e}</text></g>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * cell} ${rows * (cell + 40) + 60}">
  <rect width="100%" height="100%" fill="#fbf4ea"/>
  <text x="20" y="40" font-family="sans-serif" font-size="26" fill="#5b3a33">${name} — 표정 디자인 시트</text>
  <g transform="translate(0 60)">${items}</g>
</svg>`;
}
