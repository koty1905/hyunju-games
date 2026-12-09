// 시작 화면, 새 게임·이어하기(저장 칸), 플레이어 설정, 설정 화면
import { useEffect, useState } from "react";
import { useGame } from "../store/game";
import { deleteSave, listSaves, MANUAL_SLOTS, SLOT_LABEL, wipeAll, type SaveMeta, type SlotId, type Volumes } from "../lib/storage";
import { bgUrl, charUrl, portraitUrl } from "../lib/assets";
import { useAutoFocus } from "../lib/input";
import { emit } from "../lib/events";
import { CodeForm } from "./GameScreen";

// 모든 메뉴 화면의 틀. 화면이 열리면 컨트롤 하나에 포커스를 준다.
export function Shell({ children, bg = "bookstore_evening", dim = 0.55, focusKey }: { children: React.ReactNode; bg?: string; dim?: number; focusKey?: unknown }) {
  const ref = useAutoFocus<HTMLDivElement>([focusKey]);
  return (
    <div className="relative h-full w-full overflow-hidden" data-screen-root ref={ref}>
      <img src={bgUrl(bg)} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover blur-[2px]" />
      <div className="absolute inset-0" style={{ background: `rgb(29 24 32 / ${dim})` }} />
      <div className="relative flex h-full w-full flex-col overflow-y-auto" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {children}
      </div>
    </div>
  );
}

export function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-3 bg-[#1d1820]/75 px-4 py-3 backdrop-blur">
      <button
        onClick={() => {
          emit({ type: "ui", sound: "back" });
          onBack();
        }}
        className="btn-focus rounded-full bg-white/15 px-3 py-1.5 text-white"
        data-testid="back"
        title="뒤로 (Esc)"
      >
        ← 돌아가기
      </button>
      <h1 className="font-serif text-lg text-white">{title}</h1>
    </div>
  );
}

export function TitleScreen() {
  const s = useGame();
  const [hasSave, setHasSave] = useState(false);
  useEffect(() => {
    listSaves().then((m) => setHasSave(Object.keys(m).length > 0)).catch(() => undefined);
  }, []);
  const btn = "btn-focus w-64 rounded-full border border-white/40 bg-white/10 px-6 py-3 font-serif text-lg text-white backdrop-blur transition hover:bg-white/25";
  return (
    <Shell bg="street_rain" dim={0.35} focusKey={hasSave}>
      <div className="flex flex-1 flex-col items-center justify-center gap-10 px-4 py-10">
        <div className="text-center">
          <p className="mb-3 text-sm tracking-[0.4em] text-blush">YUNSEO · SPRING</p>
          <h1 className="title-logo font-serif text-4xl font-bold tracking-wider text-white drop-shadow-xl md:text-6xl" data-testid="title">
            너에게 닿는 계절
          </h1>
          <p className="mt-4 font-serif text-white/85">비 오는 저녁, 골목 끝 작은 서점에서</p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <button className={btn} onClick={() => s.push("setup")} data-testid="new-game" data-autofocus={!hasSave || undefined}>
            새 게임
          </button>
          <button
            className={`${btn} disabled:opacity-40`}
            disabled={!hasSave}
            onClick={() => {
              useGame.setState({ slotsMode: "continue" });
              s.push("slots");
            }}
            data-testid="continue"
            data-autofocus={hasSave || undefined}
          >
            이어하기
          </button>
          <div className="flex gap-3">
            <button className="btn-focus rounded-full bg-white/10 px-4 py-2 text-white/90" onClick={() => s.push("daily")} data-testid="open-daily">
              윤서의 하루
            </button>
            <button className="btn-focus rounded-full bg-white/10 px-4 py-2 text-white/90" onClick={() => s.push("album")}>
              추억 앨범
            </button>
            <button className="btn-focus rounded-full bg-white/10 px-4 py-2 text-white/90" onClick={() => s.push("settings")}>
              설정
            </button>
          </div>
        </div>
        <p className="max-w-md text-center text-[13px] text-white/70">
          {!s.server.ok
            ? "서버 연결 없음 · 오프라인 응답기로 플레이합니다"
            : s.server.provider !== "anthropic"
              ? "대화 엔진: 오프라인 응답기"
              : s.server.needsCode && !s.gameCode
                ? "AI 대화를 쓰려면 설정에서 암호를 입력하세요 · 지금은 오프라인 응답기로 대화합니다"
                : `대화 엔진: AI (${s.server.model})`}
          <br />
          <span className="text-white/55">Space·Enter 진행 · S 건너뛰기 · A 자동 · L 기록 · Esc 메뉴 · F5/F9 퀵세이브/퀵로드 · 게임패드 지원</span>
        </p>
      </div>
    </Shell>
  );
}

