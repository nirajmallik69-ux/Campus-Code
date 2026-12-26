import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Trophy, ArrowsClockwise as RefreshCw, Users, ListBullets as LayoutList } from "@phosphor-icons/react";
import Leaderboard from "../components/Leaderboard";
import Reveal from "../components/Reveal";
import AnimatedNumber from "../components/AnimatedNumber";
import { useAuth } from "../context/AuthContext";
import { leaderboardApi } from "../lib/api";
import useLeaderboardUpdates from "../lib/useLeaderboardUpdates";
import RankMovement from "../components/RankMovement";

function HeroPreview({ summary, retry }) {
  const navigate = useNavigate();
  const failed = summary === null;
  const rows = summary?.leaderboard?.slice(0, 3) ?? null;

  return (
    <div className="card card-glass hero-preview-card">
      <span className="preview-badge">
        <Trophy size={13} /> Campus Rankings
      </span>

      <div className="preview-label">
        <span>Campus leaders</span>
        <span>Top 3</span>
      </div>

      {rows === null && !failed && (
        <div style={{ padding: "16px 0", minHeight: 198 }}>
          <div className="skeleton" style={{ height: 34, marginBottom: 32 }} />
          <div className="skeleton" style={{ height: 34, marginBottom: 32 }} />
          <div className="skeleton" style={{ height: 34 }} />
        </div>
      )}

      {failed && (
        <div className="preview-empty" style={{ minHeight: 198, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>Retry rankings</button>
        </div>
      )}

      {rows && rows.length === 0 && (
        <div className="preview-empty" style={{ minHeight: 198, display: "flex", alignItems: "center", justifyContent: "center" }}>
          No rankings yet — be the first to sync your stats.
        </div>
      )}

      {rows &&
        rows.map((student, i) => (
          <div key={student.userId} className={`preview-row rank-${student.rank || i + 1}`} style={{ "--i": i }} onClick={() => navigate(`/student/${student.sicId}`)}>
            <span className="preview-rank">{String(student.rank || i + 1).padStart(2, "0")}</span>
            <div className="preview-info">
              <div className="preview-name">{student.name} <RankMovement change={student.rankChange} /></div>
            </div>
            <span className="preview-points">
              <AnimatedNumber value={student.totalPoints ?? student.points ?? student.leetcodePoints} /> pts
            </span>
          </div>
        ))}
    </div>
  );
}

function LiveNumbers({ summary, retry }) {
  if (summary === null) {
    return (
      <div className="numbers-strip" role="status">
        <span style={{ color: "white" }}>Campus numbers are unavailable.</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>Retry</button>
      </div>
    );
  }
  const top = summary?.leaderboard?.[0];
  const totalStudents = summary?.totalStudents ?? null;
  const topScore = summary ? top?.totalPoints ?? top?.points ?? top?.leetcodePoints ?? 0 : null;

  return (
    <div className="numbers-strip numbers-strip-2">
      <div className="numbers-strip-item">
        <div className="numbers-strip-value" style={{ color: "#ffffff" }}>
          {totalStudents === null ? (
            <div className="skeleton" style={{ width: 80, height: 44, margin: "0 auto", background: "rgba(255,255,255,0.25)", borderRadius: "var(--radius-md)" }} />
          ) : (
            <AnimatedNumber value={totalStudents} />
          )}
        </div>
        <div className="numbers-strip-label" style={{ color: "rgba(255,255,255,0.85)" }}>Students Ranked</div>
      </div>
      <div className="numbers-strip-item">
        <div className="numbers-strip-value" style={{ color: "#ffffff" }}>
          {topScore === null ? (
            <div className="skeleton" style={{ width: 80, height: 44, margin: "0 auto", background: "rgba(255,255,255,0.25)", borderRadius: "var(--radius-md)" }} />
          ) : (
            <AnimatedNumber value={topScore} />
          )}
        </div>
        <div className="numbers-strip-label" style={{ color: "rgba(255,255,255,0.85)" }}>Top Score</div>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    icon: LayoutList,
    index: "01",
    title: "Points that reward difficulty",
    body: "Most platforms award 1 point for Easy, 2 for Medium and 3 for Hard. CodeChef uses your contest rating and solve count. See About for the full rules.",
    visual: (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 260 }}>
        {[
          ["Easy", 1, "var(--success)"],
          ["Medium", 2, "var(--warning)"],
          ["Hard", 3, "var(--danger)"]
        ].map(([label, pts, color]) => (
          <div key={label} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px" }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{label}</span>
            <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color }}>{pts} pt{pts > 1 ? "s" : ""}</span>
          </div>
        ))}
      </div>
    )
  },
  {
    icon: RefreshCw,
    index: "02",
    title: "Synced automatically, not scraped live",
    body: "Stats refresh across all platforms on a set schedule, keeping rankings accurate without hitting third-party rate limits — nothing for students to configure.",
    visual: (
      <div className="card sync-panel" style={{ maxWidth: 280 }}>
        <RefreshCw size={26} color="var(--accent)" className="sync-icon-pulse" />
        <div>
          <strong style={{ fontSize: 15 }}>Auto-Sync</strong>
          <p className="sync-last" style={{ marginTop: 4 }}>Runs on a fixed schedule</p>
        </div>
      </div>
    )
  },
  {
    icon: Users,
    index: "03",
    title: "Campus, year, and public rankings",
    body: "Every student gets a shareable public profile with their solved counts, points, and rank — filterable by year, so first-years compete on a level field with first-years.",
    visual: (
      <div className="card" style={{ padding: 20, width: "100%", maxWidth: 280, display: "flex", alignItems: "center", gap: 14 }}>
        <div className="avatar" style={{ width: 52, height: 52, fontSize: 17 }}>ES</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Example Student</div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Year 2 · Public profile</div>
        </div>
      </div>
    )
  }
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [summary, setSummary] = useState();
  const refresh = useLeaderboardUpdates(summary?.revision);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setSummary(previous => previous === null ? undefined : previous);
    setAttempt(value => value + 1);
  };

  useEffect(() => {
    let active = true;
    let timer;
    function load() {
      leaderboardApi.campus({ refresh })
        .then(data => { if (active) setSummary(data); })
        .catch(() => {
          if (!active) return;
          setSummary(previous => previous ?? null);
          if (refresh) timer = setTimeout(load, 30000);
        });
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [attempt, refresh]);

  const yearParam = searchParams.get("year");
  const year = yearParam && ["1", "2", "3", "4", "5"].includes(yearParam) ? Number(yearParam) : null;

  const handleYearChange = (y) => {
    const next = new URLSearchParams(searchParams);
    if (y) {
      next.set("year", String(y));
    } else {
      next.delete("year");
    }
    next.delete("page");
    next.delete("q");
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Silicon University</span>
            <h1 className="hero-title">
              <span>Code.</span>
              <span>Compete.</span>
              <span style={{ color: "var(--accent)" }}>Climb.</span>
            </h1>
            <p className="hero-subtitle">
              Every registered student's competitive coding progress across LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks, tracked in one place and ranked
              campus-wide. Solve problems, sync your stats, and see exactly where you stand
              against everyone else on campus.
            </p>
            <div className="hero-actions">
              <a
                href="#leaderboard"
                className="btn btn-primary btn-lg"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("leaderboard")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                View Leaderboard <ArrowRight size={17} />
              </a>
              {!isAuthenticated && (
                <Link to="/auth" className="btn btn-secondary btn-lg">
                  Join Campus Code
                </Link>
              )}
            </div>
          </div>

          <Reveal delay={150}>
            <HeroPreview summary={summary} retry={retry} />
          </Reveal>
        </div>
      </section>

      <div className="container">
        <div className="diagonal-divider" />
      </div>

      <div className="diagonal-band">
        <div className="container">
          <div className="flag-heading">
            <h2>
              <strong>Campus</strong> Numbers
            </h2>
          </div>
          <p style={{ marginBottom: 32 }}>
            A live snapshot of where the whole campus stands right now.
          </p>
          <LiveNumbers summary={summary} retry={retry} />
        </div>
      </div>

      <section className="container" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <Reveal>
          <div className="contrast-section">
            <div className="contrast-panel is-problem">
              <div className="contrast-kicker">The old way</div>
              <h3>Progress scattered across disconnected coding profiles</h3>
              <p>
                No shared view of who's actually solving problems, no unified sense of where you stand
                against your classmates, and no single place to track effort across different coding judges.
              </p>
            </div>
            <div className="contrast-panel is-solution">
              <div className="contrast-kicker">With Campus Code</div>
              <h3>One live leaderboard, ranked campus-wide and by year</h3>
              <p>
                Every registered student's stats across LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks in one place, scored by
                difficulty — so effort is visible and rank is something worth checking back for.
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="container" style={{ paddingBottom: 40 }}>
        <Reveal>
          <div className="flag-heading">
            <h2>
              <strong>How Campus</strong> Code Works
            </h2>
          </div>
        </Reveal>

        {FEATURES.map((feature, i) => (
          <Reveal key={feature.index} as="div">
            <div className={`feature-row ${i % 2 === 1 ? "reverse" : ""}`}>
              <div className="feature-copy">
                <div className="feature-index">{feature.index}</div>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </div>
              <div className="feature-visual">{feature.visual}</div>
            </div>
          </Reveal>
        ))}
      </section>

      <section
        className="container"
        id="leaderboard"
        style={{ paddingTop: 24, paddingBottom: 80, scrollMarginTop: "calc(var(--nav-height) + 16px)" }}
      >
        <Reveal>
          <div className="flex-between" style={{ flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
            <div className="flag-heading">
              <h2>
                <strong>Campus</strong> Leaderboard
              </h2>
            </div>

            <div className="year-tabs" role="tablist" aria-label="Filter leaderboard by year">
              {[null, 1, 2, 3, 4, 5].map((y) => (
                <button
                  key={y ?? "all"}
                  role="tab"
                  aria-selected={year === y}
                  className={`year-tab ${year === y ? "active" : ""}`}
                  onClick={() => handleYearChange(y)}
                >
                  {y === null ? "All Years" : y === 5 ? "IMCA Final" : `Year ${y}`}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <Leaderboard year={year} attempt={attempt} refresh={refresh} onRetry={retry} />
      </section>
    </>
  );
}
