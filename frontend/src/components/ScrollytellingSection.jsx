import { useState, useEffect, useRef } from "react";
import { LayoutList, RefreshCw, Trophy, CheckCircle, ArrowUpRight, Sparkles } from "lucide-react";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon } from "./PlatformIcons";
import "../styles/scrollytelling.css";

const CHAPTERS = [
  {
    id: "step-1",
    index: "01",
    kicker: "01 / Scoring Model",
    title: "Points that reward difficulty, not just quantity",
    body: "Easy problems yield 1 pt, Medium 2 pts, and Hard 3 pts — so mastering complex algorithmic questions moves your rank significantly faster than spamming trivial one-liners.",
    metricTag: "Difficulty Weighted Scoring"
  },
  {
    id: "step-2",
    index: "02",
    kicker: "02 / The Sync Engine",
    title: "Synced automatically across all 4 major platforms",
    body: "Stats refresh continuously from LeetCode, Codeforces, HackerRank, and CodeChef on an automated background schedule. No scraping delays, no forms to fill — just code and let the engine sync.",
    metricTag: "Zero Manual Submissions"
  },
  {
    id: "step-3",
    index: "03",
    kicker: "03 / Campus Competition",
    title: "Filter by year, climb the campus podium",
    body: "First-years compete on an even playing field with first-years, while the campus-wide leaderboard crowns the overall champion. Share your verified public profile with recruiters and peers.",
    metricTag: "Live Dynamic Podium"
  }
];

export default function ScrollytellingSection() {
  const [activeStep, setActiveStep] = useState(0);
  const stepRefs = useRef([]);

  useEffect(() => {
    const observers = [];
    const elements = stepRefs.current.filter(Boolean);

    elements.forEach((el, index) => {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            // When milestone crosses middle of screen
            if (entry.isIntersecting) {
              setActiveStep(index);
            }
          });
        },
        {
          rootMargin: "-25% 0px -40% 0px",
          threshold: 0.1
        }
      );
      observer.observe(el);
      observers.push(observer);
    });

    return () => {
      observers.forEach((obs) => obs.disconnect());
    };
  }, []);

  const scrollToStep = (index) => {
    setActiveStep(index);
    const target = stepRefs.current[index];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <section className="container scrolly-container" id="how-it-works">
      <div className="scrolly-header">
        <div className="flag-heading">
          <h2>
            <strong>How Campus</strong> Code Works
          </h2>
        </div>
        <p style={{ color: "var(--text-secondary)", marginTop: 6, maxWidth: "60ch" }}>
          From your first code submission to the campus leaderboard podium — explore the automated pipeline step by step.
        </p>
      </div>

      <div className="scrolly-layout">
        {/* Left Driver Column: Story Milestones */}
        <div className="scrolly-track">
          {CHAPTERS.map((chap, i) => (
            <div
              key={chap.id}
              ref={(el) => (stepRefs.current[i] = el)}
              className={`scrolly-step ${activeStep === i ? "is-active" : ""}`}
              onClick={() => scrollToStep(i)}
            >
              <div className="scrolly-step-marker" />
              <div className="scrolly-step-kicker">
                {chap.kicker}
              </div>
              <h3 className="scrolly-step-title">{chap.title}</h3>
              <p className="scrolly-step-body">{chap.body}</p>
            </div>
          ))}
        </div>

        {/* Right Sticky Column: Interactive Living Stage */}
        <div className="scrolly-stage-wrapper">
          <div className="scrolly-stage">
            {/* Visual Panel 1: Difficulty Weighted Scoring */}
            {activeStep === 0 && (
              <div className="stage-panel">
                <div className="difficulty-meter-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      Points Matrix
                    </span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Difficulty Multipliers</span>
                  </div>

                  <div className="diff-row">
                    <span className="diff-badge" style={{ color: "var(--success)" }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--success)" }} />
                      Easy Problems
                    </span>
                    <span className="diff-pts" style={{ color: "var(--success)" }}>1 pt</span>
                  </div>

                  <div className="diff-row">
                    <span className="diff-badge" style={{ color: "var(--warning)" }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--warning)" }} />
                      Medium Problems
                    </span>
                    <span className="diff-pts" style={{ color: "var(--warning)" }}>2 pts</span>
                  </div>

                  <div className="diff-row is-highlighted">
                    <span className="diff-badge" style={{ color: "var(--danger)" }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--danger)" }} />
                      Hard Problems
                    </span>
                    <span className="diff-pts" style={{ color: "var(--danger)" }}>3 pts</span>
                  </div>

                  <div className="total-score-badge">
                    <div style={{ fontSize: 12, opacity: 0.9, textTransform: "uppercase", letterSpacing: "0.08em" }}>Calculated Score Example</div>
                    <div style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--font-mono)", marginTop: 2 }}>
                      12 Easy + 8 Med + 4 Hard = 40 pts
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Visual Panel 2: Multi-Platform Sync Hub */}
            {activeStep === 1 && (
              <div className="stage-panel">
                <div className="sync-engine-hub">
                  <div className="sync-core">
                    <RefreshCw size={36} className="sync-icon-pulse" />
                  </div>

                  <div className="sync-status-indicator">
                    <span className="status-dot-pulse" />
                    <span>Auto-Sync Background Daemon Active</span>
                  </div>

                  <div className="sync-satellites">
                    <div className="sat-pill">
                      <LeetCodeIcon size={18} />
                      <span>LeetCode</span>
                    </div>
                    <div className="sat-pill">
                      <CodeforcesIcon size={18} />
                      <span>Codeforces</span>
                    </div>
                    <div className="sat-pill">
                      <HackerRankIcon size={18} />
                      <span>HackerRank</span>
                    </div>
                    <div className="sat-pill">
                      <CodeChefIcon size={18} />
                      <span>CodeChef</span>
                    </div>
                  </div>

                  <div style={{ fontSize: 12.5, color: "var(--text-muted)", textAlign: "center" }}>
                    Refreshes stats periodically • Zero manual intervention required
                  </div>
                </div>
              </div>
            )}

            {/* Visual Panel 3: Live Podium Climb */}
            {activeStep === 2 && (
              <div className="stage-panel">
                <div className="podium-climb-card">
                  <div className="podium-banner-tag">
                    <Sparkles size={14} />
                    <span>Live Campus Rankings</span>
                  </div>

                  {/* Animated Podium Visual */}
                  <div className="podium-display">
                    {/* 2nd Place */}
                    <div className="podium-pillar pillar-2">
                      <div className="podium-avatar-climber" style={{ background: "var(--silver-strong)" }}>
                        RK
                      </div>
                      <span>#2</span>
                    </div>

                    {/* 1st Place */}
                    <div className="podium-pillar pillar-1">
                      <div className="podium-avatar-climber" style={{ background: "var(--gold-strong)", transform: "scale(1.15)" }}>
                        👑
                      </div>
                      <span>#1</span>
                    </div>

                    {/* 3rd Place */}
                    <div className="podium-pillar pillar-3">
                      <div className="podium-avatar-climber" style={{ background: "var(--bronze-strong)" }}>
                        AP
                      </div>
                      <span>#3</span>
                    </div>
                  </div>

                  <div style={{ textAlign: "center", marginTop: 4 }}>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>Compete by Graduation Year</div>
                    <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>
                      Year 1 · Year 2 · Year 3 · Year 4 · Campus Overall
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