// 저장 칸 썸네일: 저장 당시의 배경·인물·표정으로 장면을 다시 그린다
function Thumb({ meta }: { meta?: SaveMeta }) {
  if (!meta) return <div className="flex h-full w-full items-center justify-center bg-[#3b2f38] text-white/40">빈 칸</div>;
  const night = meta.thumb.timeOfDay === "night";
  return (
    <div className="relative h-full w-full overflow-hidden">
      <img src={bgUrl(meta.thumb.background)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      {meta.thumb.character && <img src={portraitUrl(meta.thumb.character, meta.thumb.expression, meta.thumb.background)} alt="" className="absolute bottom-0 left-1/2 h-[135%] max-w-none -translate-x-1/2 translate-y-[22%]" />}
      {night && <div className="absolute inset-0 bg-[#141a38]/30" />}
    </div>
  );
}

export function SlotsScreen() {
  const s = useGame();
  const [metas, setMetas] = useState<Partial<Record<SlotId, SaveMeta>>>({});
  const [confirm, setConfirm] = useState<SlotId | null>(null);
  const refresh = () => listSaves().then(setMetas).catch(() => undefined);
  useEffect(() => {
    void refresh();
  }, []);
  const saving = s.slotsMode === "save";
  const slots: SlotId[] = saving ? MANUAL_SLOTS : ["auto", "quick", ...MANUAL_SLOTS];
  const act = async (slot: SlotId) => {
    if (saving) {
      if (metas[slot] && confirm !== slot) return setConfirm(slot);
      setConfirm(null);
      await s.save(slot);
      await refresh();
    } else await s.load(slot);
  };
  return (
    <Shell focusKey={Object.keys(metas).length}>
      <Header title={saving ? "저장하기" : "불러오기"} onBack={() => s.pop()} />
      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-3 p-4 sm:grid-cols-2" data-testid="slots">
        {slots.map((slot) => {
          const m = metas[slot];
          const disabled = !saving && !m;
          return (
            <div key={slot} className="flex overflow-hidden rounded-2xl bg-cream/95 shadow">
              <button
                disabled={disabled}
                data-testid={`slot-${slot}`}
                data-autofocus={(!saving && slot === "auto" && m) || (saving && slot === "1") || undefined}
                onClick={() => void act(slot)}
                className="btn-focus flex min-w-0 flex-1 items-stretch gap-3 text-left disabled:opacity-50"
                aria-label={`${SLOT_LABEL[slot]} 칸 ${saving ? "에 저장" : "불러오기"}${m ? `, ${m.title}, ${new Date(m.savedAt).toLocaleString("ko-KR")}` : ", 비어 있음"}`}
              >
                <div className="aspect-video w-32 shrink-0 sm:w-36">
                  <Thumb meta={m} />
                </div>
                <div className="min-w-0 flex-1 py-2 pr-2">
                  <p className="text-[13px] font-bold text-[#7a5a6a]">{slot === "auto" ? "자동 저장" : slot === "quick" ? "퀵세이브" : `${SLOT_LABEL[slot]}번`}</p>
                  {m ? (
                    <>
                      <p className="truncate text-[14px] font-bold text-ink">
                        {m.playerName} · {m.title}
                      </p>
                      <p className="line-clamp-2 font-serif text-[13px] text-[#5e4a54]">{m.snippet}</p>
                      <p className="text-[11px] text-[#8a7a80]">{new Date(m.savedAt).toLocaleString("ko-KR")}</p>
                    </>
                  ) : (
                    <p className="text-[14px] text-[#8a7a80]">비어 있음</p>
                  )}
                  {confirm === slot && <p className="text-[12px] font-bold text-[#b85f4c]">한 번 더 누르면 덮어씁니다</p>}
                </div>
              </button>
              {m && MANUAL_SLOTS.includes(slot) && (
                <button
                  onClick={async () => {
                    if (window.confirm(`${SLOT_LABEL[slot]}번 칸을 지울까요?`)) {
                      await deleteSave(slot);
                      await refresh();
                    }
                  }}
                  className="btn-focus shrink-0 px-3 text-[13px] text-[#9a5a60]"
                  aria-label={`${SLOT_LABEL[slot]}번 칸 지우기`}
                >
                  삭제
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!saving && <p className="pb-6 text-center text-[13px] text-white/75">자동 저장은 장면이 바뀔 때와 선택지 직전에 갱신됩니다. 저장이 손상되면 직전 백업에서 불러옵니다.</p>}
    </Shell>
  );
}

export function SetupScreen() {
  const s = useGame();
  const [name, setName] = useState("");
  const [job, setJob] = useState("회사원");
  const valid = name.trim().length >= 1 && name.trim().length <= 8 && /^[가-힣a-zA-Z0-9 ]+$/.test(name.trim());
  return (
    <Shell bg="home_evening">
      <Header title="플레이어 설정" onBack={() => s.pop()} />
      <form
        className="mx-auto mt-6 flex w-full max-w-md flex-col gap-5 rounded-3xl bg-cream/95 p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            emit({ type: "ui", sound: "confirm" });
            s.newGame(name.trim(), job.trim());
          }
        }}
        data-testid="setup"
      >
        <p className="font-serif leading-relaxed text-ink">윤서시에 산 지 반년. 매일 같은 길로 출퇴근하던 당신은, 아직 이 도시의 골목을 다 알지 못한다.</p>
        <label className="flex flex-col gap-1">
          <span className="text-[14px] text-[#5e4a54]">이름 (인물들이 당신을 부를 이름)</span>
          <input
            data-testid="name"
            data-autofocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={8}
            placeholder="예: 민준, 지원"
            className="rounded-xl border border-[#e2d4c4] bg-white px-3 py-2.5 text-[16px] outline-none focus:border-rose"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[14px] text-[#5e4a54]">하는 일 (자유 대화의 추천 문장에 쓰입니다)</span>
          <input
            data-testid="job"
            value={job}
            onChange={(e) => setJob(e.target.value)}
            maxLength={12}
            className="rounded-xl border border-[#e2d4c4] bg-white px-3 py-2.5 text-[16px] outline-none focus:border-rose"
          />
        </label>
        <p className="text-[13px] leading-relaxed text-[#6e5e66]">
          대화 기록과 저장 데이터는 이 기기에만 저장됩니다. AI 자유 대화를 켜면 현재 장면과 최근 대화 몇 줄만 서버를 거쳐 AI에 전달됩니다.
        </p>
        <button type="submit" disabled={!valid} className="btn-focus rounded-full bg-ink py-3 font-serif text-lg text-white disabled:opacity-30" data-testid="setup-start">
          시작하기
        </button>
      </form>
    </Shell>
  );
}

const VOLUME_LABEL: Record<keyof Volumes, string> = { master: "전체", music: "음악", ambience: "환경음", sfx: "효과음", ui: "버튼 소리", voice: "타자 소리", speech: "목소리" };

export function SettingsScreen() {
  const s = useGame();
  const st = s.settings;
  const section = "flex flex-col gap-4 rounded-3xl bg-cream/95 p-6 shadow-xl";
  return (
    <Shell>
      <Header title="설정" onBack={() => s.pop()} />
      <div className="mx-auto grid w-full max-w-4xl gap-4 p-4 md:grid-cols-2" data-testid="settings">
        <section className={section} aria-labelledby="set-text">
          <h2 id="set-text" className="font-serif text-lg font-bold text-ink">글과 진행</h2>
          <Range label={`글자 속도: ${st.textSpeed === 0 ? "즉시" : `초당 ${st.textSpeed}자`}`} min={0} max={120} step={5} value={st.textSpeed} onChange={(v) => s.updateSettings({ textSpeed: v })} autofocus />
          <Range label={`글자 크기: ${Math.round(st.textScale * 100)}%`} min={1} max={2} step={0.1} value={st.textScale} onChange={(v) => s.updateSettings({ textScale: v })} testId="range-text-scale" />
          <Range label={`자동 진행 대기: ${(st.autoDelay / 1000).toFixed(1)}초`} min={600} max={4000} step={200} value={st.autoDelay} onChange={(v) => s.updateSettings({ autoDelay: v })} />
          <Toggle label="처음 보는 문장도 건너뛰기" hint="끄면 읽은 문장만 건너뛰고 처음 보는 문장에서 멈춥니다" value={st.skipUnseen} onChange={(v) => s.updateSettings({ skipUnseen: v })} testId="toggle-skip-unseen" />
        </section>
        <section className={section} aria-labelledby="set-sound">
          <h2 id="set-sound" className="font-serif text-lg font-bold text-ink">소리</h2>
          {(Object.keys(VOLUME_LABEL) as (keyof Volumes)[]).map((k) => (
            <Range
              key={k}
              label={`${VOLUME_LABEL[k]}: ${Math.round(st.volumes[k] * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              value={st.volumes[k]}
              onChange={(v) => s.updateSettings({ volumes: { ...st.volumes, [k]: v } })}
              testId={`vol-${k}`}
            />
          ))}
        </section>
        <section className={section} aria-labelledby="set-motion">
          <h2 id="set-motion" className="font-serif text-lg font-bold text-ink">화면 효과</h2>
          <Range label={`화면 흔들림: ${Math.round(st.shake * 100)}%`} min={0} max={1} step={0.1} value={st.shake} onChange={(v) => s.updateSettings({ shake: v })} />
          <Toggle label="깜빡임 줄이기" hint="밝은 플래시 대신 은은한 색조를 씁니다" value={st.reduceFlash} onChange={(v) => s.updateSettings({ reduceFlash: v })} testId="toggle-flash" />
          <Toggle label="움직임 줄이기" hint="흔들림, 하트, 인물 동작 연출을 끕니다" value={st.reduceMotion} onChange={(v) => s.updateSettings({ reduceMotion: v })} testId="toggle-motion" />
        </section>
        <section className={section} aria-labelledby="set-ai">
          <h2 id="set-ai" className="font-serif text-lg font-bold text-ink">대화와 데이터</h2>
          <Toggle
            label="AI 자유 대화 사용"
            hint={s.server.ok ? `서버 공급자: ${s.server.provider}` : "서버에 연결되지 않아 오프라인 응답기를 씁니다"}
            value={st.aiEnabled}
            onChange={(v) => s.updateSettings({ aiEnabled: v })}
            testId="toggle-ai"
          />
          <Toggle
            label="인물 목소리 (Gemini TTS)"
            hint={
              !s.server.tts
                ? "서버에 음성 기능이 설정되지 않아 목소리 없이 진행합니다"
                : s.server.needsCode && !s.gameCode
                  ? "아래에 암호를 입력하면 인물 대사를 목소리로 들을 수 있습니다"
                  : "인물 대사를 Gemini 음성으로 읽어 줍니다. 문장마다 서버를 호출합니다"
            }
            value={st.voiceEnabled}
            onChange={(v) => s.updateSettings({ voiceEnabled: v })}
            testId="toggle-voice"
          />
          {s.server.needsCode && (
            <div className="flex flex-col gap-1" data-testid="code-settings">
              <span className="text-[14px] text-ink">AI 대화 암호 {s.gameCode ? "(입력됨)" : "(미입력: 오프라인 응답기로 대화합니다)"}</span>
              <CodeForm />
            </div>
          )}
          <Toggle label="개발자 모드" hint="관계 수치와 판정 기록을 화면에 표시합니다" value={st.devMode} onChange={(v) => s.updateSettings({ devMode: v })} testId="toggle-dev" />
          <button
            className="btn-focus rounded-full border border-[#c98a8a] py-2 text-[14px] text-[#9a4a4a]"
            onClick={async () => {
              if (confirm("모든 저장 데이터, 읽은 문장 기록, 앨범을 지울까요?")) {
                await wipeAll();
                location.reload();
              }
            }}
          >
            저장 데이터 모두 지우기
          </button>
        </section>
      </div>
    </Shell>
  );
}

function Range({ label, min, max, step, value, onChange, testId, autofocus }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; testId?: string; autofocus?: boolean }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[15px] text-ink">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} data-testid={testId} data-autofocus={autofocus || undefined} className="accent-rose" />
    </label>
  );
}

function Toggle({ label, hint, value, onChange, testId }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void; testId: string }) {
  return (
    <button className="btn-focus flex items-center justify-between gap-3 rounded-lg text-left" onClick={() => onChange(!value)} data-testid={testId} role="switch" aria-checked={value}>
      <span>
        <span className="block text-[15px] text-ink">{label}</span>
        <span className="block text-[13px] text-[#6e5e66]">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${value ? "bg-rose" : "bg-[#cfc4ba]"}`} aria-hidden>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

export function CharacterThumb({ id, expr = "neutral", className = "" }: { id: string; expr?: "neutral" | "happy"; className?: string }) {
  return <img src={charUrl(id, expr)} alt="" className={className} />;
}
