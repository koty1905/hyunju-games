import { useEffect, useState } from "react";

// 세로 화면(휴대폰)에서는 무대를 위에, 대화창과 입력을 아래에 둔다.
export function usePortrait() {
  const q = "(max-aspect-ratio: 1/1)";
  const [portrait, setPortrait] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setPortrait(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return portrait;
}
