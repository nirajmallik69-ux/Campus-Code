"use client";

import { useEffect, useRef } from "react";
import "./smooth-cursor.css";

export function SmoothCursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Only enable on devices with hover and fine pointer (desktop mouse/trackpad)
    const hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!hasFinePointer || prefersReducedMotion) return;

    const root = rootRef.current;
    const arrow = arrowRef.current;
    if (!root || !arrow) return;

    document.body.classList.add("smooth-cursor-active");

    let currX = 0;
    let currY = 0;
    let targetX = 0;
    let targetY = 0;
    let angle = 0;
    let isInitialized = false;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;

      if (!isInitialized) {
        currX = targetX;
        currY = targetY;
        isInitialized = true;
      }

      root.dataset.visible = "true";
    };

    const onPointerOver = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      if (target.tagName === "IFRAME") {
        root.dataset.visible = "false";
        return;
      }

      const isInput = Boolean(
        target.closest(
          'input:not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'
        )
      );

      if (isInput) {
        root.dataset.visible = "false";
        return;
      }

      const isClickable = Boolean(
        target.closest(
          'a, button, [role="button"], [role="link"], input[type="submit"], input[type="button"], summary, label, .clickable, .btn, .year-tab, [class*="cursor-pointer"]'
        )
      );

      root.dataset.hand = isClickable ? "true" : "false";
      root.dataset.visible = "true";
    };

    const onPointerDown = () => {
      root.dataset.down = "true";
    };

    const onPointerUp = () => {
      root.dataset.down = "false";
    };

    const onPointerLeave = () => {
      root.dataset.visible = "false";
    };

    const onPointerEnter = () => {
      if (isInitialized) {
        root.dataset.visible = "true";
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerover", onPointerOver, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    document.addEventListener("mouseenter", onPointerEnter);

    // Physics render loop: smooth exponential follow & banked velocity rotation
    const loop = () => {
      const dx = targetX - currX;
      const dy = targetY - currY;

      currX += 0.2 * dx;
      currY += 0.2 * dy;

      const dist = Math.hypot(dx, dy);
      if (dist > 0.35) {
        // Calculate heading angle and bank toward target angle
        const targetAngle = (180 * Math.atan2(dy, dx) / Math.PI + 90 - angle + 540) % 360 - 180;
        angle += 0.24 * targetAngle;
      }

      root.style.transform = `translate3d(${currX}px, ${currY}px, 0)`;
      arrow.style.transform = `rotate(${angle}deg)`;

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerover", onPointerOver);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("mouseenter", onPointerEnter);
      document.body.classList.remove("smooth-cursor-active");
    };
  }, []);

  return (
    <div ref={rootRef} className="smooth-cursor" aria-hidden="true">
      {/* Dynamic Directional Arrow */}
      <span ref={arrowRef} className="smooth-cursor-arrow">
        <svg width="25" height="27" viewBox="0 0 50 54" fill="none">
          <path
            d="M25 11 C27.4 11 29.2 12.8 30.1 15.4 L40.8 39.2 C42.4 42.8 39.6 46.4 36.2 44.8 L27 40.4 C25.7 39.8 24.3 39.8 23 40.4 L13.8 44.8 C10.4 46.4 7.6 42.8 9.2 39.2 L19.9 15.4 C20.8 12.8 22.6 11 25 11 Z"
            fill="var(--cursor-fill, #14468f)"
            stroke="var(--cursor-stroke, #ffffff)"
            strokeWidth="4.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </span>

      {/* Interactive Hand State */}
      <span className="smooth-cursor-hand">
        <svg width="26" height="30" viewBox="0 0 48 56">
          <defs>
            <g id="smooth-cursor-hand-shape">
              <rect x="18.5" y="5" width="8.5" height="28" rx="4.25" />
              <rect x="26.5" y="19" width="7.5" height="18" rx="3.75" />
              <rect x="33" y="22" width="7.5" height="15" rx="3.75" />
              <path d="M15 27 h25 a4.5 4.5 0 0 1 4.5 4.5 V38 c0 7.5-5 12.5-13 12.5 h-4 c-4.8 0-7.9-2-10.4-5.8 L5 33.5 a4.4 4.4 0 0 1 7.4-4.7 z" />
            </g>
          </defs>
          <use
            href="#smooth-cursor-hand-shape"
            fill="var(--cursor-stroke, #ffffff)"
            stroke="var(--cursor-stroke, #ffffff)"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <use
            href="#smooth-cursor-hand-shape"
            fill="var(--cursor-fill, #14468f)"
          />
          <g fill="none" stroke="var(--cursor-stroke, #ffffff)" strokeWidth="1.3" strokeLinecap="round">
            <path d="M27 21.5 v10" />
            <path d="M33.6 24.5 v8.5" />
            <path d="M14.6 30.5 l4.6 6.6" />
          </g>
        </svg>
      </span>
    </div>
  );
}

export default SmoothCursor;
