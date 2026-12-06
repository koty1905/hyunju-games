// 서버: 공급자 실패, 잘못된 출력, 재시도, 요청 검증
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp, handleDialogue } from "../../server/app";
import { AnthropicProvider } from "../../server/providers/anthropic";
import { OfflineProvider } from "../../server/providers/offline";
import { ProviderError, type AIProvider } from "../../server/providers/types";
import { startFreeTurn } from "../../src/engine/controller";
import { sc, toFreeTalk } from "./helpers";

const quiet = { info() {}, warn() {} } as unknown as Console;
const request = () => startFreeTurn(toFreeTalk(), sc, "저는 교사예요. 시집 좋아해요").request;

const good = JSON.stringify({
  dialogue: "교사시구나. 오늘 많이 지치셨겠어요.",
  expression: "worried",
  gesture: "tilt_head",
  emotion: "warm",
  memoryCandidates: [{ content: "교사다", importance: 5, emotionalValence: 0.2, evidence: "저는 교사예요", tags: ["job"] }],
  relationshipChangeProposal: { attraction: 1, trust: 1, intimacy: 2, excitement: 0, conflict: 0, reason: "자기 이야기" },
  eventSuggestion: "offer_more_tea",
});

describe("handleDialogue", () => {
  it("요청 형식이 틀리면 400", async () => {
    const r = await handleDialogue({ characterId: "x" }, new OfflineProvider(), quiet);
    expect(r.status).toBe(400);
  });
  it("오프라인 공급자로 응답한다", async () => {
    const r = await handleDialogue(request(), new OfflineProvider(), quiet);
    expect(r.status).toBe(200);
    expect(r.payload.response?.dialogue.length).toBeGreaterThan(0);
  });
  it("첫 출력이 깨졌으면 한 번 더 시도한다", async () => {
    let n = 0;
    const flaky: AIProvider = { name: "flaky", generate: async () => (++n === 1 ? "{broken" : good) };
    const r = await handleDialogue(request(), flaky, quiet);
    expect(n).toBe(2);
    expect(r.status).toBe(200);
    expect(r.payload.response?.eventSuggestion).toBe("offer_more_tea");
  });
  it("연결이 끊기면 502와 재시도 가능 표시를 돌려준다", async () => {
    const down: AIProvider = { name: "down", generate: async () => { throw new ProviderError("연결 끊김", true); } };
    const r = await handleDialogue(request(), down, quiet);
    expect(r.status).toBe(502);
    expect(r.payload.retryable).toBe(true);
  });
});

// 가짜 Anthropic 서버로 실제 SDK 경로(요청 형식, 구조화 출력, 응답 파싱)를 검사한다
describe("AnthropicProvider (가짜 API 서버)", () => {
  let fake: Server;
  let url = "";
  let lastBody: Record<string, unknown> | null = null;
  let mode: "ok" | "refusal" | "500" = "ok";
  beforeAll(async () => {
    fake = createServer(async (req, res) => {
      let body = "";
      for await (const c of req) body += c;
      lastBody = JSON.parse(body);
      if (mode === "500") {
        res.writeHead(500, { "content-type": "application/json" });
        return res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "boom" } }));
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "msg_test",
          type: "message",
          role: "assistant",
          model: "claude-opus-5-5",
          content: mode === "ok" ? [{ type: "text", text: good }] : [],
          stop_reason: mode === "ok" ? "end_turn" : "refusal",
          stop_sequence: null,
          usage: { input_tokens: 10, output_tokens: 10 },
        }),
      );
    });
    await new Promise<void>((r) => fake.listen(0, r));
    url = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
  });
  afterAll(() => fake.close());

  it("구조화 출력 스키마와 함께 요청하고, 응답이 검증을 통과한다", async () => {
    mode = "ok";
    const p = new AnthropicProvider({ apiKey: "test", baseURL: url });
    const r = await handleDialogue(request(), p, quiet);
    expect(r.status).toBe(200);
    expect(r.payload.provider).toBe("anthropic");
    const body = lastBody as { model: string; output_config: { format: { type: string } }; system: { text: string }[]; messages: { content: string }[] };
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.output_config.format.type).toBe("json_schema");
    // 비밀 정보는 프롬프트에 들어가지 않는다
    const prompt = body.system[0].text + body.messages[0].content;
    expect(prompt).not.toContain("장편소설");
    expect(prompt).not.toContain("재계약 조건");
    expect(prompt).toContain("저는 교사예요");
  });
  it("모델이 거절하면 재시도하지 않고 실패를 알린다", async () => {
    mode = "refusal";
    const r = await handleDialogue(request(), new AnthropicProvider({ apiKey: "test", baseURL: url }), quiet);
    expect(r.status).toBe(502);
    expect(r.payload.retryable).toBe(false);
  });
  it("API 오류는 재시도 가능한 실패로 돌려준다", async () => {
    mode = "500";
    const r = await handleDialogue(request(), new AnthropicProvider({ apiKey: "test", baseURL: url }), quiet);
    expect(r.status).toBe(502);
    expect(r.payload.retryable).toBe(true);
  }, 20_000);
});

