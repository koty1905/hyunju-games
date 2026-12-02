import type { DialogueRequest } from "../../src/shared/schema";
import { offlineReply } from "../../src/engine/offlinePersona";
import type { AIProvider } from "./types";

// API 키가 없을 때 쓰는 규칙 기반 공급자. 클라이언트의 비상 대체 흐름과 같은 코드다.
export class OfflineProvider implements AIProvider {
  readonly name = "offline";
  async generate(req: DialogueRequest): Promise<unknown> {
    return JSON.stringify(offlineReply(req));
  }
}
