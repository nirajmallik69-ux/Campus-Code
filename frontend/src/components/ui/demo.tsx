"use client"

import React from "react";
import { SmokeCard } from "@/components/ui/smoke-card";
import { Sparkles } from "lucide-react";

function SmokeCardDemo() {
  return (
    <div
      className="flex flex-col items-center justify-center p-8 gap-3"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 20px",
        gap: "16px",
        minHeight: "75vh",
        background: "radial-gradient(ellipse at center top, #141824 0%, #08090d 100%)",
        borderRadius: "20px",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
        margin: "32px auto",
        maxWidth: "680px"
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 14px",
          borderRadius: "999px",
          background: "rgba(20, 70, 143, 0.25)",
          border: "1px solid rgba(30, 91, 176, 0.4)",
          color: "#93c5fd",
          fontSize: "12px",
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase"
        }}
      >
        <Sparkles size={14} /> Interactive Physics
      </div>

      <h1
        className="text-4xl font-mono text-white text-center font-bold tracking-tight"
        style={{
          fontSize: "clamp(26px, 4vw, 36px)",
          fontFamily: "var(--font-mono, monospace)",
          color: "#ffffff",
          textAlign: "center",
          fontWeight: 700,
          letterSpacing: "-0.02em",
          margin: 0
        }}
      >
        SMOKE EFFECT
      </h1>

      <p style={{ color: "rgba(255, 255, 255, 0.6)", fontSize: "14px", margin: 0, textAlign: "center" }}>
        Hover or drag your finger across the card to release rising smoke particles.
      </p>

      <div className="relative" style={{ position: "relative", marginTop: "12px" }}>
        <SmokeCard>
          <div style={{ textAlign: "center", padding: "24px", color: "#ffffff" }}>
            <div
              style={{
                fontSize: "12px",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "#60a5fa",
                marginBottom: "8px",
                fontWeight: 600
              }}
            >
              Campus Code
            </div>
            <h3 style={{ fontSize: "20px", fontWeight: 700, margin: "0 0 6px 0", color: "#f8fafc" }}>
              Dynamic Canvas
            </h3>
            <p style={{ fontSize: "12.5px", color: "rgba(255, 255, 255, 0.45)", margin: 0 }}>
              Particles disperse on movement
            </p>
          </div>
        </SmokeCard>
      </div>
    </div>
  );
}

export { SmokeCardDemo };
