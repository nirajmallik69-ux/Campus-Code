import React, { useEffect, useRef, ReactNode } from "react";

export interface GlowCardProps {
  children?: ReactNode;
  className?: string;
  glowColor?: "blue" | "purple" | "green" | "red" | "orange";
  size?: "sm" | "md" | "lg";
  width?: string | number;
  height?: string | number;
  customSize?: boolean;
}

const glowColorMap = {
  blue: {
    color: "#00d2ff",
    borderGlow: "rgba(0, 210, 255, 0.95)",
    bgGlow: "rgba(0, 210, 255, 0.12)",
    accentText: "#0284c7"
  },
  purple: {
    color: "#a855f7",
    borderGlow: "rgba(168, 85, 247, 0.95)",
    bgGlow: "rgba(168, 85, 247, 0.12)",
    accentText: "#9333ea"
  },
  green: {
    color: "#22c55e",
    borderGlow: "rgba(34, 197, 94, 0.95)",
    bgGlow: "rgba(34, 197, 94, 0.12)",
    accentText: "#16a34a"
  },
  red: {
    color: "#ef4444",
    borderGlow: "rgba(239, 68, 68, 0.95)",
    bgGlow: "rgba(239, 68, 68, 0.12)",
    accentText: "#dc2626"
  },
  orange: {
    color: "#f97316",
    borderGlow: "rgba(249, 115, 22, 0.95)",
    bgGlow: "rgba(249, 115, 22, 0.12)",
    accentText: "#ea580c"
  }
};

const sizeMap = {
  sm: "w-56 min-h-[260px]",
  md: "w-72 min-h-[320px]",
  lg: "w-80 min-h-[380px]"
};

const GlowCard: React.FC<GlowCardProps> = ({
  children,
  className = "",
  glowColor = "blue",
  size = "md",
  width,
  height,
  customSize = false
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const colorConfig = glowColorMap[glowColor] || glowColorMap.blue;

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mouse-x", `${x}px`);
      card.style.setProperty("--mouse-y", `${y}px`);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  const sizeClasses = customSize ? "" : sizeMap[size] || sizeMap.md;

  const styleOverrides: React.CSSProperties = {
    ...(width !== undefined ? { width: typeof width === "number" ? `${width}px` : width } : {}),
    ...(height !== undefined ? { height: typeof height === "number" ? `${height}px` : height } : {})
  };

  return (
    <>
      <style>{`
        .spotlight-card-root {
          position: relative;
          border-radius: 16px;
          background: var(--surface, #ffffff);
          border: 1px solid var(--border, #e3e6ea);
          box-shadow: 0 4px 20px rgba(16, 24, 40, 0.06);
          overflow: hidden;
          touch-action: pan-y;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1),
                      box-shadow 0.25s ease,
                      border-color 0.25s ease;
        }

        .spotlight-card-root:hover {
          transform: translateY(-3px);
          box-shadow: 0 16px 36px rgba(16, 24, 40, 0.12);
        }

        /* Surface Spotlight Glow */
        .spotlight-card-root::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: radial-gradient(
            320px circle at var(--mouse-x, -500px) var(--mouse-y, -500px),
            var(--spotlight-bg),
            transparent 75%
          );
          pointer-events: none;
          opacity: 0.9;
          z-index: 1;
        }

        /* Border Spotlight Glow */
        .spotlight-card-root::after {
          content: "";
          position: absolute;
          inset: -1px;
          border-radius: inherit;
          padding: 1.5px;
          background: radial-gradient(
            240px circle at var(--mouse-x, -500px) var(--mouse-y, -500px),
            var(--spotlight-border),
            transparent 70%
          );
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          pointer-events: none;
          z-index: 2;
        }

        .spotlight-card-content {
          position: relative;
          z-index: 3;
          height: 100%;
          display: flex;
          flex-direction: column;
        }
      `}</style>

      <div
        ref={cardRef}
        className={`spotlight-card-root p-6 ${sizeClasses} ${className}`}
        style={
          {
            "--spotlight-bg": colorConfig.bgGlow,
            "--spotlight-border": colorConfig.borderGlow,
            ...styleOverrides
          } as React.CSSProperties
        }
      >
        <div className="spotlight-card-content">
          {children || (
            <div className="flex flex-col justify-between h-full">
              <div>
                <span
                  className="inline-block text-xs font-mono font-semibold uppercase tracking-wider mb-2"
                  style={{ color: colorConfig.accentText }}
                >
                  Spotlight Card
                </span>
                <h4 className="text-lg font-bold text-slate-900 mb-2">Interactive Glow</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Move your cursor across this card to illuminate the dynamic radial spotlight beam and border.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span>Color: {glowColor}</span>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colorConfig.color }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export { GlowCard };
export default GlowCard;
