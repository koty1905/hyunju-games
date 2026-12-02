import { useEffect, useRef } from "react";

// 빗줄기 애니메이션. 동작 줄이기 설정이면 그리지 않는다.
export function RainCanvas({ intensity = 1 }: { intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const drops: { x: number; y: number; l: number; v: number; o: number }[] = [];
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = r.width * devicePixelRatio;
      canvas.height = r.height * devicePixelRatio;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const count = Math.round(140 * intensity);
    for (let i = 0; i < count; i++)
      drops.push({ x: Math.random(), y: Math.random(), l: 0.02 + Math.random() * 0.03, v: 0.012 + Math.random() * 0.012, o: 0.2 + Math.random() * 0.4 });
    const tick = () => {
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1.2 * devicePixelRatio;
      for (const d of drops) {
        ctx.strokeStyle = `rgba(220,232,245,${d.o})`;
        ctx.beginPath();
        ctx.moveTo(d.x * w, d.y * h);
        ctx.lineTo(d.x * w - 0.004 * w, (d.y + d.l) * h);
        ctx.stroke();
        d.y += d.v;
        d.x -= 0.0006;
        if (d.y > 1) {
          d.y = -0.05;
          d.x = Math.random() * 1.05;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [intensity]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
