import React from "react";

export default function CampusLoader({ message = "Loading leaderboard...", minHeight = 260 }) {
  return (
    <div
      className="campus-loader-wrapper card card-padded"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight,
        padding: "40px 20px",
        textAlign: "center",
        background: "var(--surface, #111827)",
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid var(--border-color, rgba(255, 255, 255, 0.08))"
      }}
    >
      <div style={{ position: "relative", display: "inline-block" }}>
        <img
          src="/campus-loader.png"
          alt="Campus Code Loading"
          className="campus-loader-img"
          style={{
            maxWidth: 240,
            width: "100%",
            height: "auto",
            display: "block",
            objectFit: "contain",
            animation: "campusPulse 1.6s ease-in-out infinite"
          }}
        />
      </div>

      <div
        className="campus-loader-bar"
        style={{
          width: 140,
          height: 3,
          background: "rgba(255, 255, 255, 0.08)",
          borderRadius: 9999,
          overflow: "hidden",
          marginTop: 18,
          position: "relative"
        }}
      >
        <div
          style={{
            width: "45%",
            height: "100%",
            background: "linear-gradient(90deg, #2563eb, #60a5fa, #2563eb)",
            borderRadius: 9999,
            animation: "campusLoadingBar 1.2s infinite ease-in-out"
          }}
        />
      </div>

      {message && (
        <span
          style={{
            marginTop: 14,
            fontSize: 13,
            color: "var(--text-muted, #9ca3af)",
            fontWeight: 500,
            letterSpacing: "0.02em"
          }}
        >
          {message}
        </span>
      )}
    </div>
  );
}
