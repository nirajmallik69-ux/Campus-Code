import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Trophy, RefreshCw, Users, LayoutList, Sparkles } from "lucide-react";
import Leaderboard from "../components/Leaderboard";
import Reveal from "../components/Reveal";
import AnimatedNumber from "../components/AnimatedNumber";
import { useAuth } from "../context/AuthContext";
import { leaderboardApi } from "../lib/api";
import { GlowCard } from "@/components/ui/spotlight-card";

function HeroPreview() {
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    leaderboardApi
      .campus({ page: 1, limit: 3 })
      .then((data) => {
        if (!cancelled) setRows(data.leaderboard || []);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="card card-glass hero-preview-card">
      <span className="preview-badge">
        <Trophy size={13} /> Campus Rankings
      </span>

      <div className="preview-label">
        <span>This term's leaders</span>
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
          Couldn't load rankings — try again shortly.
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
              <div className="preview-name">{student.name}</div>
            </div>
            <span className="preview-points">
              <AnimatedNumber value={student.totalPoints ?? student.points ?? student.leetcodePoints} /> pts
            </span>
          </div>
        ))}
    </div>
  );
}

function LiveNumbers() {
  const [totalStudents, setTotalStudents] = useState(null);
  const [topScore, setTopScore] = useState(null);

  useEffect(() => {
    let cancelled = false;

    leaderboardApi
      .campus({ page: 1, limit: 1 })
      .then((data) => {
        if (cancelled) return;
        setTotalStudents(data.totalStudents ?? 0);
        setTopScore(data.leaderboard?.[0]?.totalPoints ?? data.leaderboard?.[0]?.points ?? data.leaderboard?.[0]?.leetcodePoints ?? 0);
      })
      .catch(() => {
        if (!cancelled) {
          setTotalStudents(0);
          setTopScore(0);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="numbers-strip numbers-strip-2">
      <div className="numbers-strip-item">
        <div className="numbers-strip-value" style={{ color: "#ffffff" }}>
          {totalStudents === null ? (
            <div className="skeleton" style={{ width: 80, height: 44, margin: "0 auto", background: "rgba(255,255,255,0.25)", borderRadius: "var(--radius-md)" }} />
          ) : (
            <AnimatedNumber value={totalStudents} replay={true} />
          )}
        </div>
        <div className="numbers-strip-label" style={{ color: "rgba(255,255,255,0.85)" }}>Students Ranked</div>
      </div>
      <div className="numbers-strip-item">
        <div className="numbers-strip-value" style={{ color: "#ffffff" }}>
          {topScore === null ? (
            <div className="skeleton" style={{ width: 80, height: 44, margin: "0 auto", background: "rgba(255,255,255,0.25)", borderRadius: "var(--radius-md)" }} />
          ) : (
            <AnimatedNumber value={topScore} replay={true} />
          )}
        </div>
        <div className="numbers-strip-label" style={{ color: "rgba(255,255,255,0.85)" }}>Top Score This Term</div>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    icon: LayoutList,
    index: "01",
    title: "Points that reward difficulty",
    body: "Easy problems are worth 1 point, Medium 2, and Hard 3 — so grinding harder problems actually moves your rank, not just padding a solved count.",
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
    body: "Stats refresh from LeetCode on a set schedule, so rankings stay accurate without hammering LeetCode's own servers — nothing for students to click.",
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
  const [year, setYear] = useState(null);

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
              Every registered student's LeetCode progress, tracked in one place and ranked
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
            <HeroPreview />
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
          <LiveNumbers />
        </div>
      </div>

      <section className="container" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <Reveal>
          <div className="contrast-section">
            <div className="contrast-panel is-problem">
              <div className="contrast-kicker">The old way</div>
              <h3>Progress scattered across everyone's own LeetCode profile</h3>
              <p>
                No shared view of who's actually solving problems, no sense of where you stand
                against your own classmates, and no reason to keep climbing once the habit fades.
              </p>
            </div>
            <div className="contrast-panel is-solution">
              <div className="contrast-kicker">With Campus Code</div>
              <h3>One live leaderboard, ranked campus-wide and by year</h3>
              <p>
                Every registered student's stats in one place, refreshed automatically, scored by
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

      <section className="container" style={{ paddingBottom: 64 }}>
        <Reveal>
          <div className="flag-heading" style={{ marginBottom: 12 }}>
            <h2>
              <strong>Interactive</strong> Spotlight Features
            </h2>
          </div>
          <p style={{ color: "var(--text-secondary)", marginBottom: 28, maxWidth: 640 }}>
            Hover or move your cursor across the cards below to see the dynamic radial spotlight beam and radiant perimeter glow.
          </p>
        </Reveal>

        <Reveal as="div">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 24
            }}
          >
            <GlowCard glowColor="blue" customSize className="p-6">
              <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", minHeight: 180 }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#0284c7" }}>
                    Automated Sync
                  </span>
                  <h3 style={{ fontSize: 19, fontWeight: 700, margin: "8px 0" }}>
                    LeetCode Integration
                  </h3>
                  <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    Real-time problem tracking with difficulty-weighted scoring. Easy=1pt, Medium=2pts, Hard=3pts.
                  </p>
                </div>
                <div style={{ paddingTop: 14, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Active Sync</span>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#00d2ff", boxShadow: "0 0 8px #00d2ff" }} />
                </div>
              </div>
            </GlowCard>

            <GlowCard glowColor="purple" customSize className="p-6">
              <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", minHeight: 180 }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#9333ea" }}>
                    Campus Rankings
                  </span>
                  <h3 style={{ fontSize: 19, fontWeight: 700, margin: "8px 0" }}>
                    Year-Wise Podiums
                  </h3>
                  <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    Fair competition split by batch. Compare progress directly with your classmates and year cohort.
                  </p>
                </div>
                <div style={{ paddingTop: 14, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Division Ranks</span>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#a855f7", boxShadow: "0 0 8px #a855f7" }} />
                </div>
              </div>
            </GlowCard>

            <GlowCard glowColor="orange" customSize className="p-6">
              <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", minHeight: 180 }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#ea580c" }}>
                    Student Profiles
                  </span>
                  <h3 style={{ fontSize: 19, fontWeight: 700, margin: "8px 0" }}>
                    Verified Portfolios
                  </h3>
                  <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    Public student profiles showing verified solve distribution, total score, and official SIC ID.
                  </p>
                </div>
                <div style={{ paddingTop: 14, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Verified Profile</span>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f97316", boxShadow: "0 0 8px #f97316" }} />
                </div>
              </div>
            </GlowCard>
          </div>
        </Reveal>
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
              {[null, 1, 2, 3, 4].map((y) => (
                <button
                  key={y ?? "all"}
                  role="tab"
                  aria-selected={year === y}
                  className={`year-tab ${year === y ? "active" : ""}`}
                  onClick={() => setYear(y)}
                >
                  {y ? `Year ${y}` : "All Years"}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <Leaderboard year={year} />
      </section>
    </>
  );
}
