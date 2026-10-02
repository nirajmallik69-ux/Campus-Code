import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import { GlowCard } from "@/components/ui/spotlight-card";

export default function SpotlightDemo() {
  return (
    <div className="container" style={{ padding: "48px 16px 80px", maxWidth: "1100px", margin: "0 auto" }}>
      <div style={{ marginBottom: "32px" }}>
        <Link
          to="/"
          className="btn btn-secondary btn-sm"
          style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
        >
          <ArrowLeft size={16} /> Back to Leaderboard
        </Link>
      </div>

      <div style={{ textAlign: "center", marginBottom: "48px" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "6px 14px",
            borderRadius: "999px",
            background: "rgba(20, 70, 143, 0.08)",
            border: "1px solid rgba(20, 70, 143, 0.2)",
            color: "var(--accent)",
            fontSize: "12px",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginBottom: "16px"
          }}
        >
          <Sparkles size={14} /> Spotlight Component
        </div>
        <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 700, margin: "0 0 12px 0" }}>
          Dynamic Spotlight Cards
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "16px", maxWidth: "560px", margin: "0 auto" }}>
          Move your cursor around each card to illuminate the dynamic radial spotlight beam and glowing electric perimeter.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "28px",
          justifyContent: "center"
        }}
      >
        <GlowCard glowColor="blue">
          <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#0284c7" }}>
                🟦 LeetCode Sync
              </span>
              <h3 style={{ fontSize: "20px", fontWeight: 700, marginTop: "8px", marginBottom: "8px" }}>
                Automated Sync
              </h3>
              <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                Real-time problem tracking with difficulty-weighted scoring. Easy=1pt, Medium=2pts, Hard=3pts.
              </p>
            </div>
            <div style={{ paddingTop: "16px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Active Sync</span>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#00d2ff", boxShadow: "0 0 8px #00d2ff" }} />
            </div>
          </div>
        </GlowCard>

        <GlowCard glowColor="purple">
          <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#9333ea" }}>
                🟪 Codeforces Elo
              </span>
              <h3 style={{ fontSize: "20px", fontWeight: 700, marginTop: "8px", marginBottom: "8px" }}>
                Rating Divisions
              </h3>
              <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                Classified by competitive contest tiers. Div 1, Div 2, and Div 3 problem points unified.
              </p>
            </div>
            <div style={{ paddingTop: "16px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Rating Tier</span>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#a855f7", boxShadow: "0 0 8px #a855f7" }} />
            </div>
          </div>
        </GlowCard>

        <GlowCard glowColor="orange">
          <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#ea580c" }}>
                🟧 Campus Podium
              </span>
              <h3 style={{ fontSize: "20px", fontWeight: 700, marginTop: "8px", marginBottom: "8px" }}>
                Institutional Ranks
              </h3>
              <p style={{ fontSize: "13.5px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                Campus-wide leaderboard ranking all students at Silicon University with verified handles.
              </p>
            </div>
            <div style={{ paddingTop: "16px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Campus Top 3</span>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#f97316", boxShadow: "0 0 8px #f97316" }} />
            </div>
          </div>
        </GlowCard>
      </div>
    </div>
  );
}
