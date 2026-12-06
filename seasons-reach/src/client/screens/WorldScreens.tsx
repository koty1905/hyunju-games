// 도시 지도, 관계 기록, 추억 앨범, 엔딩 화면
import { useState } from "react";
import { CHARACTER_IDS, type CharacterId } from "../../shared/schema";
import { CHARACTERS } from "../../data/characters";
import { EPISODES, SEASON_LABEL, WEEKDAY_LABEL, getLocation } from "../../data/world";
import { getScenario } from "../../data/scenario";
import { describeAttitude, STAGE_LABEL } from "../../engine/relationship";
import { whereIs } from "../../engine/schedule";
import { factToText } from "../../engine/turn";
import { useGame } from "../store/game";
import { bgUrl, CG, charUrl } from "../lib/assets";
import { Header, Shell } from "./MenuScreens";
import { useAutoFocus } from "../lib/input";

import { CityWalk } from "../components/CityWalk";

const DAILY_VISIT: Record<string, string> = { bookstore: "seoyeon-recommend", cafe: "jiwoo-roasting", riverside: "doyoon-sketch", alley: "harin-fieldwork", cinema: "harin-credits" };

const WEATHER_LABEL = { clear: "맑음", rain: "비", cloudy: "흐림", snow: "눈" } as const;

export function CityMapScreen({ active }: { active: boolean }) {
  const s = useGame();
  const g = s.game!;
  const [sel, setSel] = useState<string>("bookstore");
  const loc = getLocation(sel);
  const here = CHARACTER_IDS.map((id) => ({ id, w: whereIs(CHARACTERS[id], g.clock) }));
  const started = g.log.length > 0;
  const episode = EPISODES[0];
  const rootRef = useAutoFocus<HTMLDivElement>();
  return (
    <div className="city-screen" data-testid="map" data-screen-root={active || undefined} ref={rootRef}>
      <div className="city-left">
        <header className="city-heading">
          <div><h1>윤서시 산책 지도</h1>
            <p data-testid="clock">{SEASON_LABEL[g.clock.season]} · {g.clock.day + 1}일째 ({WEEKDAY_LABEL[g.clock.weekday]}) {g.clock.hour}시 · {WEATHER_LABEL[g.clock.weather]}</p>
          </div>
          <button onClick={() => s.reset("title")}>타이틀</button>
        </header>
        <CityWalk selected={sel} onSelect={setSel} />
      </div>
      <aside className="city-place flex w-full flex-col gap-3 bg-paper p-5">
        <h2 className="font-serif text-xl font-bold text-ink">{loc.name}</h2>
        <p className="font-serif text-[14px] leading-relaxed text-[#6a5560]">{loc.description}</p>
        <div className="rounded-xl bg-white/70 p-3">
          <p className="mb-1 text-[12px] text-[#816e76]">이 시간의 본편 일정</p>
          {here.filter((h) => h.w.locationId === sel).length === 0 && <p className="text-[13px] text-[#816e76]">예정된 만남이 없다</p>}
          {here
            .filter((h) => h.w.locationId === sel)
            .map((h) => (
              <p key={h.id} className="text-[14px] text-ink">
                {g.relationships[h.id].storyFlags.introduced ? CHARACTERS[h.id].name : "낯선 사람"} — {h.w.activity}
              </p>
            ))}
        </div>
        {sel === "bookstore" ? (
          <button className="btn-focus rounded-2xl bg-ink px-4 py-3 text-left text-white shadow-lg" onClick={() => s.startEpisode()} data-testid="start-episode" data-autofocus>
            <span className="block text-[12px] text-blush">봄 · {episode.number}화</span>
            <span className="block font-serif text-lg">{episode.title}</span>
            <span className="block text-[13px] text-white/75">{g.ending ? "이번 화의 이야기는 끝났습니다 · 결말 다시 보기" : started ? "이야기 이어 가기" : episode.summary}</span>
          </button>
        ) : (
          <p className="rounded-xl bg-white/60 p-3 text-[13px] text-[#8a7a80]">이 장소의 본편 에피소드는 준비 중입니다.</p>
        )}
        {DAILY_VISIT[sel] && <button className="btn-focus rounded-xl border border-[#cdb9a6] bg-white/70 px-4 py-3 text-left text-sm text-ink" onClick={() => s.push("daily", DAILY_VISIT[sel])} data-testid="visit-daily">이곳의 하루 만나기 →</button>}
        <details className="rounded-xl bg-white/60 p-3 text-[13px] text-ink">
          <summary className="cursor-pointer">계절별 에피소드</summary>
          {(["spring", "summer", "autumn", "winter"] as const).map((season) => (
            <div key={season} className="mt-2">
              <p className="font-bold">{SEASON_LABEL[season]}</p>
              {EPISODES.filter((e) => e.season === season).map((e) => (
                <p key={e.id} className={e.playable ? "text-ink" : "text-[#a99aa0]"}>
                  {e.number}화 {e.title} {e.playable ? "" : "· 준비 중"}
                </p>
              ))}
            </div>
          ))}
        </details>
        <div className="mt-auto flex gap-2">
          <button className="flex-1 rounded-full bg-white px-3 py-2 text-[13px] text-ink shadow" onClick={() => s.push("daily")}>윤서의 하루</button>
          <button className="flex-1 rounded-full bg-white px-3 py-2 text-[13px] text-ink shadow" onClick={() => s.push("record")}>
            관계 기록
          </button>
          <button className="flex-1 rounded-full bg-white px-3 py-2 text-[13px] text-ink shadow" onClick={() => s.push("album")}>
            추억 앨범
          </button>
        </div>
      </aside>
    </div>
  );
}

