// 게임 느낌(game-feel 스킬). 비주얼 노벨이라 히트스톱은 쓰지 않고, 감정의 크기에 맞춘 피드백만 준다.
// - 흔들림: 트라우마 값을 더하고 실제 시간으로 감쇠시킨다. 흔들림 = 트라우마² × 세기.
//   매 프레임 난수가 아니라 서로 다른 속도의 사인 합으로 움직여 지직거리지 않는다.
//   무대의 시각 요소만 움직이고(카메라 오프셋에 해당), 게임 상태는 건드리지 않는다.
// - 플래시: 1초에 세 번을 넘지 않는다(WCAG 2.3.1). 깜빡임 줄이기를 켜면 은은한 색조로 바꾼다.
// - 모든 효과는 끝나면 정확히 원래 값으로 돌아간다.
import type { FeedbackTier } from "./events";

export const TIERS: Record<FeedbackTier, { trauma: number; flash: number; particles: number }> = {
  small: { trauma: 0.15, flash: 0, particles: 3 },
  medium: { trauma: 0.4, flash: 0.18, particles: 8 },
  large: { trauma: 0.8, flash: 0.35, particles: 20 },
};

const DECAY = 1.2; // 초당 줄어드는 트라우마
const MAX_OFFSET = { x: 10, y: 6 }; // px
const MAX_ROLL = 0.6; // deg

class Feel {
  trauma = 0;
  strength = 0.7;
  reduceFlash = false;
  reduceMotion = false;
  private target: HTMLElement | null = null;
  private flashEl: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  private t = 0;
  private flashTimes: number[] = [];

  configure(o: { strength: number; reduceFlash: boolean; reduceMotion: boolean }) {
    this.strength = o.strength;
    this.reduceFlash = o.reduceFlash;
    this.reduceMotion = o.reduceMotion || (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  attach(target: HTMLElement | null, flashEl: HTMLElement | null) {
    this.target = target;
    this.flashEl = flashEl;
    if (!target) this.reset();
  }

  addTrauma(amount: number) {
    if (this.reduceMotion || this.strength <= 0) return;
    this.trauma = Math.min(1, this.trauma + amount); // 더할 뿐 다시 0부터 시작하지 않는다
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  feedback(tier: FeedbackTier) {
    const t = TIERS[tier];
    this.addTrauma(t.trauma);
    if (t.flash > 0) this.flash(t.flash);
  }

  flash(level: number) {
    const el = this.flashEl;
    if (!el) return;
    const now = performance.now();
    this.flashTimes = this.flashTimes.filter((x) => now - x < 1000);
    if (this.flashTimes.length >= 3) return;
    this.flashTimes.push(now);
    el.style.transition = "none";
    el.style.background = this.reduceFlash ? "rgb(255 210 190)" : "white";
    el.style.opacity = String(this.reduceFlash ? Math.min(0.12, level) : level);
    requestAnimationFrame(() => {
      el.style.transition = "opacity 450ms ease-out";
      el.style.opacity = "0";
    });
  }

  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000); // 실제 시간
    this.last = now;
    this.trauma = Math.max(0, this.trauma - DECAY * dt);
    this.t += dt * 30;
    const shake = this.trauma * this.trauma * this.strength;
    if (this.target) {
      const x = MAX_OFFSET.x * shake * Math.sin(this.t * 1.7);
      const y = MAX_OFFSET.y * shake * Math.sin(this.t * 2.3);
      const r = MAX_ROLL * shake * Math.sin(this.t * 1.1);
      this.target.style.transform = this.trauma > 0 ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg)` : "";
    }
    if (this.trauma > 0) this.raf = requestAnimationFrame(this.frame);
    else this.reset();
  };

  reset() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.trauma = 0;
    if (this.target) this.target.style.transform = "";
  }
}

export const feel = new Feel();
