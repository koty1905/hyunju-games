import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHARACTERS } from "../../data/characters";
import { getScenario } from "../../data/scenario";
import { availableOptions, getNode, resolveText } from "../../engine/scenario";
import { describeAttitude, STAGE_LABEL } from "../../engine/relationship";
import type { GameState } from "../../engine/state";
import { Stage } from "../components/Stage";
import { TextBox, type Line } from "../components/TextBox";
import { FreeTalkPanel } from "../components/FreeTalkPanel";
import { FxLayer } from "../components/FxLayer";
import { useGame } from "../store/game";
import { usePortrait } from "../lib/usePortrait";
import { charUrl } from "../lib/assets";
import { trapTab, useAutoFocus } from "../lib/input";
import { emit } from "../lib/events";
import { prefetchVoice, speak, stopVoice, type SpeechLine } from "../lib/voice";

export function speakerLabel(g: GameState, id: keyof typeof CHARACTERS) {
  const c = CHARACTERS[id];
  return g.relationships[id].storyFlags.introduced ? c.name.slice(1) : id === "seoyeon" ? "서점 주인" : "???";
}

function currentLine(g: GameState): Line {
  const t = g.log.at(-1);
  if (!t) return { speaker: null, text: "", kind: "narration" };
  if (t.speaker === "narration") return { speaker: null, text: t.text, kind: "narration" };
  if (t.speaker === "player") return { speaker: g.player.name, text: t.text, color: "#6f80a6", kind: "player" };
  const id = t.characterId ?? "seoyeon";
  return { speaker: speakerLabel(g, id), text: t.text, color: CHARACTERS[id].palette.primary, kind: "character" };
}

// 지금 대사의 음성 요청. 인물 대사만 읽는다(내레이션과 주인공 대사는 읽지 않는다).
function speechFor(g: GameState): SpeechLine | null {
  const t = g.log.at(-1);
  if (!t || t.speaker !== "character" || !t.text.trim()) return null;
  return { characterId: t.characterId ?? "seoyeon", text: t.text, expression: t.expression ?? g.presentation.expression };
}

// 다음 대사가 무대 연출만 거쳐 곧바로 이어지는 인물 대사라면 미리 음성을 받아 둔다.
// 분기·효과·선택지를 거치면 무엇이 나올지 확정되지 않으므로 받지 않는다(불필요한 호출을 막는다).
function nextSpeech(g: GameState): SpeechLine | null {
  const sc = getScenario(g.scenarioId);
  const node = getNode(sc, g.nodeId);
  if (node.type !== "say") return null;
  let cur = node.next;
  let expression = g.presentation.expression;
  for (let i = 0; i < 6; i++) {
    const n = getNode(sc, cur);
    if (n.type === "stage") {
      if (n.set.expression) expression = n.set.expression;
      cur = n.next;
      continue;
    }
    if (n.type !== "say" || n.speaker === "narration" || n.speaker === "player") return null;
    const text = resolveText(n.text, g);
    return text.trim() ? { characterId: n.speaker, text, expression: n.expression ?? expression } : null;
  }
  return null;
}

// 현재 화면에서 고를 수 있는 선택지 (키보드 숫자 키와 게임패드가 함께 쓴다)
export function currentOptions(g: GameState) {
  const node = getNode(getScenario(g.scenarioId), g.nodeId);
  return node.type === "choice" && !g.pending ? availableOptions(g, node) : [];
}

