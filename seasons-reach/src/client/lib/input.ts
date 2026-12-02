// 입력 계층 (input-systems, game-ui-ux 스킬).
// 키보드와 게임패드를 같은 '행동'으로 바꾸고, 화면은 행동만 받는다.
// 포커스: 화면이 열릴 때 컨트롤 하나에 포커스를 주고, 모달 안에서는 포커스가 밖으로 나가지 않는다.
import { useEffect, useRef } from "react";

export type Action =
  | "advance"
  | "activate"
  | "back"
  | "menu"
  | "log"
  | "auto"
  | "skipToggle"
  | "skipHold"
  | "skipRelease"
  | "quickSave"
  | "quickLoad"
  | "focusNext"
  | "focusPrev"
  | { choose: number };

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]';

// 입력을 받는 층: 가장 위의 모달, 없으면 현재 화면
export function activeLayer(): HTMLElement | null {
  const modals = document.querySelectorAll<HTMLElement>("[data-modal]");
  if (modals.length) return modals[modals.length - 1];
  return document.querySelector<HTMLElement>("[data-screen-root]");
}

export function focusables(layer = activeLayer()): HTMLElement[] {
  if (!layer) return [];
  return [...layer.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
}

export function moveFocus(dir: 1 | -1) {
  const list = focusables();
  if (!list.length) return;
  const i = list.indexOf(document.activeElement as HTMLElement);
  const next = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
  list[next].focus();
}

const isTextField = (el: Element | null) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");

// 화면이 열리면 포커스를 준다: [data-autofocus] → 첫 컨트롤. 닫히면 이전 포커스로 돌려준다.
export function useAutoFocus<T extends HTMLElement>(deps: unknown[] = []) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const root = ref.current;
    if (root) {
      const target = root.querySelector<HTMLElement>("[data-autofocus]") ?? root.querySelector<HTMLElement>(FOCUSABLE);
      // 휴대폰에서 입력창에 자동 포커스하면 키보드가 화면을 가리므로, 입력창에는 자동으로 포커스하지 않는다
      if (target && !(isTextField(target) && matchMedia("(pointer: coarse)").matches)) target.focus({ preventScroll: true });
    }
    return () => {
      if (prev && document.contains(prev)) prev.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

// 모달 안에서 Tab이 밖으로 나가지 않게 한다
export function trapTab(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  const list = focusables(e.currentTarget);
  if (!list.length) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function keyToAction(e: KeyboardEvent): Action | null {
  const inField = isTextField(e.target as Element);
  if (e.key === "Escape") return "back";
  if (e.key === "F5") return "quickSave";
  if (e.key === "F9") return "quickLoad";
  if (inField) return null;
  if (e.key === "Control" && !e.repeat) return "skipHold";
  if (e.key === " " || e.key === "Enter") {
    const a = document.activeElement;
    // 포커스된 버튼은 브라우저가 Enter·Space로 누른다
    if (a && (a.tagName === "BUTTON" || a.tagName === "A") && a !== document.body) return null;
    return "advance";
  }
  if (e.key === "ArrowDown") return "focusNext";
  if (e.key === "ArrowUp") return "focusPrev";
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const k = e.key.toLowerCase();
  if (k === "a") return "auto";
  if (k === "s") return "skipToggle";
  if (k === "l") return "log";
  if (k === "m") return "menu";
  if (/^[1-9]$/.test(e.key)) return { choose: Number(e.key) - 1 };
  return null;
}

// 표준 게임패드 배치: A 0, B 1, X 2, Y 3, LB 4, RB 5, Start 9, 십자키 위 12·아래 13
const PAD: Record<number, Action> = { 0: "activate", 1: "back", 2: "auto", 3: "log", 4: "log", 9: "menu", 12: "focusPrev", 13: "focusNext" };

export function useInput(handler: (a: Action) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const a = keyToAction(e);
      if (!a) return;
      if (a === "quickSave" || a === "quickLoad" || a === "advance" || a === "focusNext" || a === "focusPrev") e.preventDefault();
      ref.current(a);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Control") ref.current("skipRelease");
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    // 게임패드는 이벤트가 없어 매 프레임 상태를 읽고, 눌린 순간(가장자리)만 행동으로 바꾼다
    let raf = 0;
    const prev: Record<string, boolean> = {};
    const poll = () => {
      const pads = navigator.getGamepads?.() ?? [];
      for (const pad of pads) {
        if (!pad) continue;
        pad.buttons.forEach((b, i) => {
          const key = `${pad.index}:${i}`;
          const was = prev[key] ?? false;
          if (b.pressed && !was) {
            if (i === 5) ref.current("skipHold");
            else if (PAD[i]) ref.current(PAD[i]);
          }
          if (!b.pressed && was && i === 5) ref.current("skipRelease");
          prev[key] = b.pressed;
        });
      }
      raf = requestAnimationFrame(poll);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(poll);
    };
    window.addEventListener("gamepadconnected", start);
    if ((navigator.getGamepads?.() ?? []).some(Boolean)) start();
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("gamepadconnected", start);
      cancelAnimationFrame(raf);
    };
  }, []);
}

// 게임패드 A: 포커스된 컨트롤이 있으면 누르고, 없으면 대사를 넘긴다
export function activateFocused(): boolean {
  const a = document.activeElement as HTMLElement | null;
  const layer = activeLayer();
  if (a && a !== document.body && layer?.contains(a) && a.matches(FOCUSABLE)) {
    a.click();
    return true;
  }
  return false;
}
