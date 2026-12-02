// 이름 뒤 조사를 받침에 맞게 고른다.
export function hasBatchim(word: string): boolean {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return false;
  return code % 28 !== 0;
}

export function josa(word: string, withBatchim: string, withoutBatchim: string): string {
  return word + (hasBatchim(word) ? withBatchim : withoutBatchim);
}

// 이름(이)가 / 이름(이)에요 같은 형태
export const iga = (w: string) => josa(w, "이", "가");
export const eunNeun = (w: string) => josa(w, "은", "는");
export const ieyo = (w: string) => josa(w, "이에요", "예요");