export function GameScreen() {
  const s = useGame();
  const g = s.game!;
  const sc = getScenario(g.scenarioId);
  const node = getNode(sc, g.nodeId);
  const portrait = usePortrait();
  const [title, setTitle] = useState<string | null>(null);
  const line = currentLine(g);
  const overlay = s.stack[s.stack.length - 1] !== "game";

  // 장면 제목은 진행 중에 바뀔 때만 띄운다 (불러오기나 화면 복귀로 다시 그려질 때는 띄우지 않는다)
  const titleFlag = String(g.flags.__title ?? "");
  const shownTitle = useRef(g.log.length > 1 ? titleFlag : "");
  useEffect(() => {
    if (!titleFlag || shownTitle.current === titleFlag) return;
    shownTitle.current = titleFlag;
    setTitle(titleFlag);
    const t = setTimeout(() => setTitle(null), 3000);
    return () => clearTimeout(t);
  }, [titleFlag]);

  // 인물 목소리: 서버에 음성 기능이 있고, 암호가 필요하면 입력되어 있을 때만 부른다. 건너뛰는 중에는 읽지 않는다.
  const voiceOn = s.settings.voiceEnabled && !!s.server.tts && (!s.server.needsCode || !!s.gameCode);
  const speech = voiceOn && s.skip === "off" ? speechFor(g) : null;
  const speechKey = speech ? `${g.log.length}\u0000${speech.text}` : `${g.log.length}`;
  useEffect(() => {
    if (!speech) {
      stopVoice();
      return;
    }
    void speak(speech);
    const next = nextSpeech(g);
    if (next) prefetchVoice(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speechKey]);
  useEffect(() => () => stopVoice(), []);

  const advance = useCallback(() => useGame.getState().advance(), []);
  const isSay = node.type === "say";
  const canAdvance = (isSay || !!g.pending) && !s.busy && !s.meeting && !overlay;

  // 건너뛰기: 읽은 문장만 빠르게 넘기고, 선택지·자유 대화·처음 보는 문장에서 멈춘다 (visual-novel 스킬)
  useEffect(() => {
    if (s.skip === "off") return;
    if (s.meeting || s.busy || overlay) return;
    if (!isSay) {
      s.setSkip("off");
      return;
    }
    if (!s.settings.skipUnseen && !s.isSeen(g.nodeId)) {
      s.setSkip("off");
      s.showToast("처음 보는 문장이라 건너뛰기를 멈췄습니다");
      return;
    }
    const t = setTimeout(advance, 45);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.skip, g.nodeId, g.log.length, isSay, s.meeting, s.busy, overlay, s.settings.skipUnseen]);

  const options = node.type === "choice" && !g.pending ? availableOptions(g, node) : [];
  const freeNode = node.type === "free" && !g.pending ? node : null;
  const choiceFree = node.type === "choice" && !g.pending ? node.freeText : undefined;
  const charName = CHARACTERS[sc.character].name.slice(1);
  // 선택지나 입력창이 떠 있으면 가로 화면에서는 인물을 왼쪽으로 비켜 세우고 패널을 오른쪽에 둔다
  const hasPanel = options.length > 0 || !!freeNode || !!choiceFree || !!s.aiError || s.busy;
  const panelRef = useAutoFocus<HTMLDivElement>([g.nodeId, options.length, !!s.aiError]);

  const interactive = (
    <div className="flex w-full flex-col gap-2" ref={panelRef}>
      {s.busy && (
        <div className="flex items-center gap-1 self-start rounded-full bg-white/90 px-3 py-1 text-[14px] text-[#5e4a54]" data-testid="thinking" role="status">
          {charName}
          <span className="typing-dot">·</span>
          <span className="typing-dot">·</span>
          <span className="typing-dot">·</span>
        </div>
      )}
      {s.aiError && (
        <div className="rounded-xl bg-[#fff1ec] p-3 text-[15px] text-[#7a3d33] shadow" data-testid="ai-error" role="alert">
          <p>{s.aiError.badCode ? "AI 대화 암호가 맞지 않습니다. 암호를 입력하거나 AI 없이 이어 가세요." : `대답이 늦어지고 있어요. (${s.aiError.message})`}</p>
          {s.aiError.badCode && <CodeForm onSaved={() => void s.retryAI()} />}
          <div className="mt-2 flex flex-wrap gap-2">
            {s.aiError.retryable && (
              <button className="btn-focus rounded-full bg-[#b85f4c] px-3 py-1.5 text-white" onClick={() => void s.retryAI()} data-testid="ai-retry" data-autofocus>
                다시 시도
              </button>
            )}
            <button className="btn-focus rounded-full bg-[#5e4a54] px-3 py-1.5 text-white" onClick={() => s.useLocalFallback()} data-testid="ai-fallback">
              이야기 이어 가기 (AI 없이)
            </button>
          </div>
        </div>
      )}
      {options.length > 0 && !s.aiError && (
        <div className="flex flex-col gap-2" data-testid="choices" role="group" aria-label="선택지">
          {node.type === "choice" && node.prompt && <p className="px-1 text-[14px] text-white/90 drop-shadow">{resolveText(node.prompt, g)}</p>}
          {options.map((o, i) => (
            <button
              key={o.id}
              data-option={o.id}
              data-autofocus={i === 0 ? true : undefined}
              disabled={s.busy}
              onClick={() => s.choose(o.id)}
              onMouseEnter={() => emit({ type: "ui", sound: "tick" })}
              onFocus={() => emit({ type: "ui", sound: "tick" })}
              className="choice btn-focus flex w-full items-baseline gap-3 rounded-xl border border-white/70 bg-[#fffaf3]/95 px-4 py-3 text-left font-serif text-ink shadow-md disabled:opacity-50"
              style={{ fontSize: "calc(16px * var(--text-scale, 1))" }}
            >
              <span className="hidden shrink-0 text-[12px] text-[#a08a92] md:inline" aria-hidden>
                {i + 1}
              </span>
              <span>{resolveText(o.text, g)}</span>
            </button>
          ))}
        </div>
      )}
      {choiceFree && !s.aiError && (
        <FreeTalkPanel placeholder={choiceFree.placeholder} suggestions={[]} busy={s.busy} onSubmit={(t) => void s.submitText(t)} characterName={charName} />
      )}
      {freeNode && !s.aiError && (
        <FreeTalkPanel
          placeholder={`${charName}에게 하고 싶은 말`}
          suggestions={freeNode.suggestions(g)}
          busy={s.busy}
          onSubmit={(t) => void s.submitText(t)}
          remaining={freeNode.maxTurns - (g.freeTalk?.turns ?? 0)}
          characterName={charName}
          exit={{ label: freeNode.exitLabel, enabled: (g.freeTalk?.turns ?? 0) >= freeNode.minTurns, onExit: () => s.exitFreeTalk() }}
        />
      )}
      {g.pending?.kind === "end_free" && <p className="px-1 text-[14px] text-white/90 drop-shadow">이야기가 자연스럽게 마무리되어 간다. 대화창을 눌러 계속하세요.</p>}
    </div>
  );

  const textbox = line.text ? (
    <TextBox
      line={line}
      speed={s.skip !== "off" ? 0 : s.settings.textSpeed}
      canAdvance={canAdvance}
      onAdvance={advance}
      auto={s.auto && !overlay}
      autoDelay={s.settings.autoDelay}
      compact={portrait}
    />
  ) : null;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-[#1d1820]" data-testid="game" data-screen-root={overlay ? undefined : true}>
      <div
        className={portrait ? "relative w-full flex-[0_0_48%]" : "relative aspect-video w-full max-h-full"}
        style={portrait ? undefined : { maxWidth: "calc(100vh * 16 / 9)" }}
      >
        <FxLayer>
          <Stage p={g.presentation} dimmed={overlay} shift={!portrait && hasPanel} />
        </FxLayer>
        <div className="absolute inset-0" onClick={() => canAdvance && advance()} data-testid="stage-click" />
        {title && (
          <div className="title-card pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
            <p className="font-serif text-xl text-white drop-shadow-lg md:text-3xl">{title}</p>
          </div>
        )}
        <TopBar />
        {!portrait && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-[4%] pb-[2.5%]">
            <div className="pointer-events-auto flex w-full max-w-[min(1100px,96%)] justify-end">
              <div className="w-[min(560px,54%)]">{interactive}</div>
            </div>
            <div className="pointer-events-auto w-full max-w-[min(1100px,96%)]">{textbox}</div>
          </div>
        )}
        {s.settings.devMode && <DevOverlay g={g} />}
      </div>
      {portrait && (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto bg-gradient-to-b from-[#2a2230] to-[#1d1820] px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-5">
          <div className="mt-auto flex flex-col gap-3">
            {interactive}
            {textbox}
          </div>
        </div>
      )}
      {s.meeting && !overlay && <MeetingCard id={s.meeting} g={g} onClose={() => s.dismissMeeting()} />}
    </div>
  );
}

export function CodeForm({ onSaved }: { onSaved?: () => void }) {
  const setCode = useGame((st) => st.setCode);
  const current = useGame((st) => st.gameCode);
  const [value, setValue] = useState(current);
  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setCode(value);
        onSaved?.();
      }}
    >
      <input
        data-testid="code-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="게임 암호"
        aria-label="게임 암호"
        autoComplete="off"
        className="min-w-0 flex-1 rounded-lg border border-[#e2c4b8] bg-white px-3 py-1.5 text-[16px] text-ink outline-none focus:border-rose"
      />
      <button type="submit" className="btn-focus shrink-0 rounded-lg bg-ink px-3 text-white" data-testid="code-save">
        {onSaved ? "입력하고 다시 시도" : "저장"}
      </button>
    </form>
  );
}

