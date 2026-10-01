import React, { useEffect, useRef } from "react";

class Particle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = Math.random() * 8 + 4;
    this.speedX = (Math.random() - 0.5) * 1.4;
    this.speedY = -Math.random() * 2.2 - 0.6; // floats upward
    this.life = 100;
    this.maxLife = 100;
    this.initialSize = this.size;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.life -= 1.2;
    // Particles expand slightly as they rise and diffuse
    const progress = 1 - this.life / this.maxLife;
    this.size = this.initialSize * (1 + progress * 0.85);
  }
}

/**
 * GlobalSmokeEffect Component
 *
 * Renders an ambient, site-wide smoke particle trail that follows the cursor
 * and touch interactions across all pages.
 *
 * Features:
 * - pointer-events: none (zero obstruction to clicks, selections, or inputs)
 * - Auto-sleep: cancels requestAnimationFrame when mouse stops and particles fade
 * - Respects prefers-reduced-motion
 * - Lightweight memory footprint
 */
export default function GlobalSmokeEffect() {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const mousePosRef = useRef({ x: 0, y: 0 });
  const isMovingRef = useRef(false);
  const animFrameRef = useRef(null);
  const isRunningRef = useRef(false);

  useEffect(() => {
    // Respect reduced motion
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const updateSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    updateSize();
    window.addEventListener("resize", updateSize, { passive: true });

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Spawn new particles while mouse/finger is in motion
      if (isMovingRef.current && mousePosRef.current.x !== 0) {
        for (let i = 0; i < 2; i++) {
          particlesRef.current.push(
            new Particle(
              mousePosRef.current.x + (Math.random() * 12 - 6),
              mousePosRef.current.y + (Math.random() * 12 - 6)
            )
          );
        }
        // Reset motion flag; will be set back to true on next move event
        isMovingRef.current = false;
      }

      // Update and draw existing particles
      const remaining = [];
      const len = particlesRef.current.length;

      for (let i = 0; i < len; i++) {
        const p = particlesRef.current[i];
        p.update();

        if (p.life > 0 && p.size > 0) {
          remaining.push(p);

          const opacity = (p.life / p.maxLife) * 0.18;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          // Subtle slate-navy smoke that complements the brand theme
          ctx.fillStyle = `rgba(20, 70, 143, ${opacity})`;
          ctx.fill();
        }
      }

      particlesRef.current = remaining;

      // Keep running if there are still particles on screen
      if (particlesRef.current.length > 0 || isMovingRef.current) {
        animFrameRef.current = requestAnimationFrame(render);
      } else {
        // Sleep animation loop to preserve CPU/battery when idle
        isRunningRef.current = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    const wakeUpLoop = () => {
      if (!isRunningRef.current) {
        isRunningRef.current = true;
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const handleMouseMove = (e) => {
      mousePosRef.current = { x: e.clientX, y: e.clientY };
      isMovingRef.current = true;
      wakeUpLoop();
    };

    const handleTouchMove = (e) => {
      const touch = e.touches[0];
      if (touch) {
        mousePosRef.current = { x: touch.clientX, y: touch.clientY };
        isMovingRef.current = true;
        wakeUpLoop();
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleTouchMove);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 9998,
        display: "block"
      }}
    />
  );
}
