import { AnthropicProvider } from "./anthropic";
import { OfflineProvider } from "./offline";
import type { AIProvider } from "./types";

export function createProvider(env = process.env, opts: { maxRetries?: number; timeoutMs?: number } = {}): AIProvider {
  const choice = env.AI_PROVIDER ?? (env.ANTHROPIC_API_KEY ? "anthropic" : "offline");
  switch (choice) {
    case "anthropic":
      return new AnthropicProvider({ model: env.CLAUDE_MODEL, ...opts });
    case "offline":
      return new OfflineProvider();
    default:
      throw new Error(`알 수 없는 AI_PROVIDER: ${choice} (anthropic 또는 offline)`);
  }
}

export type { AIProvider } from "./types";
export { ProviderError } from "./types";