function TopBar() {
  const s = useGame();
  const btn = "btn-focus rounded-full bg-black/40 px-3 py-1.5 text-[13px] text-white backdrop-blur hover:bg-black/55";
  return (
    <div className="absolute z-10 flex gap-1.5" style={{ top: "max(8px, env(safe-area-inset-top))", right: "max(8px, env(safe-area-inset-right))" }}>
      <button className={btn} onClick={() => s.push("backlog")} data-testid="btn-log" title="지난 대화 (L)">
        기록
      </button>
      <button
        className={`${btn} ${s.skip !== "off" ? "!bg-rose/85" : ""}`}
        onClick={() => s.setSkip(s.skip === "off" ? "toggle" : "off")}
        aria-pressed={s.skip !== "off"}
        data-testid="btn-skip"
        title="읽은 문장 건너뛰기 (S, Ctrl 누르고 있기)"
      >
        건너뛰기
      </button>
      <button className={`${btn} ${s.auto ? "!bg-rose/85" : ""}`} onClick={() => s.setAuto(!s.auto)} aria-pressed={s.auto} data-testid="btn-auto" title="자동 진행 (A)">
        자동
      </button>
      <button className={btn} onClick={() => s.push("menu")} data-testid="btn-menu" title="메뉴 (Esc)">
        메뉴
      </button>
    </div>
  );
}

