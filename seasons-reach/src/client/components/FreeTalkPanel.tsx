import { useState } from "react";

// 자유 대화 입력. 선택지와 구분되도록 색과 표시를 달리한다.
export function FreeTalkPanel({
  placeholder,
  suggestions,
  busy,
  onSubmit,
  exit,
  remaining,
  characterName,
}: {
  placeholder: string;
  suggestions: string[];
  busy: boolean;
  onSubmit: (text: string) => void;
  exit?: { label: string; enabled: boolean; onExit: () => void };
  remaining?: number;
  characterName: string;
}) {
  const [text, setText] = useState("");
  const send = (t: string) => {
    if (!t.trim() || busy) return;
    onSubmit(t);
    setText("");
  };
  return (
    <div className="w-full rounded-2xl border-2 border-dashed border-free/70 bg-[#eef3fa]/95 p-3 shadow-lg" data-testid="free-panel">
      <div className="mb-2 flex items-center justify-between gap-2 text-[13px] text-[#4b6385]">
        <span className="rounded-full bg-free px-2.5 py-0.5 font-bold text-white">자유 대화</span>
        <span className="flex-1 truncate">직접 말을 걸어 보세요</span>
        {remaining !== undefined && <span className="shrink-0">남은 대화 {remaining}</span>}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          data-testid="free-input"
          value={text}
          maxLength={300}
          onChange={(e) => setText(e.target.value)}
          placeholder={busy ? `${characterName}이(가) 대답을 고르는 중…`.replace("이(가)", hasFinal(characterName) ? "이" : "가") : placeholder}
          disabled={busy}
          enterKeyHint="send"
          className="min-w-0 flex-1 rounded-xl border border-[#c6d4e8] bg-white px-3 py-2.5 text-[16px] text-ink outline-none focus:border-free disabled:bg-[#f3f5f9]"
        />
        <button
          type="submit"
          data-testid="free-send"
          disabled={busy || !text.trim()}
          className="shrink-0 rounded-xl bg-free px-4 font-bold text-white disabled:opacity-40"
        >
          말하기
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1" data-testid="suggestions">
          {suggestions.map((s) => (
            <button
              key={s}
              disabled={busy}
              onClick={() => send(s)}
              className="shrink-0 rounded-full border border-[#c6d4e8] bg-white/80 px-3 py-1.5 text-[13px] text-[#4b6385] disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {exit && (
        <div className="mt-2 flex justify-end">
          <button
            data-testid="free-exit"
            disabled={!exit.enabled || busy}
            onClick={exit.onExit}
            className="rounded-full bg-[#4b6385] px-4 py-1.5 text-[13px] text-white disabled:opacity-35"
            title={exit.enabled ? "" : "조금 더 이야기한 뒤에 마무리할 수 있어요"}
          >
            {exit.label} ▶
          </button>
        </div>
      )}
    </div>
  );
}

function hasFinal(w: string) {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}
