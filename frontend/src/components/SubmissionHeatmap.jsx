import { useMemo, useState, useRef, useEffect } from "react";
import { Flame, Calendar, Award, Zap } from "lucide-react";
import "../styles/heatmap.css";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateString(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatFullDate(dateStr) {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  } catch {
    return dateStr;
  }
}

export default function SubmissionHeatmap({ activityHistory = [], title = "Submission Activity" }) {
  const scrollRef = useRef(null);
  const cardRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  // Map of date -> activity
  const activityMap = useMemo(() => {
    const map = new Map();
    if (Array.isArray(activityHistory)) {
      activityHistory.forEach((item) => {
        if (item && item.date) {
          map.set(item.date, item);
        }
      });
    }
    return map;
  }, [activityHistory]);

  // Compute 53 weeks ending on the current week's Saturday
  const { calendarDays, monthLabels, totalWeeks, stats } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayStr = toDateString(today);

    // End on the coming Saturday of this week
    const dayOfWeek = today.getDay(); // 0 is Sunday, 6 is Saturday
    const daysUntilSaturday = 6 - dayOfWeek;
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + daysUntilSaturday);

    // 53 weeks total = 371 days
    const totalWeeks = 53;
    const totalDays = totalWeeks * 7;
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - (totalDays - 1));

    const calendarDays = [];
    const monthLabels = [];
    let lastMonth = -1;

    let activeDaysCount = 0;
    let totalPointsPeriod = 0;
    let totalSolvedPeriod = 0;

    for (let i = 0; i < totalDays; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const dateStr = toDateString(d);
      const col = Math.floor(i / 7);
      const row = i % 7;
      const isFuture = d > today;

      const act = activityMap.get(dateStr);
      const points = act ? Number(act.pointsGained) || 0 : 0;
      const solved = act ? Number(act.problemsSolved) || 0 : 0;

      if (!isFuture && points > 0) {
        activeDaysCount++;
        totalPointsPeriod += points;
        totalSolvedPeriod += solved;
      }

      // Check for month label placement on top row
      if (row === 0) {
        const month = d.getMonth();
        if (month !== lastMonth && col < totalWeeks - 1) {
          monthLabels.push({
            name: MONTH_NAMES[month],
            col
          });
          lastMonth = month;
        }
      }

      calendarDays.push({
        dateStr,
        col,
        row,
        points,
        solved,
        isFuture,
        isToday: dateStr === todayStr
      });
    }

    // Calculate streaks
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    // Streaks calculated from all past days up to today
    const pastDays = calendarDays.filter((c) => !c.isFuture);

    for (let i = 0; i < pastDays.length; i++) {
      if (pastDays[i].points > 0) {
        tempStreak++;
        if (tempStreak > longestStreak) {
          longestStreak = tempStreak;
        }
      } else {
        tempStreak = 0;
      }
    }

    // Current streak going backwards from today
    for (let i = pastDays.length - 1; i >= 0; i--) {
      const day = pastDays[i];
      if (i === pastDays.length - 1 && day.points === 0) {
        // Today has 0 points yet, check if yesterday was active
        continue;
      }
      if (day.points > 0) {
        currentStreak++;
      } else {
        break;
      }
    }

    return {
      calendarDays,
      monthLabels,
      totalWeeks,
      stats: {
        activeDays: activeDaysCount,
        totalPoints: totalPointsPeriod,
        totalSolved: totalSolvedPeriod,
        currentStreak,
        longestStreak
      }
    };
  }, [activityMap]);

  // Auto-scroll to the right (most recent days) on mount
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [totalWeeks]);

  const getCellLevel = (points, isFuture) => {
    if (isFuture) return "heatmap-future";
    if (!points || points <= 0) return "heatmap-l0";
    if (points <= 2) return "heatmap-l1";
    if (points <= 5) return "heatmap-l2";
    if (points <= 9) return "heatmap-l3";
    return "heatmap-l4";
  };

  const handleCellMouseEnter = (e, cell) => {
    if (cell.isFuture || !cardRef.current) return;
    const cardRect = cardRef.current.getBoundingClientRect();
    const cellRect = e.currentTarget.getBoundingClientRect();

    setTooltip({
      x: cellRect.left - cardRect.left + cellRect.width / 2,
      y: cellRect.top - cardRect.top,
      date: cell.dateStr,
      points: cell.points,
      solved: cell.solved,
      isToday: cell.isToday
    });
  };

  const cellSize = 11;
  const cellGap = 3.2;
  const leftPadding = 30;
  const topPadding = 20;
  const totalSvgWidth = leftPadding + totalWeeks * (cellSize + cellGap);
  const totalSvgHeight = topPadding + 7 * (cellSize + cellGap);

  return (
    <div className="card heatmap-card" ref={cardRef}>
      {/* Header */}
      <div className="heatmap-header">
        <div className="heatmap-title-wrap">
          <Calendar size={20} color="var(--accent)" />
          <div>
            <h3 className="heatmap-title">{title}</h3>
            <p className="heatmap-subtitle">Visualized from platform syncs & points progression</p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="heatmap-stats-strip">
          <div className="heatmap-stat-pill" title="Total active days with points gained">
            <Zap size={14} color="var(--accent)" />
            <span>Active:</span>
            <strong>{stats.activeDays} {stats.activeDays === 1 ? "day" : "days"}</strong>
          </div>
          <div className="heatmap-stat-pill" title="Current consecutive active days">
            <Flame size={14} color="var(--amber, #e08c1f)" />
            <span>Streak:</span>
            <strong>{stats.currentStreak} {stats.currentStreak === 1 ? "day" : "days"}</strong>
          </div>
          <div className="heatmap-stat-pill" title="Longest streak recorded">
            <Award size={14} color="var(--gold, #d4a017)" />
            <span>Best:</span>
            <strong>{stats.longestStreak} {stats.longestStreak === 1 ? "day" : "days"}</strong>
          </div>
        </div>
      </div>

      {/* Responsive scroll container */}
      <div className="heatmap-scroll-container" ref={scrollRef}>
        <svg
          className="heatmap-svg"
          width={totalSvgWidth}
          height={totalSvgHeight}
          role="img"
          aria-label="Submission Activity Heatmap"
        >
          {/* Month Labels */}
          {monthLabels.map((m, idx) => (
            <text
              key={`month-${idx}`}
              x={leftPadding + m.col * (cellSize + cellGap)}
              y={topPadding - 6}
              className="heatmap-label"
            >
              {m.name}
            </text>
          ))}

          {/* Weekday Labels (Mon, Wed, Fri) */}
          {[1, 3, 5].map((dayIdx) => (
            <text
              key={`day-${dayIdx}`}
              x={leftPadding - 8}
              y={topPadding + dayIdx * (cellSize + cellGap) + cellSize - 2}
              textAnchor="end"
              className="heatmap-label"
            >
              {DAY_LABELS[dayIdx]}
            </text>
          ))}

          {/* Activity Cells */}
          {calendarDays.map((cell) => {
            const x = leftPadding + cell.col * (cellSize + cellGap);
            const y = topPadding + cell.row * (cellSize + cellGap);
            const levelClass = getCellLevel(cell.points, cell.isFuture);

            if (cell.isFuture) return null;

            return (
              <rect
                key={cell.dateStr}
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                rx={2.5}
                ry={2.5}
                className={`heatmap-cell ${levelClass}`}
                onMouseEnter={(e) => handleCellMouseEnter(e, cell)}
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })}
        </svg>
      </div>

      {/* Floating Tooltip */}
      {tooltip && (
        <div
          className="heatmap-tooltip-bubble"
          style={{
            left: tooltip.x,
            top: tooltip.y
          }}
        >
          {tooltip.points > 0 ? (
            <>
              <strong>+{tooltip.points} points</strong>
              {tooltip.solved > 0 ? ` (${tooltip.solved} solved)` : ""} on {formatFullDate(tooltip.date)}
            </>
          ) : (
            <>No activity on {formatFullDate(tooltip.date)}</>
          )}
          {tooltip.isToday && " (Today)"}
        </div>
      )}

      {/* Footer & Legend */}
      <div className="heatmap-footer">
        <span>
          {stats.totalPoints > 0
            ? `${stats.totalPoints} points gained across ${stats.activeDays} active ${stats.activeDays === 1 ? "day" : "days"} this year`
            : "Sync your coding handles to build your activity heatmap"}
        </span>

        <div className="heatmap-legend">
          <span>Less</span>
          <span className="heatmap-legend-cell heatmap-l0" title="0 points" />
          <span className="heatmap-legend-cell heatmap-l1" title="1-2 points" />
          <span className="heatmap-legend-cell heatmap-l2" title="3-5 points" />
          <span className="heatmap-legend-cell heatmap-l3" title="6-9 points" />
          <span className="heatmap-legend-cell heatmap-l4" title="10+ points" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
