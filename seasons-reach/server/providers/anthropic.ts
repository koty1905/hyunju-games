import Anthropic from "@anthropic-ai/sdk";
import type { DialogueRequest } from "../../src/shared/schema";
import { AI_RESPONSE_JSON_SCHEMA } from "../../src/shared/schema";
import { buildSystemPrompt, buildUserMessage } from "../prompt";
import { ProviderError, type AIProvider } from "./types";

// Claude 공급자. 구조화 출력(JSON 스키마)으로 응답 형식을 고정하고,
// 안전 분류기가 거절하면 서버 측 대체 모델로 다시 시도하도록 fallbacks를 켠다.
export class AnthropicProvider implements AIProvider {
  readonly name = "anthropic";
  readonly model: string;
  private client: Anthropic;

  constructor(opts: { apiKey?: string; model?: string; baseURL?: string; maxRetries?: number; timeoutMs?: number } = {}) {
    this.model = opts.model ?? process.env.CLAUDE_MODEL ?? "claude-opus-5-5";
    this.client = new Anthropic({ apiKey: opts.apiKey, baseURL: opts.baseURL, maxRetries: opts.maxRetries ?? 1, timeout: opts.timeoutMs ?? 30_000 });
  }

  async generate(req: DialogueRequest, opts: { signal?: AbortSignal }): Promise<unknown> {
    let msg;
    try {
      msg = await this.client.beta.messages.create(
        {
          model: this.model,
          max_tokens: 4000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          // 짧은 대화 응답이므로 effort는 low로 둔다
          output_config: { effort: "low", format: { type: "json_schema", schema: AI_RESPONSE_JSON_SCHEMA } },
          system: [{ type: "text", text: buildSystemPrompt(req.characterId), cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: buildUserMessage(req) }],
        },
        { signal: opts.signal },
      );
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new ProviderError("API 키가 올바르지 않습니다", false);
      if (err instanceof Anthropic.BadRequestError) throw new ProviderError(`잘못된 요청: ${err.message}`, false);
      if (err instanceof Anthropic.RateLimitError) throw new ProviderError("요청이 많습니다", true);
      if (err instanceof Anthropic.APIError) throw new ProviderError(`API 오류 ${err.status ?? ""}`, true);
      throw new ProviderError("AI 서버에 연결하지 못했습니다", true);
    }
    if (msg.stop_reason === "refusal") throw new ProviderError("모델이 응답을 거절했습니다", false);
    if (msg.stop_reason === "max_tokens") throw new ProviderError("응답이 중간에 끊겼습니다", true);
    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    if (!text) throw new ProviderError("빈 응답", true);
    return text;
  }
}
