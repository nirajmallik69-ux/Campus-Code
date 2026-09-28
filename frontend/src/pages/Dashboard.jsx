import { useCallback, useEffect, useState } from "react";
import { Trophy, Users, Zap, ListChecks, RefreshCw, Globe2 } from "lucide-react";
import { studentApi } from "../lib/api";
import StatCard from "../components/StatCard";
import AnimatedNumber from "../components/AnimatedNumber";
import Reveal from "../components/Reveal";
import { StatCardSkeleton, SkeletonBlock } from "../components/LoadingSkeleton";
import { ErrorState } from "../components/EmptyState";
import { formatNumber, formatOrdinalRank, formatRelativeTime, friendlyErrorMessage } from "../lib/utils";
import Button from "../components/Button";
import { useToast } from "../context/ToastContext";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon } from "../components/PlatformIcons";

function ProgressBar({ targetPct, color }) {
  // Starts at 0 and animates up to the real value just after mount,
  // instead of snapping straight to it - the .progress-bar-fill
  // width transition (global.css) does the actual animating here.
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setWidth(targetPct), 80);
    return () => clearTimeout(t);
  }, [targetPct]);

  return (
    <div className="progress-bar">
      <div className="progress-bar-fill" style={{ width: `${width}%`, background: color }} />
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const toast = useToast();
  const [isSyncing, setIsSyncing] = useState(false);
  const [activePlatform, setActivePlatform] = useState("leetcode");

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const result = await studentApi.sync();
      setData(result);
      toast.success("Stats successfully synced!");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Something went wrong while syncing your stats"));
    } finally {
      setIsSyncing(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await studentApi.me();
      setData(result);
      if (!result?.leetcode && result?.codeforces) {
        setActivePlatform("codeforces");
      } else if (!result?.leetcode && !result?.codeforces && result?.hackerrank) {
        setActivePlatform("hackerrank");
      } else if (!result?.leetcode && !result?.codeforces && !result?.hackerrank && result?.codechef) {
        setActivePlatform("codechef");
      }
    } catch (err) {
      setError(friendlyErrorMessage(err, "Something went wrong while loading your dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="page container">
        <SkeletonBlock width={260} height={30} style={{ marginBottom: 28 }} />
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page container">
        <ErrorState description={error} onRetry={load} />
      </div>
    );
  }

  const { user, leetcode, codeforces, hackerrank, codechef, ranking } = data;
  const totalSolved = data.totalSolved != null ? data.totalSolved : (leetcode?.totalSolved || 0);
  const totalPoints = data.totalPoints ?? data.points ?? leetcode?.points ?? 0;

  const platforms = [
    leetcode && { id: "leetcode", label: "LeetCode", icon: <LeetCodeIcon size={14} />, stats: leetcode },
    codeforces && { id: "codeforces", label: "Codeforces", icon: <CodeforcesIcon size={14} />, stats: codeforces },
    hackerrank && { id: "hackerrank", label: "HackerRank", icon: <HackerRankIcon size={14} />, stats: hackerrank },
    codechef && { id: "codechef", label: "CodeChef", icon: <CodeChefIcon size={14} />, stats: codechef }
  ].filter(Boolean);

  const currentPlatform = platforms.find((p) => p.id === activePlatform) || platforms[0];
  const pStats = currentPlatform?.stats;
  const pTotal = pStats?.totalSolved || 0;
  const pEasy = pStats?.easySolved || 0;
  const pMedium = pStats?.mediumSolved || 0;
  const pHard = pStats?.hardSolved || 0;
  const pct = (n) => (pTotal > 0 ? Math.round((n / pTotal) * 100) : 0);
  const lastSyncTime = leetcode?.lastUpdated || codeforces?.lastUpdated || hackerrank?.lastUpdated || codechef?.lastUpdated;

  return (
    <div className="page container">
      <Reveal>
        <div className="page-header">
          <span className="eyebrow">Dashboard</span>
          <h1>Welcome back, {user?.name?.split(" ")[0] || "coder"}</h1>
          <p>Here's how you're doing on Campus Code right now.</p>
        </div>
      </Reveal>

      <Reveal delay={60}>
        <div className="stat-grid">
          <StatCard icon={Trophy} label="Campus Rank" value={formatOrdinalRank(ranking?.campusRank)} accent="var(--gold)" />
          <StatCard icon={Users} label={user?.year ? `Year ${user.year} Batch Rank` : "Batch Rank"} value={formatOrdinalRank(ranking?.yearRank)} accent="var(--violet)" />
          <StatCard icon={Zap} label="Campus Points" value={formatNumber(totalPoints)} accent="var(--accent)" />
          <StatCard icon={ListChecks} label="Total Solved" value={formatNumber(totalSolved)} accent="var(--success)" />
        </div>
      </Reveal>

      <Reveal delay={120}>
        <div className="dashboard-grid">
          <div className="card card-padded">
            <div className="flex-between" style={{ flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              {platforms.length > 1 ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {platforms.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePlatform(p.id)}
                      className={`btn btn-sm ${activePlatform === p.id ? "btn-primary" : "btn-secondary"}`}
                      style={{
                        borderRadius: 9999,
                        padding: "5px 14px",
                        fontSize: 13,
                        fontWeight: activePlatform === p.id ? 600 : 400,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center" }}>{p.icon}</span> {p.label}
                    </button>
                  ))}
                </div>
              ) : (
                <h2 style={{ fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ display: "inline-flex", alignItems: "center" }}>{currentPlatform?.icon || <LeetCodeIcon size={18} />}</span> {currentPlatform?.label || "LeetCode"} Statistics
                </h2>
              )}

              {activePlatform === "leetcode" && leetcode?.leetcodeRank != null && (
                <span className="badge">
                  <Globe2 size={12} /> Global Rank #{formatNumber(leetcode.leetcodeRank)}
                </span>
              )}
              {activePlatform === "codeforces" && codeforces?.rating != null && (
                <span className="badge">
                  Rating: {codeforces.rating} {codeforces.rank ? `(${codeforces.rank})` : ""}
                </span>
              )}
              {activePlatform === "hackerrank" && hackerrank?.ranking != null && (
                <span className="badge">
                  Global Rank: #{formatNumber(hackerrank.ranking)}
                </span>
              )}
              {activePlatform === "codechef" && (codechef?.rating != null || codechef?.stars) && (
                <span className="badge">
                  {codechef.stars ? `${codechef.stars} ` : ""}Rating: {codechef.rating || "—"} {codechef.globalRank ? `(Global #${formatNumber(codechef.globalRank)})` : ""}
                </span>
              )}
            </div>

            <div className="leetcode-stats-grid">
              <div className="card solved-stat easy">
                <div className="solved-value">
                  <AnimatedNumber value={pEasy} />
                </div>
                <div className="solved-label">Easy</div>
                <ProgressBar targetPct={pct(pEasy)} color="var(--success)" />
              </div>
              <div className="card solved-stat medium">
                <div className="solved-value">
                  <AnimatedNumber value={pMedium} />
                </div>
                <div className="solved-label">Medium</div>
                <ProgressBar targetPct={pct(pMedium)} color="var(--warning)" />
              </div>
              <div className="card solved-stat hard">
                <div className="solved-value">
                  <AnimatedNumber value={pHard} />
                </div>
                <div className="solved-label">Hard</div>
                <ProgressBar targetPct={pct(pHard)} color="var(--danger)" />
              </div>
              <div className="card solved-stat total">
                <div className="solved-value">
                  <AnimatedNumber value={pTotal} />
                </div>
                <div className="solved-label">Total</div>
                <ProgressBar targetPct={100} color="var(--accent)" />
              </div>
            </div>
          </div>

          <div className="card sync-panel">
            <RefreshCw size={28} color="var(--accent)" className={isSyncing ? "spin" : "sync-icon-pulse"} />
            <div>
              <h2 style={{ fontSize: 17, marginBottom: 4 }}>Auto-Sync</h2>
              <p className="sync-last">Last synced {formatRelativeTime(lastSyncTime)}</p>
            </div>
            <p className="field-hint">
              Your stats sync automatically every 2 hours, or click below to pull your latest solves across all platforms right now.
            </p>
            <Button
              variant="primary"
              size="sm"
              loading={isSyncing}
              onClick={handleSync}
              style={{ marginTop: 4 }}
            >
              <RefreshCw size={14} className={isSyncing ? "spin" : ""} />
              <span>Sync</span>
            </Button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
