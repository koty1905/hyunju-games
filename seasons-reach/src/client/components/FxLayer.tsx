import { useEffect, useRef, useState } from "react";
import { on } from "../lib/events";
import { feel } from "../lib/feel";

interface Particle {
  id: number;
  x: number;
  delay: number;
  size: number;
}

// 무대 위 연출 층: 흔들림 대상, 플래시, 감정 파티클(하트). 사건이 올 때만 반응한다.
export function FxLayer({ children }: { children: React.ReactNode }) {
  const shakeRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const [hearts, setHearts] = useState<Particle[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    feel.attach(shakeRef.current, flashRef.current);
    const off = on((e) => {
      if (e.type === "feedback") feel.feedback(e.tier);
      else if (e.type === "hearts" && !feel.reduceMotion) spawn(e.count);
    });
    function spawn(count: number) {
      const batch = Array.from({ length: count }, () => ({
        id: seq.current++,
        x: 35 + Math.random() * 30,
        delay: Math.random() * 400,
        size: 14 + Math.random() * 12,
      }));
      setHearts((h) => [...h, ...batch]);
      setTimeout(() => setHearts((h) => h.filter((p) => !batch.includes(p))), 2600);
    }
    return () => {
      off();
      feel.attach(null, null);
    };
  }, []);

  return (
    <div className="absolute inset-0">
      <div ref={shakeRef} className="absolute inset-0 will-change-transform">
        {children}
      </div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {hearts.map((p) => (
          <span key={p.id} className="heart" style={{ left: `${p.x}%`, animationDelay: `${p.delay}ms`, fontSize: p.size }}>
            ♥
          </span>
        ))}
      </div>
      <div ref={flashRef} className="pointer-events-none absolute inset-0 opacity-0" aria-hidden data-testid="flash" />
    </div>
  );
}
