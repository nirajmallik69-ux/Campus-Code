import AnimatedNumber from "./AnimatedNumber";

export default function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="card stat-card">
      {Icon && (
        <div className="stat-icon" style={accent ? { color: accent } : undefined}>
          <Icon size={19} />
        </div>
      )}
      <div className="stat-value">
        <AnimatedNumber value={value} />
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
