import { useState } from "react";
import { CHARACTER_IDS, type CharacterId } from "../../shared/schema";
import { CHARACTERS } from "../../data/characters";
import { DAILY_MOMENTS, type DailyMoment } from "../../data/daily";
import { bgUrl, illustrationUrl } from "../lib/assets";
import { useGame } from "../store/game";
import { Header, Shell } from "./MenuScreens";
import { Foreground, useSceneDepth } from "../components/SceneDepth";

export function DailyScreen() {
  const pop = useGame((s) => s.pop);
  const depth = useSceneDepth();
  const startId = useGame((s) => s.dailyMomentId);
  const start = DAILY_MOMENTS.find((m) => m.id === startId) ?? DAILY_MOMENTS[0];
  const [character, setCharacter] = useState<CharacterId>(start.character);
  const [index, setIndex] = useState(() => DAILY_MOMENTS.filter((m) => m.character === start.character).indexOf(start));
  const moments = DAILY_MOMENTS.filter((m) => m.character === character);
  const moment = moments[index];
  return (
    <Shell bg={moment.background} dim={0.72}>
      <Header title="윤서의 하루" onBack={pop} />
      <main className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 text-ink" data-testid="daily">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-[11px] tracking-[0.28em] text-[#dabfae]">SMALL DAYS IN YUNSEO</p>
            <h2 className="font-serif text-2xl text-cream md:text-3xl">오늘은, 어떤 모습일까요.</h2>
            <p className="mt-2 text-[13px] text-white/65">일하는 날도, 쉬어 가는 날도. 작은 대화를 나눠 보세요.</p>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="만날 인물">
            {CHARACTER_IDS.map((id) => (
              <button key={id} onClick={() => { setCharacter(id); setIndex(0); }} aria-pressed={id === character} data-testid={`daily-person-${id}`} className={`btn-focus rounded-full border px-4 py-2 text-sm transition ${id === character ? "border-[#e6cbb5] bg-[#e6cbb5] text-ink" : "border-white/20 bg-white/5 text-white/80 hover:bg-white/15"}`}>
                {CHARACTERS[id].name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <section className="overflow-hidden rounded-3xl border border-white/15 bg-paper shadow-2xl">
            <div {...depth} className="relative aspect-[16/10] overflow-hidden bg-[#393138]" data-testid="daily-stage" data-art={moment.art}>
              {moment.kind === "scene" ? (
                <div className="depth-back"><img key={moment.art} src={illustrationUrl(moment.art)} alt={`${CHARACTERS[character].name}, ${moment.title}`} className="fade-in h-full w-full object-cover" /></div>
              ) : (
                <>
                  <div className="depth-back"><img src={bgUrl(moment.background)} alt="" className="absolute inset-0 h-full w-full object-cover" /></div>
                  <div className="absolute inset-0 bg-[#33222b]/10" />
                  <div className="depth-actor"><img key={moment.art} src={illustrationUrl(moment.art)} alt={`${CHARACTERS[character].name}, ${moment.outfit}`} className="sprite-enter absolute -bottom-[14%] left-1/2 h-[112%] max-w-none -translate-x-1/2" /></div>
                </>
              )}
              <Foreground background={moment.background} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#211c22]/65 to-transparent" />
              <p className="absolute bottom-4 left-5 text-[12px] tracking-wide text-white/90">{moment.place} <span className="mx-2 text-white/40">/</span>{moment.time}</p>
            </div>
            <DailyConversation key={moment.id} moment={moment} />
          </section>
          <aside className="grid grid-cols-2 gap-2 lg:grid-cols-1" aria-label="다른 하루 고르기">
            {moments.map((m, i) => (
              <button key={m.id} onClick={() => setIndex(i)} aria-pressed={index === i} data-testid={`daily-moment-${m.id}`} className={`btn-focus flex overflow-hidden rounded-2xl border text-left transition ${index === i ? "border-[#e6cbb5] bg-cream text-ink" : "border-white/15 bg-white/8 text-white hover:bg-white/15"}`}>
                <div className="relative h-24 w-12 shrink-0 overflow-hidden bg-[#a28b80]/30 lg:w-16">
                  <img src={illustrationUrl(m.art)} alt="" loading="lazy" className={`h-full w-full ${m.kind === "scene" ? "object-cover" : "object-cover object-top"}`} />
                </div>
                <div className="flex min-w-0 flex-col justify-center gap-1 px-2 py-2 lg:px-3">
                  <span className={`text-[10px] ${index === i ? "text-[#96745e]" : "text-[#d8bda8]"}`}>{m.kind === "scene" ? "조금 더 머무르는 장면" : "다른 날의 모습"}</span>
                  <span className="break-keep font-serif text-[13px] font-bold lg:text-[14px]">{m.title}</span>
                  <span className="break-keep text-[11px] opacity-65">{m.outfit}</span>
                </div>
              </button>
            ))}
          </aside>
        </div>
      </main>
    </Shell>
  );
}

function DailyConversation({ moment }: { moment: DailyMoment }) {
  const [line, setLine] = useState(0);
  const [reply, setReply] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const choices = line === moment.lines.length - 1;
  return (
    <div className="min-h-52 px-5 py-5 md:px-7">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-serif text-base font-bold">{reply || line > 0 ? CHARACTERS[moment.character].name : moment.title}</h3>
        <span className="text-[11px] text-[#9a8380]">{reply ? "잠깐의 대화" : `${line + 1} / ${moment.lines.length}`}</span>
      </div>
      <p className="min-h-14 font-serif text-[16px] leading-[1.95] text-[#57464b]" aria-live="polite" data-testid="daily-line">{reply ?? moment.lines[line]}</p>
      {picked && <p className="mt-3 text-[12px] text-[#9a7670]">나: {picked}</p>}
      <div className="mt-4">
        {!choices ? <button onClick={() => setLine((n) => n + 1)} className="btn-focus rounded-full bg-ink px-5 py-2 text-sm text-white" data-testid="daily-next">말 걸기 →</button>
          : reply ? <button onClick={() => { setLine(0); setReply(null); setPicked(null); }} className="btn-focus rounded-full border border-[#cdb8a6] px-4 py-2 text-[13px] text-[#795c54]" data-testid="daily-replay">다시 머물기</button>
          : <div className="flex flex-col gap-2 sm:flex-row">{moment.choices.map((choice, i) => <button key={choice.text} onClick={() => { setReply(choice.reply); setPicked(choice.text); }} className="btn-focus flex-1 rounded-xl border border-[#d5c2b0] bg-white/65 px-4 py-3 text-left font-serif text-[14px] transition hover:bg-white" data-testid={`daily-choice-${i}`}>{choice.text}</button>)}</div>}
      </div>
    </div>
  );
}
