import type { DialogueRequest } from "../../src/shared/schema";

// AI 공급자 인터페이스. 공급자를 바꾸려면 이 인터페이스만 구현하면 된다.
// generate는 검증 전의 원시 출력(문자열 또는 객체)을 돌려준다. 검증은 서버가 공통으로 한다.
export interface AIProvider {
  readonly name: string;
  readonly model?: string;
  generate(req: DialogueRequest, opts: { signal?: AbortSignal }): Promise<unknown>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public retryable: boolean,
  ) {
    super(message);
  }
}
