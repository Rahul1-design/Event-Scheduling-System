"use client";

import { useEffect } from "react";

function isScrollableAncestor(target: EventTarget | null): boolean {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && node.scrollHeight > node.clientHeight + 1) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Adds gentle wheel-scroll smoothing on desktop while leaving touch scrolling,
 * keyboard scrolling, scrollbars, reduced-motion users and scrollable panels untouched.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let target = window.scrollY;
    let current = window.scrollY;
    let frame: number | null = null;
    let animating = false;
    let lastTime = 0;

    const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clamp = (value: number) => Math.min(Math.max(0, value), maxScroll());

    function stop() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
      animating = false;
      current = target = window.scrollY;
    }

    function tick(time: number) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = time;
      const difference = target - current;
      if (Math.abs(difference) < 0.5) {
        current = target;
        window.scrollTo({ top: current, behavior: "instant" });
        frame = null;
        animating = false;
        lastTime = 0;
        return;
      }
      const factor = 1 - Math.exp(-12 * dt);
      current += difference * factor;
      window.scrollTo({ top: current, behavior: "instant" });
      frame = window.requestAnimationFrame(tick);
    }

    function onWheel(event: WheelEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.deltaY === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (document.body.style.overflow === "hidden") return;
      const targetElement = event.target instanceof Element ? event.target : null;
      if (targetElement?.closest("input, textarea, select, [data-smooth-scroll-ignore]")) return;
      if (isScrollableAncestor(event.target)) return;
      if (maxScroll() <= 0) return;

      event.preventDefault();
      if (!animating) {
        current = window.scrollY;
        target = current;
        animating = true;
        lastTime = 0;
      }
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      target = clamp(target + event.deltaY * unit);
      if (frame === null) frame = window.requestAnimationFrame(tick);
    }

    function onScroll() {
      if (!animating) target = current = window.scrollY;
    }

    function onResize() {
      if (!animating) target = current = window.scrollY;
    }

    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) stop();
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return null;
}
