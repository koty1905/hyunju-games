import { useEffect, useMemo, useRef, useState } from "react";
import { EXPRESSIONS } from "../../shared/schema";
import type { Presentation } from "../../engine/state";
import { bgUrl, portraitUrl, stageIllustration } from "../lib/assets";
import { RainCanvas } from "./RainCanvas";
import { Foreground } from "./SceneDepth";

// 카메라 연출: 배경과 인물의 확대·이동
const CAMERA = {
  wide: { bg: "scale(1)", ch: "translateY(6%) scale(0.9)", blur: 0 },
  medium: { bg: "scale(1.05)", ch: "translateY(4%) scale(1)", blur: 0 },
  close: { bg: "scale(1.12)", ch: "translateY(14%) scale(1.2)", blur: 1 },
  closeup: { bg: "scale(1.18)", ch: "translateY(28%) scale(1.45)", blur: 2.5 },
  pan: { bg: "scale(1.08) translateX(-3%)", ch: "translateY(4%) scale(1)", blur: 0 },
} as const;

const LIGHT: Record<Presentation["timeOfDay"], string> = {
  morning: "linear-gradient(180deg, rgb(255 244 220 / 0.18), transparent 60%)",
  afternoon: "linear-gradient(180deg, rgb(255 226 170 / 0.14), transparent 70%)",
  evening: "radial-gradient(ellipse at 50% 10%, rgb(255 200 140 / 0.18), transparent 70%), linear-gradient(0deg, rgb(60 30 50 / 0.18), transparent 50%)",
  night: "radial-gradient(ellipse at 50% 20%, rgb(255 190 130 / 0.1), transparent 60%), linear-gradient(0deg, rgb(20 25 60 / 0.35), rgb(20 25 60 / 0.15))",
};

const EXTERIOR = (bg: string) => bg.startsWith("street") || bg === "riverside" || bg === "alley" || bg === "cinema";

export function Stage({ p, dimmed = false, shift = false }: { p: Presentation; dimmed?: boolean; shift?: boolean }) {
  const [layers, setLayers] = useState<{ id: string; key: number }[]>([{ id: p.background, key: 0 }]);
  const [dip, setDip] = useState(0);
  const prevBg = useRef(p.background);

  useEffect(() => {
    if (prevBg.current === p.background) return;
    prevBg.current = p.background;
    if (p.transition === "dip") setDip((d) => d + 1);
    setLayers((ls) => [...ls.slice(-1), { id: p.background, key: (ls.at(-1)?.key ?? 0) + 1 }]);
  }, [p.background, p.transition]);

  const cam = CAMERA[p.camera];
  const rain = p.weather === "rain";
  const showRain = rain && EXTERIOR(p.background);
  const illustration = stageIllustration(p);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#1d1820]" aria-hidden>
      <div className="depth-back"><div className="stage-layer absolute inset-0" style={{ transform: cam.bg, filter: `blur(${cam.blur}px)${dimmed ? " brightness(0.75)" : ""}` }}>
        {illustration ? <img key={illustration} src={illustration} alt="" draggable={false} className="bg-fade-enter absolute inset-0 h-full w-full object-cover" /> : layers.map((l, i) => (
          <img
            key={l.key}
            src={bgUrl(l.id)}
            alt=""
            draggable={false}
            className={`absolute inset-0 h-full w-full object-cover ${i === layers.length - 1 && l.key > 0 ? "bg-fade-enter" : ""}`}
          />
        ))}
      </div></div>
      {rain && !showRain && <WindowRainTint />}
      <div className="pointer-events-none absolute inset-0" style={{ background: LIGHT[p.timeOfDay] }} />
      {p.character && !illustration && <div className="depth-actor"><Character id={p.character} p={p} transform={`${shift ? "translateX(-22%) " : ""}${cam.ch}`} /></div>}
      <Foreground background={p.background} />
      {showRain && <RainCanvas intensity={1} />}
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 160px rgb(20 10 20 / 0.45)" }} />
      {dip > 0 && <div key={dip} className="dip pointer-events-none absolute inset-0 bg-black" />}
    </div>
  );
}

function WindowRainTint() {
  // 실내에서는 빗소리 대신 창 쪽에서 들어오는 서늘한 빛으로 비를 표현한다
  return <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(90 110 150 / 0.12), transparent 55%)" }} />;
}

function Character({ id, p, transform }: { id: string; p: Presentation; transform: string }) {
  const urls = useMemo(() => EXPRESSIONS.map((e) => [e, portraitUrl(id, e, p.background)] as const), [id, p.background]);
  return (
    <div className="stage-layer pointer-events-none absolute inset-x-0 bottom-0 flex h-full justify-center" style={{ transform }}>
      <div key={id} className="sprite-enter relative h-[104%] translate-y-[2%]">
        <div key={`${p.gesture}-${p.gestureSeq}`} className={`h-full g-${p.gesture}`}>
          <div className="breathe relative h-full">
            {urls.map(([e, url]) => (
              <img
                key={e}
                src={url}
                alt={e === p.expression ? `${id} ${e}` : ""}
                data-expression={e === p.expression ? e : undefined}
                draggable={false}
                className="expr-img absolute bottom-0 left-1/2 h-full max-w-none -translate-x-1/2 drop-shadow-[0_10px_30px_rgba(40,20,30,0.35)]"
                style={{ opacity: e === p.expression ? 1 : 0, position: e === "neutral" ? "relative" : "absolute" }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