describe("HTTP 서버", () => {
  it("/api/health와 /api/dialogue가 동작한다", async () => {
    const app = createApp(new OfflineProvider());
    await new Promise<void>((r) => app.listen(0, r));
    const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    expect(await (await fetch(`${base}/api/health`)).json()).toMatchObject({ ok: true, provider: "offline" });
    const res = await fetch(`${base}/api/dialogue`, { method: "POST", body: JSON.stringify(request()) });
    expect(res.status).toBe(200);
    const bad = await fetch(`${base}/api/dialogue`, { method: "POST", body: "x".repeat(20000) });
    expect(bad.status).toBe(400);
    app.close();
  });
});

describe("게임 암호", () => {
  it("로컬 서버: 암호가 없거나 틀리면 401, 맞으면 200", async () => {
    const app = createApp(new OfflineProvider(), { code: "spring" });
    await new Promise<void>((r) => app.listen(0, r));
    const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
    expect(await (await fetch(`${base}/api/health`)).json()).toMatchObject({ needsCode: true });
    const body = JSON.stringify(request());
    const none = await fetch(`${base}/api/dialogue`, { method: "POST", body });
    expect(none.status).toBe(401);
    expect(await none.json()).toMatchObject({ code: "bad_code", retryable: false });
    expect((await fetch(`${base}/api/dialogue`, { method: "POST", body, headers: { "x-game-code": "winter" } })).status).toBe(401);
    expect((await fetch(`${base}/api/dialogue`, { method: "POST", body, headers: { "x-game-code": "spring" } })).status).toBe(200);
    app.close();
  });

  it("Netlify 함수: 상태 확인, 암호 검사, 대화 응답", async () => {
    process.env.GAME_CODE = "spring";
    process.env.AI_PROVIDER = "offline";
    const { default: handler } = await import("../../netlify/dialogue");
    const health = await (await handler(new Request("http://x/seasons-reach/api/health"))).json();
    expect(health).toMatchObject({ ok: true, needsCode: true });
    const body = JSON.stringify(request());
    expect((await handler(new Request("http://x/seasons-reach/api/dialogue", { method: "POST", body }))).status).toBe(401);
    const ok = await handler(new Request("http://x/seasons-reach/api/dialogue", { method: "POST", body, headers: { "x-game-code": "spring" } }));
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { response: { dialogue: string } }).response.dialogue.length).toBeGreaterThan(0);
    const big = await handler(new Request("http://x/", { method: "POST", body: "x".repeat(20000), headers: { "x-game-code": "spring" } }));
    expect(big.status).toBe(413);
    delete process.env.GAME_CODE;
    delete process.env.AI_PROVIDER;
  });
});