export function MenuModal() {
  const s = useGame();
  const ref = useAutoFocus<HTMLDivElement>();
  const item = "btn-focus w-full rounded-xl bg-white/92 px-4 py-3 text-left text-[16px] text-ink hover:bg-white";
  return (
    <div className="fade-in fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4" onClick={() => s.pop()} data-modal role="dialog" aria-modal aria-label="메뉴">
      <div className="w-full max-w-xs space-y-2" onClick={(e) => e.stopPropagation()} onKeyDown={trapTab} data-testid="menu" ref={ref}>
        <button className={item} onClick={() => s.pop()} data-autofocus>
          이야기로 돌아가기
        </button>
        <button className={item} onClick={() => void s.save("quick")} data-testid="menu-quicksave">
          퀵세이브 <span className="text-[12px] text-[#8a7a80]">F5</span>
        </button>
        <button className={item} onClick={() => void s.load("quick")} data-testid="menu-quickload">
          퀵로드 <span className="text-[12px] text-[#8a7a80]">F9</span>
        </button>
        <button
          className={item}
          data-testid="menu-save"
          onClick={() => {
            useGame.setState({ slotsMode: "save" });
            s.push("slots");
          }}
        >
          저장하기
        </button>
        <button
          className={item}
          onClick={() => {
            useGame.setState({ slotsMode: "continue" });
            s.push("slots");
          }}
        >
          불러오기
        </button>
        <button className={item} onClick={() => s.push("record")} data-testid="menu-record">
          관계 기록
        </button>
        <button className={item} onClick={() => s.push("album")}>
          추억 앨범
        </button>
        <button className={item} onClick={() => s.push("settings")}>
          설정
        </button>
        <button className={item} onClick={() => s.reset("map")}>
          도시 지도
        </button>
        <button className={item} onClick={() => s.reset("title")}>
          타이틀로
        </button>
      </div>
    </div>
  );
}