const PROMISE_LABEL = { pending: "약속함", kept: "지킴", broken: "어김", cancelled_with_notice: "미리 알리고 미룸" } as const;

export function RecordScreen() {
  const s = useGame();
  const g = s.game;
  const [sel, setSel] = useState<CharacterId>("seoyeon");
  if (!g)
    return (
      <Shell>
        <Header title="관계 기록" onBack={() => s.pop()} />
        <p className="p-6 text-center text-white">진행 중인 이야기가 없습니다.</p>
      </Shell>
    );
  const r = g.relationships[sel];
  const c = CHARACTERS[sel];
  const met = r.storyFlags.introduced === true;
  const longM = r.sharedMemories.filter((m) => m.tier === "long");
  const midM = r.sharedMemories.filter((m) => m.tier === "mid");
  return (
    <Shell>
      <Header title="관계 기록" onBack={() => s.pop()} />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4" data-testid="record">
        <div className="flex gap-2 overflow-x-auto">
          {CHARACTER_IDS.map((id) => (
            <button
              key={id}
              onClick={() => setSel(id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-[14px] ${sel === id ? "bg-rose text-white" : "bg-white/85 text-ink"}`}
            >
              {g.relationships[id].storyFlags.introduced ? CHARACTERS[id].name : "???"}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-4 rounded-3xl bg-cream/95 p-5 shadow-xl md:flex-row">
          <div className="mx-auto h-56 w-40 shrink-0 overflow-hidden rounded-2xl" style={{ background: c.palette.accent }}>
            {met ? <img src={charUrl(sel, "neutral")} alt={c.name} className="h-full w-full object-cover object-top" /> : <div className="flex h-full items-center justify-center text-4xl text-white">?</div>}
          </div>
          <div className="flex-1 space-y-2">
            {met ? (
              <>
                <h2 className="font-serif text-2xl font-bold text-ink">
                  {c.name} <span className="text-base font-normal text-[#8a6a7a]">{c.age}세 · {c.publicProfile.occupation}</span>
                </h2>
                <p className="font-serif text-ink">
                  <span className="mr-2 rounded-full bg-blush px-2 py-0.5 text-[13px]">{STAGE_LABEL[r.relationshipStage]}</span>
                  {describeAttitude(r)}.
                </p>
                <p className="text-[13px] text-[#6a5560]">{c.attitudeByStage[r.relationshipStage]}</p>
              </>
            ) : (
              <p className="font-serif text-[#6a5560]">아직 만나지 않았다. {c.publicProfile.oneLine}</p>
            )}
            {s.settings.devMode && (
              <div className="rounded-xl bg-black/80 p-3 font-mono text-[12px] text-white" data-testid="dev-stats">
                {Object.entries(r.stats).map(([k, v]) => (
                  <div key={k}>
                    {k}: {v}
                  </div>
                ))}
                <div>stage: {r.relationshipStage}</div>
                <div>flags: {JSON.stringify(r.storyFlags)}</div>
                <div className="mt-2 text-white/70">{g.debug.slice(-8).map((d, i) => <div key={i}>{d}</div>)}</div>
              </div>
            )}
          </div>
        </div>
        {met && (
          <div className="grid gap-4 md:grid-cols-2">
            <Section title="마음의 변화">
              {r.journal.length === 0 && <Empty />}
              {r.journal.slice().reverse().map((j, i) => (
                <li key={i}>{j.text}</li>
              ))}
            </Section>
            <Section title="오래 남을 기억">
              {longM.length === 0 && <Empty />}
              {longM.map((m) => (
                <li key={m.id}>{m.content}</li>
              ))}
            </Section>
            <Section title="최근의 기억">
              {midM.length === 0 && <Empty />}
              {midM.map((m) => (
                <li key={m.id}>{m.content}</li>
              ))}
            </Section>
            <Section title="약속">
              {r.promises.length === 0 && <Empty />}
              {r.promises.map((p) => (
                <li key={p.id}>
                  {p.content} <span className="text-[12px] text-rose">({PROMISE_LABEL[p.status]})</span>
                </li>
              ))}
            </Section>
            <Section title="풀리지 않은 일">
              {r.unresolvedConflicts.filter((x) => !x.resolved).length === 0 && <Empty />}
              {r.unresolvedConflicts
                .filter((x) => !x.resolved)
                .map((x) => (
                  <li key={x.id}>{x.description}</li>
                ))}
            </Section>
            <Section title={`${c.name.slice(1)}이(가) 아는 나`.replace("이(가)", "이")}>
              {r.knownFacts.length === 0 && <Empty />}
              {r.knownFacts.map((f, i) => (
                <li key={i}>{factToText(f.key, f.value)}</li>
              ))}
            </Section>
            {r.boundaries.length > 0 && (
              <Section title="그은 선">
                {r.boundaries.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </Section>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-cream/95 p-4 shadow">
      <h3 className="mb-2 font-serif font-bold text-ink">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 font-serif text-[14px] leading-relaxed text-[#4a3a40]">{children}</ul>
    </div>
  );
}

const Empty = () => <li className="list-none text-[#a99aa0]">아직 없음</li>;

export function AlbumScreen() {
  const s = useGame();
  const sc = getScenario("seoyeon-spring-1");
  const unlocked = new Set([...s.global.album, ...(s.game?.album ?? [])]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Shell>
      <Header title="추억 앨범" onBack={() => s.pop()} />
      <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-3 p-4 md:grid-cols-4" data-testid="album">
        {Object.entries(sc.albumEntries).map(([id, e]) => {
          const on = unlocked.has(id);
          return (
            <button key={id} disabled={!on} onClick={() => setOpen(id)} className="overflow-hidden rounded-2xl bg-cream/95 text-left shadow disabled:opacity-60" data-testid={`cg-${id}`} data-unlocked={on}>
              <div className="aspect-video">{on ? <CgView id={id} /> : <div className="flex h-full items-center justify-center bg-[#3b2f38] text-2xl text-white/40">?</div>}</div>
              <p className="p-2 font-serif text-[13px] text-ink">{on ? e.title : "아직 열리지 않은 추억"}</p>
            </button>
          );
        })}
      </div>
      <div className="mx-auto w-full max-w-4xl px-4 pb-6">
        <h3 className="mb-2 font-serif text-white">다른 날, 다른 모습</h3>
        <button onClick={() => s.push("daily")} className="btn-focus rounded-xl bg-white/90 px-5 py-3 text-[14px] text-ink">윤서의 하루 만나기 →</button>
      </div>
      {open && (
        <div className="fade-in fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/85 p-4" onClick={() => setOpen(null)}>
          <div className="aspect-video w-full max-w-4xl overflow-hidden rounded-xl">
            <CgView id={open} />
          </div>
          <p className="font-serif text-white">{sc.albumEntries[open].caption}</p>
        </div>
      )}
    </Shell>
  );
}

export function CgView({ id }: { id: string }) {
  const cg = CG[id];
  if (!cg) return null;
  if (cg.image) return <img src={cg.image} alt="" className="h-full w-full object-cover" />;
  return (
    <div className="relative h-full w-full overflow-hidden">
      <img src={bgUrl(cg.background)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      {cg.character && cg.expression && <img src={charUrl(cg.character, cg.expression)} alt="" className="absolute bottom-0 left-1/2 h-[120%] max-w-none -translate-x-1/2 translate-y-[18%]" />}
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 80px rgb(20 10 20 / 0.5)" }} />
    </div>
  );
}

export function EndingScreen() {
  const s = useGame();
  const g = s.game!;
  const sc = getScenario(g.scenarioId);
  const info = sc.resolveEnding(g);
  const r = g.relationships[sc.character];
  const rootRef = useAutoFocus<HTMLDivElement>();
  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#1d1820]" data-testid="ending" data-ending={info.id} data-screen-root ref={rootRef}>
      <div className="absolute inset-0 opacity-60">
        <CgView id={info.cg} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/85" />
      {info.id === "next_chapter" && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="petal" style={{ left: `${(i * 7.3) % 100}%`, animationDuration: `${7 + (i % 5)}s`, animationDelay: `${i * 0.6}s` }} />
          ))}
        </div>
      )}
      <div className="relative mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-5 px-6 py-12 text-white">
        <p className="text-sm tracking-[0.3em] text-blush">봄 · 1화 엔딩</p>
        <h1 className="font-serif text-3xl font-bold md:text-4xl" data-testid="ending-title">
          {info.title}
        </h1>
        <p className="font-serif text-[17px] leading-loose text-white/90">{info.text}</p>
        <div className="rounded-2xl bg-white/10 p-4 text-[14px] backdrop-blur">
          <p>
            서연과의 관계: {STAGE_LABEL[r.relationshipStage]} — {describeAttitude(r)}.
          </p>
          {r.promises.map((p) => (
            <p key={p.id}>
              약속: {p.content} ({PROMISE_LABEL[p.status]})
            </p>
          ))}
          <p className="mt-2 text-white/70">이 기록은 봄 2화 「목요 낭독회」로 이어집니다. (준비 중)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-focus rounded-full bg-white px-5 py-2 text-ink" onClick={() => s.reset("title")} data-testid="ending-title-btn" data-autofocus>
            타이틀로
          </button>
          <button className="rounded-full bg-white/20 px-5 py-2" onClick={() => s.push("record")}>
            관계 기록 보기
          </button>
          <button className="rounded-full bg-white/20 px-5 py-2" onClick={() => s.push("album")}>
            추억 앨범
          </button>
        </div>
      </div>
    </div>
  );
}
