import { useEffect } from "react";
import { MODAL_SCREENS, top, useGame, type Screen } from "./store/game";
import { loadManifest } from "./lib/assets";
import { audio } from "./lib/audio";
import { feel } from "./lib/feel";
import { emit, on } from "./lib/events";
import { activateFocused, moveFocus, useInput, type Action } from "./lib/input";
import { textboxControl } from "./components/TextBox";
import { BacklogModal, currentOptions, GameScreen, MenuModal } from "./screens/GameScreen";
import { SettingsScreen, SetupScreen, SlotsScreen, TitleScreen } from "./screens/MenuScreens";
import { AlbumScreen, CityMapScreen, EndingScreen, RecordScreen } from "./screens/WorldScreens";
import { DailyScreen } from "./screens/DailyScreen";

const EXTERIOR = (bg: string) => bg.startsWith("street") || bg === "riverside" || bg === "alley" || bg === "cinema";

export function App() {
  const stack = useGame((s) => s.stack);
  const ready = useGame((s) => s.ready);
  const toast = useGame((s) => s.toast);
  const hasGame = useGame((s) => !!s.game);
  const settings = useGame((s) => s.settings);
  const music = useGame((s) => s.game?.presentation.music ?? null);
  const weather = useGame((s) => s.game?.presentation.weather ?? "rain");
  const background = useGame((s) => s.game?.presentation.background ?? "street_rain");
  const sfx = useGame((s) => s.game?.presentation.sfx ?? null);
  const sfxSeq = useGame((s) => s.game?.presentation.sfxSeq ?? 0);

  useEffect(() => {
    void Promise.all([loadManifest().catch(() => undefined), useGame.getState().init()]);
    // 브라우저는 사용자 입력 전에는 소리를 낼 수 없다. 첫 입력에서 오디오를 연다.
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    const off = on((e) => {
      if (e.type === "sfx") audio.sfx(e.name);
      else if (e.type === "ui") audio.ui(e.sound);
    });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      off();
    };
  }, []);

  // 설정 반영: 글자 크기, 볼륨, 흔들림·깜빡임·동작
  useEffect(() => {
    document.documentElement.style.setProperty("--text-scale", String(settings.textScale));
    audio.setVolumes(settings.volumes);
    feel.configure({ strength: settings.shake, reduceFlash: settings.reduceFlash, reduceMotion: settings.reduceMotion });
    document.documentElement.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";
  }, [settings]);

  // 화면에 맞는 음악과 환경음 (게임 중이면 시나리오가 정한 분위기)
  const inGame = stack.includes("game");
  const atEnding = stack.includes("ending");
  const mood = atEnding ? "ending" : inGame ? music : "rain";
  useEffect(() => {
    audio.setMusic(mood);
  }, [mood]);
  useEffect(() => {
    if (inGame) audio.setAmbience(weather, EXTERIOR(background));
    else audio.setAmbience(atEnding ? "clear" : "rain", true);
  }, [inGame, atEnding, weather, background]);
  useEffect(() => {
    if (sfx && sfxSeq) audio.sfx(sfx);
  }, [sfx, sfxSeq]);

  useInput((a) => dispatch(a));

  if (!ready) return <div className="flex h-full items-center justify-center font-serif text-white/70">불러오는 중…</div>;

  const current = top(stack);
  const base = [...stack].reverse().find((x) => !MODAL_SCREENS.includes(x)) ?? "title";
  const needsGame = base === "game" || base === "map" || base === "ending" || MODAL_SCREENS.includes(current);
  const mapOpen = hasGame && stack.includes("map");
  const view = needsGame && !hasGame ? <TitleScreen /> : base === "map" ? null : renderScreen(base);

  return (
    <div className="h-full w-full" data-screen={current}>
      {mapOpen && <div className="h-full" hidden={base !== "map"}><CityMapScreen active={base === "map"} /></div>}
      {view}
      {hasGame && current === "menu" && <MenuModal />}
      {hasGame && current === "backlog" && <BacklogModal />}
      {toast && (
        <div className="fade-in pointer-events-none fixed inset-x-0 z-50 flex justify-center" style={{ top: "max(16px, env(safe-area-inset-top))" }} data-testid="toast" role="status">
          <span className="rounded-full bg-black/80 px-4 py-2 text-[15px] text-white">{toast}</span>
        </div>
      )}
    </div>
  );
}

// 키보드·게임패드 행동을 현재 화면에 맞게 처리한다
function dispatch(a: Action) {
  const s = useGame.getState();
  const current = top(s.stack);
  const inGame = current === "game";
  if (typeof a === "object") {
    if (!inGame || s.busy) return;
    const opts = s.game ? currentOptions(s.game) : [];
    if (opts[a.choose]) s.choose(opts[a.choose].id);
    return;
  }
  switch (a) {
    case "back":
      if (s.meeting && inGame) return s.dismissMeeting();
      if (inGame) return s.push("menu");
      if (s.stack.length > 1 && current !== "ending") {
        emit({ type: "ui", sound: "back" });
        return s.pop();
      }
      return;
    case "menu":
      if (inGame) s.push("menu");
      else if (current === "menu") s.pop();
      return;
    case "log":
      if (inGame && s.game) s.push("backlog");
      else if (current === "backlog") s.pop();
      return;
    case "auto":
      if (inGame) s.setAuto(!s.auto);
      return;
    case "skipToggle":
      if (inGame) s.setSkip(s.skip === "off" ? "toggle" : "off");
      return;
    case "skipHold":
      if (inGame) s.setSkip("hold");
      return;
    case "skipRelease":
      if (s.skip === "hold") s.setSkip("off");
      return;
    case "quickSave":
      if (s.game && (inGame || current === "menu")) void s.save("quick");
      return;
    case "quickLoad":
      void s.load("quick");
      return;
    case "focusNext":
      return moveFocus(1);
    case "focusPrev":
      return moveFocus(-1);
    case "activate":
      if (activateFocused()) return;
      if (inGame && !s.meeting) textboxControl.handle?.();
      return;
    case "advance":
      if (inGame && !s.meeting) textboxControl.handle?.();
      return;
  }
}

function renderScreen(screen: Screen) {
  switch (screen) {
    case "slots":
      return <SlotsScreen />;
    case "setup":
      return <SetupScreen />;
    case "game":
      return <GameScreen />;
    case "record":
      return <RecordScreen />;
    case "album":
      return <AlbumScreen />;
    case "daily":
      return <DailyScreen />;
    case "settings":
      return <SettingsScreen />;
    case "ending":
      return <EndingScreen />;
    default:
      return <TitleScreen />;
  }
}
