// 대사 음성(Gemini TTS): 요청 형식, WAV 변환, 암호 검사, 실패 처리
import { describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { createApp, handleTts } from "../../server/app";
import { OfflineProvider } from "../../server/providers/offline";
import { MAX_TTS_TEXT, pcmToWav, synthesize, ttsConfig, ttsPrompt, VOICES } from "../../server/tts";
import { CHARACTER_IDS } from "../../src/shared/schema";

const cfg = { key: "test-key", model: "gemini-tts-test" };
const pcm = Buffer.alloc(4800, 1); // 0.1초 분량
const line = { characterId: "seoyeon", text: "비 오는 날엔 시집이 잘 팔려요.", expression: "happy" };

// Gemini generateContent 응답을 흉내 내고, 받은 요청을 기록한다
function fakeGemini(status = 200, body?: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const payload = body ?? { candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm.toString("base64") } }] } }] };
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe("Gemini TTS", () => {
  it("모든 인물에 목소리와 연기 지시가 있다", () => {
    for (const id of CHARACTER_IDS) {
      expect(VOICES[id].voice).toMatch(/^[A-Z][a-z]+$/);
      expect(VOICES[id].direction.length).toBeGreaterThan(10);
    }
  });

  it("지시문과 표정을 프롬프트에 넣고, 대사는 따로 둔다", () => {
    const p = ttsPrompt({ characterId: "seoyeon", text: "안녕하세요", expression: "shy" });
    expect(p).toContain("쑥스러워");
    expect(p.trim().endsWith("안녕하세요")).toBe(true);
  });

  it("PCM에 올바른 WAV 머리말을 붙인다", () => {
    const wav = pcmToWav(pcm, 24000);
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(wav.subarray(8, 12).toString()).toBe("WAVE");
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(pcm.length);
    expect(wav.length).toBe(44 + pcm.length);
  });

  it("API 키를 헤더로 보내고, 오디오 출력과 인물 목소리를 요청한다", async () => {
    const f = fakeGemini();
    const wav = await synthesize(line, cfg, { fetchImpl: f.impl });
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    const { url, init } = f.calls[0];
    expect(url).toContain("/models/gemini-tts-test:generateContent");
    expect(url).not.toContain("test-key");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    const sent = JSON.parse(String(init.body));
    expect(sent.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(sent.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe(VOICES.seoyeon.voice);
    expect(sent.contents[0].parts[0].text).toContain(line.text);
  });

  it("형식이 틀린 요청은 Gemini를 부르지 않고 400", async () => {
    const f = fakeGemini();
    for (const bad of [{ characterId: "nobody", text: "안녕" }, { characterId: "seoyeon", text: "" }, { characterId: "seoyeon", text: "가".repeat(MAX_TTS_TEXT + 1) }]) {
      const r = await handleTts(bad, cfg, { fetchImpl: f.impl });
      expect(r.status).toBe(400);
    }
    expect(f.calls.length).toBe(0);
  });

  it("키가 없으면 503, Gemini 오류는 502·429, 음성이 없으면 502", async () => {
    expect((await handleTts(line, null)).status).toBe(503);
    expect((await handleTts(line, cfg, { fetchImpl: fakeGemini(500).impl })).status).toBe(502);
    expect((await handleTts(line, cfg, { fetchImpl: fakeGemini(429).impl })).status).toBe(429);
    expect((await handleTts(line, cfg, { fetchImpl: fakeGemini(200, { candidates: [] }).impl })).status).toBe(502);
  });

  it("환경 변수에서 키와 모델을 읽는다", () => {
    expect(ttsConfig({})).toBeNull();
    expect(ttsConfig({ GEMINI_API_KEY: "k" })?.model).toMatch(/tts/);
    expect(ttsConfig({ GEMINI_API_KEY: "k", GEMINI_TTS_MODEL: "m" })?.model).toBe("m");
  });

  it("로컬 서버: 상태에 음성 여부를 알리고, 암호가 맞을 때만 WAV를 돌려준다", async () => {
    const app = createApp(new OfflineProvider(), { code: "spring", tts: cfg, ttsFetch: fakeGemini().impl });
    await new Promise<void>((r) => app.listen(0, r));
    const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    expect(await (await fetch(`${base}/api/health`)).json()).toMatchObject({ tts: true, needsCode: true });
    const body = JSON.stringify(line);
    expect((await fetch(`${base}/api/tts`, { method: "POST", body })).status).toBe(401);
    const ok = await fetch(`${base}/api/tts`, { method: "POST", body, headers: { "x-game-code": "spring" } });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("audio/wav");
    expect((await ok.arrayBuffer()).byteLength).toBe(44 + pcm.length);
    app.close();
  });

  it("Netlify 함수: 암호 검사, 키가 없으면 503", async () => {
    process.env.GAME_CODE = "spring";
    delete process.env.GEMINI_API_KEY;
    const { default: handler } = await import("../../netlify/tts");
    const body = JSON.stringify(line);
    expect((await handler(new Request("http://x/seasons-reach/api/tts", { method: "POST", body }))).status).toBe(401);
    expect((await handler(new Request("http://x/seasons-reach/api/tts", { method: "POST", body, headers: { "x-game-code": "spring" } }))).status).toBe(503);
    expect((await handler(new Request("http://x/seasons-reach/api/tts"))).status).toBe(405);
    delete process.env.GAME_CODE;
  });
});
