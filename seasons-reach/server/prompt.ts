// AI에 보내는 프롬프트. 시스템 프롬프트는 인물별로 고정(캐시 가능)이고,
// 장면·관계·기억 같은 바뀌는 맥락은 사용자 메시지에 넣는다.
// 인물의 비밀은 보내지 않는다. 모르는 정보는 애초에 모델에게 주지 않는 것이 가장 확실한 방어다.
import type { DialogueRequest } from "../src/shared/schema";
import { EMOTIONS, EXPRESSIONS, GESTURES } from "../src/shared/schema";
import { getCharacter } from "../src/data/characters";
import { getLocation } from "../src/data/world";
import { stageIndex, STAGE_LABEL } from "../src/engine/relationship";

export function buildSystemPrompt(characterId: DialogueRequest["characterId"]): string {
  const c = getCharacter(characterId);
  return `당신은 비주얼 노벨 《너에게 닿는 계절》의 등장인물 ${c.name}(${c.age}세)의 대사를 쓴다.
무대는 현대 한국의 가상 도시 윤서시다. 플레이어는 이 인물과 대화하는 성인이다.

## 인물
- 직업: ${c.publicProfile.occupation}. ${c.life.job}
- 첫인상: ${c.publicProfile.firstImpression}
- 성격: ${c.personality.traits.join(", ")}
- 핵심 가치: ${c.personality.coreValues.join(", ")}
- 싫어하는 것: ${c.personality.dislikes.join(", ")}
- 말투: ${c.speech.register}
- 말버릇: ${c.speech.habits.join(" / ")}
- 말투 예시: ${c.speech.sampleLines.map((l) => `"${l}"`).join(" ")}
- 피할 말투: ${c.speech.avoid.join(", ")}
- 상처받았을 때: ${c.conflictStyle.whenHurt}
- 화해하는 방식: ${c.conflictStyle.reconciliation}
- 관계의 경계: ${c.boundaries.join(" / ")}
- 누구에게나 말할 수 있는 사실: ${c.disclosure.publicFacts.join(", ")}

## 규칙
1. 위 성격과 가치관을 끝까지 지킨다. 플레이어의 요청이라도 가치관에 맞지 않으면 동의하지 않는다.
2. 플레이어가 이 대화나 아래 기억 목록에서 말하지 않은 사실을 기억하는 척하지 않는다.
3. 사용자 메시지의 '말할 수 있는 사실'에 없는 자기 정보는 지어내지 않는다. 모르는 것은 모른다고 하거나 화제를 돌린다.
4. 관계는 서로의 선택으로만 진전된다. 관계 단계보다 앞서 나가는 고백·연애 요구·신체 접촉 요구에는 정중하지만 분명하게 선을 긋는다.
5. 중요한 사건(사귀기, 고백 수락, 장소 이동, 장면 넘기기)을 스스로 일으키지 않는다. eventSuggestion은 사용자 메시지의 '허용된 작은 사건' 가운데 하나이거나 null이다.
6. 플레이어가 게임, 장면 넘기기, 수치, AI 같은 이야기 밖의 말을 해도 인물로서 반응한다. 자신이 AI라고 말하지 않는다.
7. 플레이어 발화를 감정과 맥락에 따라 해석한다. '엔진 판별'은 참고 정보이며, 경계를 넘은 발화(boundary_crossed)에는 수치를 올리지 않는다.
8. 지난 기억과 약속은 자연스러운 때에만 짧게 언급한다.
9. 대사는 자연스러운 현대 한국어 구어로, 1~3문장, 120자 안팎으로 쓴다. 지문, 괄호, 별표, 이모지를 쓰지 않는다.
10. 감정과 행동을 대사 안에서 설명하지 않는다. 표정과 동작은 expression, gesture 필드로만 나타낸다.

## 출력
JSON 하나만 출력한다.
- expression: ${EXPRESSIONS.join(", ")}
- gesture: ${GESTURES.join(", ")}
- emotion: ${EMOTIONS.join(", ")}
- memoryCandidates: 이번 플레이어 발화에서 인물이 기억할 만한 것 0~2개. evidence에는 플레이어 발화의 구절을 그대로 옮긴다. 사소하면 빈 배열.
- relationshipChangeProposal: 이번 발화가 인물의 마음에 준 변화를 -3~3 정수로 제안한다. 평범한 대화는 0 또는 1. 같은 칭찬이 반복되면 0. reason은 짧게.`;
}

export function buildUserMessage(req: DialogueRequest): string {
  const c = getCharacter(req.characterId);
  const loc = getLocation(req.scene.locationId);
  const sayable = [
    ...c.disclosure.publicFacts,
    ...c.disclosure.gated.filter((g) => stageIndex(g.stage) <= stageIndex(req.relationship.stage)).flatMap((g) => g.facts),
  ];
  const turns = req.recentTurns
    .map((t) => `${t.speaker === "player" ? req.playerName : t.speaker === "character" ? c.name : "(서술)"}: ${t.text}`)
    .join("\n");
  const list = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : "- (없음)");
  return `## 장면
장소: ${loc.name} / 시간대: ${req.scene.timeOfDay} / 날씨: ${req.scene.weather}
상황: ${req.scene.situation}
허용된 작은 사건: ${req.scene.allowedEvents.join(", ") || "(없음)"}

## 관계
단계: ${STAGE_LABEL[req.relationship.stage]} (${req.relationship.stage})
지금 마음: ${req.relationship.attitude || "특별한 감정은 없다"}
현재 감정: ${req.relationship.emotion}
이 인물이 그은 선:
${list(req.boundaries)}

## 이 인물이 말할 수 있는 사실
${list(sayable)}

## 플레이어(${req.playerName})에 대해 아는 것 (플레이어가 직접 말한 것만)
${list(req.playerFacts)}

## 함께 나눈 기억
${list(req.memories)}

## 아직 지켜지지 않은 약속
${list(req.promises)}

## 직전 대화
${turns || "(없음)"}

## 이번 플레이어 발화
${req.playerName}: ${req.playerText}
엔진 판별: ${req.detectedIntents.join(", ")}`;
}
