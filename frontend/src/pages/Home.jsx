import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LazyMotion, domAnimation, m } from "motion/react";
import { ArrowRight, Trophy, ArrowsClockwise as RefreshCw, Users, ListBullets as LayoutList, Code } from "@phosphor-icons/react";
import Leaderboard from "../components/Leaderboard";
import Reveal from "../components/Reveal";
import AnimatedNumber from "../components/AnimatedNumber";
import CardDeal from "../components/ui/card-deal";
import IrisScroll from "../components/ui/iris-scroll";
import { useAuth } from "../context/AuthContext";
import { leaderboardApi } from "../lib/api";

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
  },
  {
    icon: Code,
    index: "04",
    title: "5 platforms, one unified score",
    body: "LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks combined into one live leaderboard for Silicon University.",
    badge: "LC · CF · HR · CC · GFG"
  }
];

const HOW_CARDS = FEATURES.map((feature) => {
  const Icon = feature.icon;
  return {
    label: `${feature.index} ${feature.title}: ${feature.body}`,
    content: (
      <div
        style={{
          height: "100%",
          width: "100%",
          background: "var(--deal-bg, var(--surface))",
          color: "var(--deal-ink, var(--text-primary))",
          border: "1px solid var(--border)",
          borderRadius: "inherit",
          boxShadow: "var(--shadow-sm)",
          containerType: "size"
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            padding: "clamp(16px, 6cqw, 28px)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "clamp(12px, 3.2cqw, 14px)",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "var(--deal-mute, var(--accent))"
              }}
            >
              {feature.index}
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "clamp(30px, 8cqw, 38px)",
                height: "clamp(30px, 8cqw, 38px)",
                borderRadius: 10,
                border: "1px solid color-mix(in srgb, var(--deal-ink, var(--border)) 18%, transparent)",
                color: "var(--deal-ink, var(--accent))"
              }}
            >
              <Icon size={18} />
            </span>
          </div>

          <div>
            <h3
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(17px, 5.2cqw, 24px)",
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                margin: "0 0 clamp(6px, 2cqw, 10px)"
              }}
            >
              {feature.title}
            </h3>
            <p
              style={{
                fontSize: "clamp(12.5px, 3.3cqw, 14.5px)",
                lineHeight: 1.5,
                color: "var(--deal-mute, var(--text-secondary))",
                margin: 0
              }}
            >
              {feature.body}
            </p>
          </div>
        </div>
      </div>
    )
  };
});

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [howVisible, setHowVisible] = useState(false);
  const [campusArrived, setCampusArrived] = useState(false);
  const howRef = useRef(null);
  const yearParam = searchParams.get("year");
  const year = yearParam && ["1", "2", "3", "4", "5"].includes(yearParam) ? Number(yearParam) : null;

  useEffect(() => {
    const el = howRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setHowVisible(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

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
            <HeroPreview />
          </Reveal>
        </div>
      </section>

      <IrisScroll
        text="See where the whole campus stands."
        at={4}
        fill="var(--amber)"
        length={1.6}
        ground="transparent"
        ink="var(--text-primary)"
        weight={700}
        onArrivedChange={setCampusArrived}
      >
        <div className="iris-campus-wrap">
          <div className="container" style={{ width: "100%", marginBlock: "auto" }}>
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <LazyMotion features={domAnimation}>
                <h2
                  className="iris-campus-heading"
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "clamp(1.75rem, 4.2vw, 2.85rem)",
                    fontWeight: 900,
                    lineHeight: 1.02,
                    letterSpacing: "-0.02em",
                    textTransform: "uppercase",
                    margin: "0 0 8px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.04em",
                    color: "#ffffff"
                  }}
                >
                  <m.span
                    style={{ display: "inline-block", color: "rgba(255, 255, 255, 0.86)" }}
                    initial={{ clipPath: "inset(0 100% 0 0)" }}
                    animate={campusArrived ? { clipPath: "inset(0 0% 0 0)" } : { clipPath: "inset(0 100% 0 0)" }}
                    transition={
                      campusArrived
                        ? { duration: 1.4, delay: 0.15, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.2, delay: 0 }
                    }
                  >
                    Campus
                  </m.span>
                  <m.span
                    style={{ display: "inline-block", color: "#ffffff" }}
                    initial={{ clipPath: "inset(0 0 0 100%)" }}
                    animate={campusArrived ? { clipPath: "inset(0 0 0 0%)" } : { clipPath: "inset(0 0 0 100%)" }}
                    transition={
                      campusArrived
                        ? { duration: 1.4, delay: 0.4, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.2, delay: 0 }
                    }
                  >
                    Numbers
                  </m.span>
                </h2>
              </LazyMotion>
              <p style={{ margin: "0 auto", color: "rgba(255, 255, 255, 0.92)", maxWidth: "60ch" }}>
                A live snapshot of where the whole campus stands right now.
              </p>
            </div>
            <LiveNumbers />
            <div className="contrast-section" style={{ marginTop: 18 }}>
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
          </div>
        </div>
      </IrisScroll>

      <div id="how-it-works" ref={howRef}>
        <CardDeal
          cards={HOW_CARDS}
          columns={2}
          aspect={0.56}
          radius={20}
          length={2.6}
          tint="var(--accent)"
          tintInk="#ffffff"
          curl={100}
        >
          <div
            className="container"
            style={{
              position: "relative",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none"
            }}
          >
            <div
              style={{
                textAlign: "center",
                opacity: "clamp(0, 1 - (var(--p) - 0.06) * 6, 1)",
                translate: "0 calc(clamp(0, var(--p) - 0.06, 0.16) * -32svh)",
                filter: "blur(calc(clamp(0, var(--p) - 0.06, 0.16) * 24px))"
              }}
            >
              <LazyMotion features={domAnimation}>
                <h2
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "clamp(2rem, 5.5vw, 4rem)",
                    fontWeight: 900,
                    lineHeight: 1.04,
                    letterSpacing: "-0.02em",
                    textTransform: "uppercase",
                    margin: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.06em"
                  }}
                >
                  <m.span
                    style={{ display: "inline-block", color: "var(--accent)" }}
                    initial={{ clipPath: "inset(0 100% 0 0)" }}
                    animate={howVisible ? { clipPath: "inset(0 0% 0 0)" } : { clipPath: "inset(0 100% 0 0)" }}
                    transition={
                      howVisible
                        ? { duration: 1.4, delay: 0.15, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.2, delay: 0 }
                    }
                  >
                    How Campus
                  </m.span>
                  <m.span
                    style={{ display: "inline-block", color: "var(--text-primary)" }}
                    initial={{ clipPath: "inset(0 0 0 100%)" }}
                    animate={howVisible ? { clipPath: "inset(0 0 0 0%)" } : { clipPath: "inset(0 0 0 100%)" }}
                    transition={
                      howVisible
                        ? { duration: 1.4, delay: 0.4, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0.2, delay: 0 }
                    }
                  >
                    Code Works
                  </m.span>
                </h2>
              </LazyMotion>
            </div>
          </div>
        </CardDeal>
      </div>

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

        <Leaderboard year={year} />
      </section>
    </>
  );
}
