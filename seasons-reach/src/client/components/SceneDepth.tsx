import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { useGame } from "../store/game";

export function useReducedMotion() {
  const setting = useGame((s) => s.settings.reduceMotion);
  const [system, setSystem] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystem(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return setting || system;
}

export function useSceneDepth() {
  const ref = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const reduced = useReducedMotion();
  function center() {
    ref.current?.style.removeProperty("--look-x");
    ref.current?.style.removeProperty("--look-y");
  }
  useEffect(() => { if (reduced) center(); }, [reduced]);
  function look(e: PointerEvent<HTMLDivElement>) {
    if (reduced || !e.isPrimary) return;
    const start = touchStart.current;
    if (start && Math.hypot(e.clientX-start.x,e.clientY-start.y) > 10) dragged.current = true;
    const b = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    e.currentTarget.style.setProperty("--look-x", String(clamp(2 * (e.clientX - b.left) / b.width - 1)));
    e.currentTarget.style.setProperty("--look-y", String(clamp(2 * (e.clientY - b.top) / b.height - 1)));
  }
  return {
    ref, "data-depth-scene": true, onPointerMove: look, onPointerLeave: center,
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      dragged.current = false;
      touchStart.current = e.isPrimary && e.pointerType !== "mouse" ? { x: e.clientX, y: e.clientY } : null;
      look(e);
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      touchStart.current = null;
      if (e.pointerType !== "mouse") center();
    },
    onPointerCancel() { touchStart.current = null; dragged.current = false; center(); },
    onClickCapture(e: MouseEvent<HTMLDivElement>) {
      if (dragged.current && e.detail > 0) { e.preventDefault(); e.stopPropagation(); }
      dragged.current = false;
    },
  };
}

export function Foreground({ background }: { background: string }) {
  const kind = background.startsWith("bookstore") ? "books" : ["cafe", "home", "home_evening", "cinema"].includes(background) ? "window" : "leaves";
  return <div className="depth-front" aria-hidden="true"><div className={"near-" + kind}><i /><i /><i /></div></div>;
}
