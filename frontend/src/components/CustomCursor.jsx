import { useEffect, useRef, useState } from "react";
import "../styles/custom-cursor.css";

export default function CustomCursor() {
  const dotRef = useRef(null);
  const glowRef = useRef(null);

  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [isDown, setIsDown] = useState(false);
  const [isTextInput, setIsTextInput] = useState(false);

  useEffect(() => {
    // Only activate for devices with a fine pointer (mouse / trackpad)
    const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
    if (!hasFinePointer) return;

    setEnabled(true);
    document.documentElement.classList.add("custom-cursor-active");

    // Coordinates
    let targetX = -100;
    let targetY = -100;
    let glowX = -100;
    let glowY = -100;
    let rafId = 0;

    const onPointerMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) setVisible(true);

      // Fast update for the precision dot
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }

      // Check if hovering interactive target
      const target = e.target;
      if (target) {
        const isInteractive = Boolean(
          target.closest(
            'a, button, [role="button"], .btn, input[type="submit"], input[type="button"], .year-tab, .clickable'
          )
        );
        setHovering(isInteractive);

        const isInput = Boolean(
          target.closest(
            'input:not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'
          )
        );
        setIsTextInput(isInput);
      }
    };

    const onPointerDown = () => setIsDown(true);
    const onPointerUp = () => setIsDown(false);

    const onMouseLeave = () => {
      setVisible(false);
      setIsDown(false);
    };

    const onMouseEnter = () => setVisible(true);

    // Smooth fluid animation loop for the ambient spotlight halo
    const render = () => {
      // Lerp for fluid spotlight trailing
      glowX += (targetX - glowX) * 0.18;
      glowY += (targetY - glowY) * 0.18;

      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${glowX}px, ${glowY}px, 0)`;
      }

      rafId = requestAnimationFrame(render);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);
    document.addEventListener("mouseenter", onMouseEnter);

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("mouseenter", onMouseEnter);
      document.documentElement.classList.remove("custom-cursor-active");
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="custom-cursor-container" aria-hidden="true">
      {/* 1. Fluid Ambient Glow Spotlight */}
      <div
        ref={glowRef}
        className={`custom-cursor-glow ${
          !visible ? "custom-cursor-hidden" : ""
        } ${hovering ? "is-hovering" : ""} ${isDown ? "is-down" : ""}`}
      />

      {/* 2. Precision Pointer Dot (hidden over text inputs so native I-beam shows) */}
      <div
        ref={dotRef}
        className={`custom-cursor-dot ${
          !visible || isTextInput ? "custom-cursor-hidden" : ""
        } ${hovering ? "is-hovering" : ""} ${isDown ? "is-down" : ""}`}
      />
    </div>
  );
}
