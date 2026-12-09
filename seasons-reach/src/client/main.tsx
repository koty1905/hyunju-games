import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 종단 간 테스트에서 소리 크기를 재기 위한 진입점 (audio-design 스킬 8단계)
import { meter } from "./lib/audio";
(window as unknown as { __audioMeter: typeof meter }).__audioMeter = meter;
import { feel } from "./lib/feel";
import { emit } from "./lib/events";
(window as unknown as { __feel: unknown }).__feel = { feel, emit };
import { voiceStatus } from "./lib/voice";
(window as unknown as { __voiceStatus: typeof voiceStatus }).__voiceStatus = voiceStatus;
