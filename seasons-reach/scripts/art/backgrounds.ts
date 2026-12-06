// 장소별 배경 일러스트 생성기 (1600×900, 16:9). 부드러운 파스텔 색감과 따뜻한 조명을 기준으로 한다.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const W = 1600;
const H = 900;

const SPINES = ["#c98a6b", "#8fa6a0", "#d9b77a", "#7d8fb3", "#b27b8c", "#e3d3b8", "#6f8a6a", "#c4a2c9", "#a65f4f", "#e8c29a", "#5f7286", "#d7a3a0"];

function shelf(x: number, y: number, w: number, h: number, rows: number, seed: number, dim = 1): string {
  const r = rng(seed);
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#7a5238"/>`;
  out += `<rect x="${x + 10}" y="${y + 10}" width="${w - 20}" height="${h - 20}" fill="#4b3123"/>`;
  const rowH = (h - 20) / rows;
  for (let i = 0; i < rows; i++) {
    const ry = y + 10 + i * rowH;
    let bx = x + 14;
    while (bx < x + w - 24) {
      const bw = 10 + r() * 16;
      const bh = rowH * (0.62 + r() * 0.3);
      const tilt = r() < 0.06 ? 8 : 0;
      const color = SPINES[Math.floor(r() * SPINES.length)];
      out += `<rect x="${bx.toFixed(1)}" y="${(ry + rowH - bh - 6).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${color}" opacity="${0.9 * dim}" transform="rotate(${tilt} ${bx} ${ry + rowH - 6})"/>`;
      if (r() < 0.5) out += `<rect x="${(bx + 2).toFixed(1)}" y="${(ry + rowH - bh + 8).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="3" fill="#ffffff" opacity="0.35"/>`;
      // 손글씨 카드
      if (r() < 0.07) out += `<rect x="${(bx + 2).toFixed(1)}" y="${(ry + rowH - 46).toFixed(1)}" width="26" height="34" rx="2" fill="#fff8e8" transform="rotate(-6 ${bx} ${ry})"/>`;
      bx += bw + 1.5;
    }
    out += `<rect x="${x + 10}" y="${(ry + rowH - 6).toFixed(1)}" width="${w - 20}" height="8" fill="#8a5d40"/>`;
  }
  return out;
}

function rainStreaks(seed: number, x0: number, y0: number, w: number, h: number, n: number, opacity = 0.35): string {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * w;
    const y = y0 + r() * h;
    const l = 14 + r() * 22;
    out += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 4).toFixed(1)}" y2="${(y + l).toFixed(1)}" stroke="#dfe9f5" stroke-width="1.4" opacity="${(opacity * (0.5 + r() * 0.5)).toFixed(2)}"/>`;
  }
  return out;
}

const lampGlow = (cx: number, cy: number, r: number, color = "#ffd7a0", o = 0.55) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#glow)" opacity="${o}"/><path d="M ${cx - 26} ${cy - 10} L ${cx + 26} ${cy - 10} L ${cx + 16} ${cy - 34} L ${cx - 16} ${cy - 34} Z" fill="#3b2a20"/><ellipse cx="${cx}" cy="${cy - 8}" rx="22" ry="7" fill="${color}"/><line x1="${cx}" y1="0" x2="${cx}" y2="${cy - 34}" stroke="#2b1f18" stroke-width="2"/>`;

const DEFS = `<defs>
  <radialGradient id="glow"><stop offset="0%" stop-color="#ffe2b0" stop-opacity="0.95"/><stop offset="100%" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a77653"/><stop offset="100%" stop-color="#6e4a33"/></linearGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f3dcc0"/><stop offset="100%" stop-color="#e2c19f"/></linearGradient>
  <linearGradient id="duskSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5c6a8f"/><stop offset="100%" stop-color="#a6a3bd"/></linearGradient>
  <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1f2742"/><stop offset="100%" stop-color="#46507a"/></linearGradient>
  <linearGradient id="daySky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a9cfe8"/><stop offset="100%" stop-color="#f6e2d2"/></linearGradient>
  <linearGradient id="wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3d4561"/><stop offset="100%" stop-color="#20263a"/></linearGradient>
  <filter id="blur4"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="blur10"><feGaussianBlur stdDeviation="10"/></filter>
</defs>`;

function wrap(body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">${DEFS}${body}</svg>`;
}

