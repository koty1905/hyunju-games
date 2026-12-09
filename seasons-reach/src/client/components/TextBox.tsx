import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "../lib/audio";
import { useVoiceStatus } from "../lib/voice";

export interface Line {
  speaker: string | null;
  text: string;
  color?: string;
  kind: "narration" | "player" | "character";
}

// 앱의 입력 계층이 '진행' 행동을 대화창에 전달하는 통로
export const textboxControl: { handle: (() => void) | null } = { handle: null };

// 글자가 한 자씩 나타나는 대화창 (visual-novel 스킬 Pattern 1).
// 문장 전체를 한 번에 배치하고 남은 부분만 숨기므로, 글자가 늘어나도 줄바꿈이 흔들리지 않는다.
// 첫 입력은 문장을 완성하고, 두 번째 입력이 다음으로 넘긴다.
export function TextBox({
  line,
  speed,
  canAdvance,
  onAdvance,
  auto,
  autoDelay,
  footer,
  compact = false,
}: {
  line: Line;
  speed: number;
  canAdvance: boolean;
  onAdvance: () => void;
  auto: boolean;
  autoDelay: number;
  footer?: React.ReactNode;
  compact?: boolean;
}) {
  const chars = [...line.text]; // 한글·이모지를 글자 단위로 자른다
  const [shown, setShown] = useState(speed > 0 ? 0 : chars.length);
  const done = shown >= chars.length;
  const key = line.text + "\u0000" + line.speaker;
  const voiced = line.kind === "character";

  useEffect(() => {
    setShown(speed > 0 ? 0 : [...line.text].length);
  }, [key, speed, line.text]);

  // 타이핑 중에는 음악을 낮추고(덕킹), 인물 대사에는 작은 타자음을 낸다
  useEffect(() => {
    if (done || speed <= 0) return;
    audio.duck(true);
    const t = setInterval(() => {
      setShown((n) => Math.min(chars.length, n + 1));
      if (voiced) audio.blip();
    }, 1000 / speed);
    return () => {
      clearInterval(t);
      audio.duck(false);
    };
  }, [done, speed, chars.length, voiced]);

  // 자동 진행: 글이 다 나온 뒤 길이에 비례해 기다린다. 선택지에서는 canAdvance가 false라 멈춘다.
  // 목소리가 나오는 대사는 음성이 끝날 때까지 기다린 뒤 짧게 쉬고 넘긴다.
  const voice = useVoiceStatus();
  const spoke = useRef(false);
  useEffect(() => {
    spoke.current = false;
  }, [key]);
  if (voice === "playing") spoke.current = true;
  useEffect(() => {
    if (!auto || !done || !canAdvance || voice !== "idle") return;
    const t = setTimeout(onAdvance, spoke.current ? 700 : autoDelay + chars.length * 28);
    return () => clearTimeout(t);
  }, [auto, done, canAdvance, onAdvance, autoDelay, chars.length, voice]);

  const doneRef = useRef(done);
  doneRef.current = done;
  const handle = useCallback(() => {
    if (!doneRef.current) setShown(chars.length);
    else if (canAdvance) onAdvance();
  }, [chars.length, canAdvance, onAdvance]);

  useEffect(() => {
    textboxControl.handle = handle;
    return () => {
      if (textboxControl.handle === handle) textboxControl.handle = null;
    };
  }, [handle]);

  const narration = line.kind === "narration";
  const visible = chars.slice(0, shown).join("");
  const rest = chars.slice(shown).join("");
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label="대화 넘기기"
      data-testid="textbox"
      onClick={handle}
      className={`textbox relative w-full cursor-pointer select-none rounded-2xl px-5 ${compact ? "pb-3 pt-6" : "pb-5 pt-7"} text-left`}
    >
      {line.speaker && (
        <div
          className="absolute -top-4 left-5 rounded-full px-4 py-1 font-serif font-bold tracking-wide text-white shadow-md"
          style={{ background: line.color ?? "#8a6a7a", fontSize: "calc(15px * var(--text-scale, 1))" }}
          data-testid="speaker"
        >
          {line.speaker}
        </div>
      )}
      <p
        data-testid="line"
        className={`min-h-[3.2em] whitespace-pre-wrap font-serif leading-relaxed ${narration ? "italic text-[#5e4a54]" : "text-ink"}`}
        style={{ fontSize: `calc(${compact ? 17 : 19}px * var(--text-scale, 1))` }}
      >
        <span aria-hidden data-testid="line-shown">{visible}</span>
        <span aria-hidden className="invisible">
          {rest}
        </span>
        <span className="sr-only">{line.text}</span>
        {done && canAdvance && (
          <span className="caret ml-1 text-rose" aria-hidden>
            ▼
          </span>
        )}
      </p>
      {footer}
    </div>
  );
}
