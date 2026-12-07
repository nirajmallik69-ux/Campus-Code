import { useNavigate } from "react-router-dom";
import { Crown, Medal, Trophy } from "@phosphor-icons/react";
import SpinRingStats from "./ui/spin-ring-stats";
import { formatNumber } from "../lib/utils";

const RANK_THEMES = [
  {
    detail: "meter",
    icon: Crown,
    tones: ["#eab308", "#d97706", "#b45309", "#78350f"],
    light: {
      angle: 168,
      glow: "linear-gradient(64deg, transparent 30%, rgba(255,255,255,0.22) 48%, transparent 64%)"
    },
    glow: "#d97706"
  },
  {
    detail: "meter",
    icon: Medal,
    tones: ["#94a3b8", "#64748b", "#475569", "#334155"],
    light: {
      angle: 205,
      glow: "linear-gradient(20deg, rgba(255,255,255,0.24) 0%, transparent 40%)"
    },
    glow: "#64748b"
  },
  {
    detail: "meter",
    icon: Medal,
    tones: ["#ea580c", "#c2410c", "#9a3412", "#7c2d12"],
    light: {
      angle: 180,
      glow: "linear-gradient(180deg, transparent 52%, rgba(255,237,213,0.26) 78%, transparent 100%)"
    },
    glow: "#c2410c"
  },
  {
    detail: "ticks",
    icon: Trophy,
    tones: ["#3b82f6", "#2563eb", "#1d4ed8", "#1e3a8a"],
    light: {
      angle: 145,
      glow: "linear-gradient(325deg, rgba(191,219,254,0.3) 0%, transparent 46%)"
    },
    glow: "#2563eb"
  },
  {
    detail: "dots",
    icon: Trophy,
    tones: ["#6366f1", "#4f46e5", "#4338ca", "#312e81"],
    light: {
      angle: 190,
      glow: "linear-gradient(232deg, transparent 18%, rgba(224,231,255,0.22) 34%, transparent 50%)"
    },
    glow: "#4f46e5"
  }
];

export default function Podium({ topFive, topThree }) {
  const navigate = useNavigate();
  const list = (topThree || topFive || []).slice(0, 3);

  if (list.length === 0) return null;

  const maxPts = list.reduce(
    (max, s) => Math.max(max, s.totalPoints ?? s.points ?? s.leetcodePoints ?? 0),
    0
  );

  const items = list.map((student, idx) => {
    const rank = student.rank || idx + 1;
    const theme = RANK_THEMES[idx] || RANK_THEMES[RANK_THEMES.length - 1];
    const pts = student.totalPoints ?? student.points ?? student.leetcodePoints ?? 0;
    const solved = student.totalSolved ?? 0;

    return {
      id: student.userId || student.sicId || String(rank),
      sicId: student.sicId,
      title: `#${rank} · ${student.name}`,
      subtitle: `${student.sicId} · ${Number(student.year) === 5 ? "IMCA Final" : `Year ${student.year}`}`,
      value: formatNumber(pts),
      unit: "pts",
      note: `${formatNumber(solved)} solved`,
      progress: maxPts > 0 ? Math.max(0.25, pts / maxPts) : 1,
      ...theme,
      detail: "meter"
    };
  });

  return (
    <SpinRingStats
      items={items}
      onFrontClick={(item) => {
        if (item.sicId) navigate(`/student/${item.sicId}`);
      }}
    />
  );
}