function bookstoreInterior(variant: "evening" | "night" | "reading"): string {
  const sky = variant === "evening" ? "url(#duskSky)" : "url(#nightSky)";
  const dim = variant === "night" ? 0.8 : 1;
  let s = `<rect width="${W}" height="${H}" fill="url(#wall)"/>`;
  // 창
  s += `<rect x="620" y="120" width="360" height="400" fill="${sky}"/>`;
  s += `<g opacity="0.8">${[0, 1, 2, 3, 4].map((i) => `<rect x="${640 + i * 66}" y="${300 + (i % 2) * 30}" width="50" height="${220 - (i % 2) * 30}" fill="#2c3350" opacity="0.6"/>`).join("")}</g>`;
  s += variant === "evening" ? `<g>${rainStreaks(7, 620, 120, 360, 400, 120, 0.6)}</g>` : `<circle cx="900" cy="190" r="22" fill="#f5efd8" opacity="0.8"/>`;
  s += `<rect x="610" y="110" width="380" height="420" fill="none" stroke="#6b4630" stroke-width="20"/><line x1="800" y1="120" x2="800" y2="520" stroke="#6b4630" stroke-width="10"/><line x1="620" y1="320" x2="980" y2="320" stroke="#6b4630" stroke-width="10"/>`;
  s += `<rect x="600" y="520" width="400" height="24" fill="#8a5d40"/>`;
  s += `<g>${[0, 1, 2].map((i) => `<rect x="${640 + i * 60}" y="${470}" width="${40}" height="${50}" fill="${SPINES[i + 3]}"/>`).join("")}<path d="M 880 520 q 10 -60 40 -70 q -10 40 20 70 Z" fill="#7aa07a"/></g>`;
  // 서가
  s += shelf(40, 90, 520, 660, 5, 11, dim);
  s += shelf(1040, 90, 520, 660, 5, 23, dim);
  // 바닥
  s += `<rect x="0" y="740" width="${W}" height="160" fill="url(#floor)"/>`;
  s += [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${i * 220}" y1="740" x2="${i * 220 - 120}" y2="900" stroke="#5e3f2b" stroke-width="2" opacity="0.5"/>`).join("");
  // 진열대
  if (variant !== "reading") {
    s += `<rect x="560" y="640" width="480" height="120" rx="6" fill="#8d6145"/><rect x="560" y="630" width="480" height="18" fill="#a77556"/>`;
    s += [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${590 + i * 74}" y="${600}" width="56" height="34" fill="${SPINES[(i * 5) % SPINES.length]}" transform="rotate(${i % 2 ? 4 : -3} ${618 + i * 74} 617)"/><rect x="${604 + i * 74}" y="${560}" width="26" height="36" rx="2" fill="#fff8e8" transform="rotate(${i % 2 ? -5 : 4} ${617 + i * 74} 578)"/>`).join("");
  } else {
    // 낭독회 의자
    s += [0, 1, 2, 3, 4].map((i) => {
      const cx = 420 + i * 190;
      const cy = 760 - Math.abs(i - 2) * 30;
      return `<g><rect x="${cx - 40}" y="${cy - 110}" width="80" height="16" rx="4" fill="#6d4a35"/><rect x="${cx - 40}" y="${cy - 40}" width="80" height="14" rx="4" fill="#8d6145"/><line x1="${cx - 34}" y1="${cy - 110}" x2="${cx - 34}" y2="${cy + 20}" stroke="#5a3c2b" stroke-width="7"/><line x1="${cx + 34}" y1="${cy - 110}" x2="${cx + 34}" y2="${cy + 20}" stroke="#5a3c2b" stroke-width="7"/></g>`;
    }).join("");
    s += `<g><rect x="760" y="560" width="80" height="120" fill="#6d4a35"/><rect x="740" y="550" width="120" height="16" fill="#8d6145"/></g>`;
  }
  // 조명
  s += lampGlow(300, 120, 260, "#ffd7a0", variant === "night" ? 0.35 : 0.55);
  s += lampGlow(800, 90, 300, "#ffd7a0", variant === "night" ? 0.4 : 0.5);
  s += lampGlow(1300, 120, 260, "#ffd7a0", variant === "night" ? 0.25 : 0.55);
  if (variant === "night") s += `<rect width="${W}" height="${H}" fill="#1b2140" opacity="0.18"/>`;
  return wrap(s);
}

function counterCloseup(): string {
  let s = `<rect width="${W}" height="${H}" fill="url(#wall)"/>`;
  s += `<g filter="url(#blur10)" opacity="0.9">${shelf(0, 40, 700, 620, 4, 31)}${shelf(900, 40, 700, 620, 4, 37)}</g>`;
  s += `<g filter="url(#blur4)">${lampGlow(520, 100, 320)}${lampGlow(1150, 80, 300)}</g>`;
  s += `<rect x="0" y="640" width="${W}" height="260" fill="#8d6145"/><rect x="0" y="626" width="${W}" height="24" fill="#a77556"/>`;
  // 찻잔 두 개
  const cup = (x: number) =>
    `<ellipse cx="${x}" cy="700" rx="70" ry="16" fill="#e9dfd0"/><path d="M ${x - 46} 640 L ${x + 46} 640 L ${x + 36} 698 Q ${x} 712 ${x - 36} 698 Z" fill="#fbf6ee"/><ellipse cx="${x}" cy="640" rx="46" ry="11" fill="#b9864e"/><path d="M ${x + 44} 652 q 26 4 16 26 q -6 8 -20 6" fill="none" stroke="#fbf6ee" stroke-width="8"/><path d="M ${x - 10} 620 q -14 -24 4 -44 q 16 -18 0 -40" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.4"/>`;
  s += cup(980) + cup(1220);
  s += `<g transform="rotate(-8 600 660)"><rect x="540" y="630" width="120" height="80" rx="4" fill="#fff8e8"/>${[0, 1, 2, 3].map((i) => `<line x1="556" y1="${650 + i * 14}" x2="${640 - (i % 2) * 20}" y2="${650 + i * 14}" stroke="#7a5a4a" stroke-width="2" opacity="0.6"/>`).join("")}</g>`;
  s += `<rect x="380" y="660" width="110" height="24" rx="12" fill="#2b2b2b"/><rect x="372" y="665" width="20" height="14" rx="4" fill="#c9a36a"/>`;
  return wrap(s);
}

function street(variant: "rain" | "night"): string {
  let s = `<rect width="${W}" height="${H}" fill="${variant === "rain" ? "url(#duskSky)" : "url(#nightSky)"}"/>`;
  const r = rng(variant === "rain" ? 3 : 5);
  // 건물들
  const blds = [
    [0, 140, 300], [280, 210, 240], [500, 100, 260], [1060, 160, 280], [1320, 120, 300],
  ];
  for (const [x, y, w] of blds) {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${700 - y}" fill="#2b3048"/>`;
    for (let wy = y + 30; wy < 620; wy += 60)
      for (let wx = x + 24; wx < x + w - 40; wx += 56)
        if (r() < 0.45) s += `<rect x="${wx}" y="${wy}" width="30" height="34" fill="#ffd79a" opacity="${(0.4 + r() * 0.5).toFixed(2)}"/>`;
  }
  // 서점 (가운데)
  s += `<rect x="760" y="300" width="300" height="400" fill="#5a4033"/><rect x="740" y="290" width="340" height="24" fill="#3a2a22"/>`;
  s += `<rect x="790" y="420" width="240" height="250" fill="#ffcf8a" opacity="0.9"/><rect x="790" y="420" width="240" height="250" fill="url(#glow)"/>`;
  s += shelf(800, 440, 220, 220, 3, 41).replace(/fill="#7a5238"/, 'fill="#7a5238" opacity="0.6"');
  s += `<rect x="830" y="330" width="160" height="56" rx="6" fill="#d7b98f"/><text x="910" y="368" text-anchor="middle" font-family="serif" font-size="30" fill="#4a2f28">문장 사이</text>`;
  s += `<circle cx="910" cy="545" r="240" fill="url(#glow)" opacity="0.5"/>`;
  // 길
  s += `<rect x="0" y="700" width="${W}" height="200" fill="url(#wet)"/>`;
  s += `<g opacity="0.55" filter="url(#blur4)"><rect x="790" y="710" width="240" height="160" fill="#ffcf8a" opacity="0.5"/>${[0, 1, 2, 3, 4].map(() => `<rect x="${(r() * W).toFixed(0)}" y="${720 + r() * 150}" width="${40 + r() * 120}" height="4" fill="#ffd79a" opacity="0.6"/>`).join("")}</g>`;
  // 가로등
  for (const lx of [380, 1300]) {
    s += `<line x1="${lx}" y1="300" x2="${lx}" y2="720" stroke="#1d2133" stroke-width="10"/><path d="M ${lx} 300 q 30 -20 60 0" fill="none" stroke="#1d2133" stroke-width="8"/><circle cx="${lx + 60}" cy="310" r="10" fill="#fff1c9"/><circle cx="${lx + 60}" cy="310" r="120" fill="url(#glow)" opacity="0.6"/>`;
  }
  if (variant === "rain") s += rainStreaks(17, 0, 0, W, H, 420, 0.45);
  else s += `<g opacity="0.5">${[0, 1, 2, 3, 4, 5].map(() => `<ellipse cx="${(r() * W).toFixed(0)}" cy="${780 + r() * 100}" rx="${60 + r() * 80}" ry="10" fill="#7d86ad" opacity="0.4"/>`).join("")}</g>`;
  return wrap(s);
}

function home(): string {
  let s = `<rect width="${W}" height="${H}" fill="#e9d6c6"/>`;
  s += `<rect x="900" y="110" width="520" height="420" fill="url(#duskSky)"/><rect x="890" y="100" width="540" height="440" fill="none" stroke="#f6efe6" stroke-width="20"/>`;
  s += `<path d="M 900 420 Q 1160 330 1420 420 L 1420 440 L 900 440 Z" fill="#2c3350" opacity="0.7"/><path d="M 980 380 L 1340 380" stroke="#ffd79a" stroke-width="3" opacity="0.6"/>`;
  s += `<rect x="0" y="700" width="${W}" height="200" fill="#b49278"/>`;
  s += `<rect x="160" y="520" width="520" height="24" fill="#8d6145"/><rect x="180" y="544" width="20" height="170" fill="#6d4a35"/><rect x="640" y="544" width="20" height="170" fill="#6d4a35"/>`;
  s += `<rect x="260" y="450" width="200" height="70" rx="4" fill="#ffffff"/><rect x="470" y="480" width="56" height="40" rx="6" fill="#f2c27f"/>`;
  s += `<rect x="1030" y="560" width="300" height="140" rx="20" fill="#c7a7c4"/><rect x="1010" y="520" width="340" height="60" rx="26" fill="#d6b8d3"/>`;
  s += lampGlow(420, 140, 280);
  return wrap(s);
}

function cafe(): string {
  let s = `<rect width="${W}" height="${H}" fill="#f6e7d4"/>`;
  s += `<rect x="80" y="100" width="900" height="460" fill="url(#daySky)"/>${[0, 1, 2].map((i) => `<line x1="${80 + i * 300 + 300}" y1="100" x2="${80 + i * 300 + 300}" y2="560" stroke="#efe2cf" stroke-width="14"/>`).join("")}`;
  s += `<rect x="80" y="560" width="900" height="20" fill="#c49a6c"/>`;
  s += `<path d="M 80 560 L 980 560 L 1200 900 L 0 900 Z" fill="#ffe7b0" opacity="0.35"/>`;
  s += `<rect x="1060" y="420" width="480" height="300" fill="#6b4f3a"/><rect x="1040" y="400" width="520" height="30" fill="#8a6a50"/><rect x="1120" y="300" width="80" height="100" rx="10" fill="#c9c3bb"/><rect x="1240" y="320" width="60" height="80" rx="8" fill="#a8703f"/>`;
  s += `<rect x="0" y="720" width="${W}" height="180" fill="#c49a6c"/>`;
  s += [260, 640].map((x) => `<ellipse cx="${x}" cy="700" rx="110" ry="20" fill="#e8d2b5"/><rect x="${x - 6}" y="700" width="12" height="120" fill="#7a5a40"/>`).join("");
  return wrap(s);
}

function riverside(): string {
  let s = `<rect width="${W}" height="${H}" fill="url(#daySky)"/>`;
  s += `<path d="M 0 420 Q 400 380 800 420 T 1600 410 L 1600 900 L 0 900 Z" fill="#9fc0d6"/><path d="M 0 470 Q 400 440 800 470 T 1600 460" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.6"/>`;
  s += `<path d="M 0 620 Q 800 560 1600 640 L 1600 900 L 0 900 Z" fill="#cdb79a"/><path d="M 0 700 Q 800 640 1600 720 L 1600 900 L 0 900 Z" fill="#a9c79a"/>`;
  const r = rng(51);
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 260;
    s += `<rect x="${x}" y="440" width="16" height="200" fill="#6d4a35"/><g>${Array.from({ length: 16 }, () => `<circle cx="${(x + 8 + (r() - 0.5) * 220).toFixed(0)}" cy="${(420 + (r() - 0.5) * 140).toFixed(0)}" r="${(30 + r() * 30).toFixed(0)}" fill="#f6c9d4" opacity="0.75"/>`).join("")}</g>`;
  }
  s += `<path d="M 700 330 L 1500 330" stroke="#d9d4cf" stroke-width="16"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${760 + i * 170}" y="330" width="14" height="90" fill="#cfc8c0"/>`).join("")}`;
  return wrap(s);
}

function alley(): string {
  let s = `<rect width="${W}" height="${H}" fill="url(#daySky)"/>`;
  s += `<path d="M 0 0 L 520 220 L 520 760 L 0 900 Z" fill="#d3a77f"/><path d="M 1600 0 L 1080 220 L 1080 760 L 1600 900 Z" fill="#b8c3cf"/>`;
  s += `<path d="M 520 760 L 1080 760 L 1600 900 L 0 900 Z" fill="#9b9188"/>`;
  s += `<rect x="560" y="300" width="480" height="460" fill="#f0e3d0"/>`;
  s += [["분식", 80, 300, "#e46f5b"], ["카페", 1260, 320, "#6b8f71"], ["복사", 200, 520, "#5f7286"], ["책방", 1340, 560, "#a65f4f"]]
    .map(([t, x, y, c]) => `<rect x="${x}" y="${y}" width="140" height="56" rx="8" fill="${c}"/><text x="${Number(x) + 70}" y="${Number(y) + 38}" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#fff">${t}</text>`)
    .join("");
  s += `<path d="M 0 120 Q 800 240 1600 120" fill="none" stroke="#2b2b2b" stroke-width="3"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${120 + i * 220}" cy="${150 + Math.sin(i) * 20 + 40}" r="10" fill="#ffd79a"/>`).join("")}`;
  return wrap(s);
}

function cinema(): string {
  let s = `<rect width="${W}" height="${H}" fill="url(#nightSky)"/>`;
  s += `<rect x="300" y="160" width="1000" height="560" fill="#7d3b3b"/><rect x="260" y="140" width="1080" height="40" fill="#5a2a2a"/>`;
  s += `<rect x="420" y="200" width="760" height="140" fill="#f4e3c1"/><text x="800" y="290" text-anchor="middle" font-family="serif" font-size="72" fill="#5a2a2a">윤서극장</text>`;
  s += Array.from({ length: 30 }, (_, i) => `<circle cx="${430 + i * 25.5}" cy="190" r="6" fill="#ffe6a8"/>`).join("");
  s += `<rect x="560" y="430" width="480" height="290" fill="#2a1a1a"/><rect x="580" y="450" width="200" height="260" fill="#ffcf8a" opacity="0.7"/><rect x="820" y="450" width="200" height="260" fill="#ffcf8a" opacity="0.7"/>`;
  s += `<rect x="360" y="400" width="140" height="200" fill="#efe3cf"/><rect x="1100" y="400" width="140" height="200" fill="#efe3cf"/>`;
  s += `<rect x="0" y="720" width="${W}" height="180" fill="#3b3542"/><circle cx="800" cy="560" r="420" fill="url(#glow)" opacity="0.35"/>`;
  return wrap(s);
}

function cityMap(): string {
  let s = `<rect width="${W}" height="${H}" fill="#f5ecdf"/>`;
  s += `<path d="M -20 760 C 300 640 520 820 820 700 C 1100 590 1300 690 1620 560 L 1620 900 L -20 900 Z" fill="#bcd6e4"/>`;
  s += `<path d="M -20 760 C 300 640 520 820 820 700 C 1100 590 1300 690 1620 560" fill="none" stroke="#9cc0d4" stroke-width="6"/>`;
  s += `<path d="M 1200 650 L 1380 470" stroke="#d2c4b0" stroke-width="24"/>`;
  const roads = ["M 0 330 C 400 300 900 360 1600 260", "M 520 0 C 500 300 560 600 640 900", "M 160 900 C 300 600 260 300 380 0", "M 1100 0 C 1060 300 1200 500 1300 900"];
  s += roads.map((d) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="22"/><path d="${d}" fill="none" stroke="#e7d9c6" stroke-width="2" stroke-dasharray="14 12"/>`).join("");
  const r = rng(77);
  for (let i = 0; i < 60; i++) {
    const x = r() * W;
    const y = r() * 560;
    s += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(30 + r() * 50).toFixed(0)}" height="${(24 + r() * 40).toFixed(0)}" rx="4" fill="${["#ead9c4", "#e4d3c0", "#efe0cf"][i % 3]}"/>`;
  }
  for (let i = 0; i < 26; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * 600).toFixed(0)}" r="${(10 + r() * 16).toFixed(0)}" fill="#cfe0bf"/>`;
  s += `<text x="80" y="90" font-family="serif" font-size="48" fill="#8a6a50" opacity="0.6">윤서시</text>`;
  return wrap(s);
}

export const BACKGROUNDS: Record<string, () => string> = {
  bookstore_evening: () => bookstoreInterior("evening"),
  bookstore_night: () => bookstoreInterior("night"),
  bookstore_reading: () => bookstoreInterior("reading"),
  bookstore_counter: counterCloseup,
  street_rain: () => street("rain"),
  street_night: () => street("night"),
  home_evening: home,
  cafe,
  riverside,
  alley,
  cinema,
  map: cityMap,
};