export function BacklogModal() {
  const s = useGame();
  const g = s.game!;
  const ref = useAutoFocus<HTMLDivElement>();
  useEffect(() => {
    const el = ref.current?.querySelector("[data-scroll]");
    if (el) el.scrollTop = el.scrollHeight;
  }, [ref]);
  return (
    <div className="fade-in fixed inset-0 z-30 flex flex-col bg-[#1d1820]/95 p-4 text-white" data-testid="backlog" data-modal role="dialog" aria-modal aria-label="지난 대화" ref={ref} onKeyDown={trapTab}>
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between pb-3">
        <h2 className="font-serif text-lg">지난 대화 <span className="text-[13px] text-white/60">최근 {g.log.length}줄</span></h2>
        <button onClick={() => s.pop()} className="btn-focus rounded-full bg-white/15 px-4 py-1.5" data-autofocus>
          닫기
        </button>
      </div>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-3 overflow-y-auto pr-1" data-scroll tabIndex={0} aria-label="대화 기록">
        {g.log.map((t, i) => (
          <div key={i} className="leading-relaxed" style={{ fontSize: "calc(16px * var(--text-scale, 1))" }}>
            {t.speaker !== "narration" && (
              <div className="text-[12px] text-white/65">{t.speaker === "player" ? g.player.name : speakerLabel(g, t.characterId ?? "seoyeon")}</div>
            )}
            <p className={t.speaker === "narration" ? "font-serif italic text-white/75" : "font-serif"}>{t.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MeetingCard({ id, g, onClose }: { id: keyof typeof CHARACTERS; g: GameState; onClose: () => void }) {
  const c = CHARACTERS[id];
  const r = g.relationships[id];
  const ref = useAutoFocus<HTMLDivElement>();
  return (
    <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4" data-testid="meeting" data-modal role="dialog" aria-modal aria-label="새로운 만남" ref={ref} onKeyDown={trapTab}>
      <div className="meeting-card flex w-full max-w-lg overflow-hidden rounded-3xl bg-cream shadow-2xl">
        <div className="w-2/5 shrink-0 overflow-hidden" style={{ background: c.palette.accent }}>
          <img src={charUrl(id, "happy")} alt={c.name} className="h-full w-full object-cover object-top" />
        </div>
        <div className="flex flex-col gap-2 p-5">
          <p className="text-[12px] tracking-widest text-rose">새로운 만남</p>
          <h2 className="font-serif text-2xl font-bold text-ink">
            {c.name} <span className="text-base font-normal text-[#7a5a6a]">{c.age}세</span>
          </h2>
          <p className="text-[14px] text-[#5e4a54]">{c.publicProfile.occupation}</p>
          <p className="font-serif text-[15px] leading-relaxed text-ink">{c.publicProfile.oneLine}</p>
          <p className="text-[13px] text-[#7a5a6a]">
            지금은 {STAGE_LABEL[r.relationshipStage]}. {describeAttitude(r)}.
          </p>
          <button onClick={onClose} className="btn-focus mt-2 self-end rounded-full bg-ink px-5 py-2 text-white" data-testid="meeting-close" data-autofocus>
            이야기 계속하기
          </button>
        </div>
      </div>
    </div>
  );
}

function DevOverlay({ g }: { g: GameState }) {
  const r = g.relationships.seoyeon;
  const rows = useMemo(() => Object.entries(r.stats), [r.stats]);
  return (
    <div className="pointer-events-none absolute left-2 top-2 z-20 w-56 rounded-lg bg-black/65 p-2 text-[11px] text-white" data-testid="dev-overlay">
      <div className="mb-1 font-bold">
        DEV · {g.nodeId} · {r.relationshipStage}
      </div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center gap-1">
          <span className="w-16">{k}</span>
          <div className="h-1.5 flex-1 rounded bg-white/20">
            <div className="h-full rounded" style={{ width: `${v}%`, background: k === "conflict" ? "#e57373" : "#f3c8b8" }} />
          </div>
          <span className="w-6 text-right">{v}</span>
        </div>
      ))}
      <div className="mt-1 max-h-24 overflow-hidden text-white/75">{g.debug.slice(-3).map((d, i) => <div key={i}>{d}</div>)}</div>
    </div>
  );
}
