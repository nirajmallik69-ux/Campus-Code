import "./RankMovement.css";

export default function RankMovement({ change }) {
  if (!Number.isInteger(change)) return null;
  const direction = change > 0 ? "up" : change < 0 ? "down" : "same";
  const amount = Math.abs(change);
  const text = change ? `${direction} ${amount} ${amount === 1 ? "place" : "places"}` : "unchanged";
  const label = `Rank ${text} since today’s first snapshot (IST)`;
  return (
    <span className={`rank-movement movement-${direction}`} role="img" aria-label={label} title={label}>
      {change === 0 ? "–" : `${change > 0 ? "↑" : "↓"}${amount}`}
    </span>
  );
}
