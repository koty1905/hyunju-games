// Gemini TTS로 인물 대사를 음성으로 만든다. 브라우저는 이 서버(또는 Netlify 함수)만 부르고, GEMINI_API_KEY는 서버에만 있다.
// Gemini는 16비트 모노 PCM(24kHz)을 돌려주므로 WAV 머리말을 붙여 브라우저가 바로 디코딩하게 한다.
// 환경 변수: GEMINI_API_KEY(필수), GEMINI_TTS_MODEL(선택), GEMINI_API_BASE(선택: 테스트용 가짜 서버나 프록시 주소)
import { z } from "zod";
import { CharacterId, Expression } from "../src/shared/schema";

export const DEFAULT_TTS_MODEL = "gemini-2.5-flash-preview-tts";
export const MAX_TTS_TEXT = 240;
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

// 인물별 목소리(Gemini 기본 음성)와 연기 지시. 지시문은 말투 설정(src/data/characters)에서 가져왔다.
export const VOICES: Record<CharacterId, { voice: string; direction: string }> = {
  seoyeon: {
    voice: "Achernar",
    direction: "27세 여성 서점 주인. 낮고 부드러운 목소리로, 서두르지 않고 조용히 말한다. 말끝을 살짝 흐리고, 말줄임표에서는 잠깐 쉰다.",
  },
  jiwoo: {
    voice: "Laomedeia",
    direction: "28세 여성 바리스타. 밝고 경쾌한 목소리로, 친근하게 웃음기를 섞어 말한다.",
  },
  harin: {
    voice: "Erinome",
    direction: "26세 여성 대학원생. 또렷하고 담백한 목소리로, 짧게 끊어 분명하게 말한다.",
  },
  doyoon: {
    voice: "Alnilam",
    direction: "29세 남성 건축 설계사. 낮고 차분한 목소리로, 말하기 전에 잠깐 생각하듯 천천히 말한다.",
  },
};

// 표정(장면 연출)을 말투 지시로 바꾼다
const MOOD: Partial<Record<Expression, string>> = {
  happy: "살짝 미소 띤 밝은 목소리로",
  shy: "조금 쑥스러워하며 작게",
  surprised: "조금 놀란 듯",
  worried: "걱정스러운 듯 조심스럽게",
  sad: "가라앉은 목소리로 천천히",
  angry: "언짢음을 누르며 단호하게",
  affectionate: "다정하고 따뜻하게",
};

export const TtsRequest = z.object({
  characterId: CharacterId,
  text: z.string().trim().min(1).max(MAX_TTS_TEXT),
  expression: Expression.optional(),
});
export type TtsRequest = z.infer<typeof TtsRequest>;

export class TtsError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export interface TtsConfig {
  key: string;
  model: string;
  endpoint?: string;
}

export function ttsConfig(env: Record<string, string | undefined> = process.env): TtsConfig | null {
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return { key, model: env.GEMINI_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL, endpoint: env.GEMINI_API_BASE?.trim() || undefined };
}

export function ttsPrompt(req: TtsRequest): string {
  const v = VOICES[req.characterId];
  const mood = req.expression ? MOOD[req.expression] : undefined;
  // 지시문과 대사를 분리해, 모델이 지시문까지 읽지 않게 한다
  return `${v.direction}${mood ? ` 이번 대사는 ${mood} 말한다.` : ""}\n다음 한국어 대사만 소리 내어 읽어 줘:\n${req.text}`;
}

// 16비트 PCM에 WAV 머리말을 붙인다
export function pcmToWav(pcm: Buffer, rate = 24000, channels = 1): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * 2, 28);
  h.writeUInt16LE(channels * 2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function synthesize(
  body: unknown,
  cfg: TtsConfig,
  opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<Buffer> {
  const parsed = TtsRequest.safeParse(body);
  if (!parsed.success) throw new TtsError("요청 형식이 올바르지 않습니다", 400);
  const req = parsed.data;
  const f = opts.fetchImpl ?? fetch;
  const res = await f(`${cfg.endpoint ?? ENDPOINT}/${encodeURIComponent(cfg.model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": cfg.key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: ttsPrompt(req) }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[req.characterId].voice } } },
      },
    }),
    signal: opts.signal,
  }).catch((err: unknown) => {
    throw new TtsError(err instanceof Error && err.name === "TimeoutError" ? "음성 생성 시간이 초과되었습니다" : "음성 서버에 연결하지 못했습니다", 504);
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new TtsError(`Gemini TTS 오류 (${res.status}) ${detail.slice(0, 200)}`, res.status === 429 ? 429 : 502);
  }
  const json = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
  } | null;
  const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!part?.data) throw new TtsError("음성 데이터가 없습니다", 502);
  const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? "")?.[1] ?? 24000);
  return pcmToWav(Buffer.from(part.data, "base64"), rate);
}
