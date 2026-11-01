import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Trophy, Users, Globe2, ExternalLink, ListChecks, Code2, Award, Zap, ArrowLeft, Shield } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { studentApi } from "../lib/api";
import Avatar from "../components/Avatar";
import StatCard from "../components/StatCard";
import Reveal from "../components/Reveal";
import { ProfileCardSkeleton } from "../components/LoadingSkeleton";
import { ErrorState } from "../components/EmptyState";
import Button from "../components/Button";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";
import {
  formatNumber,
  formatOrdinalRank,
  leetcodeProfileUrl,
  codeforcesProfileUrl,
  hackerrankProfileUrl,
  codechefProfileUrl,
  geeksforgeeksProfileUrl,
  friendlyErrorMessage
} from "../lib/utils";

export default function PublicStudent() {
  const { sicId } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else if (isAdmin) {
      navigate("/admin");
    } else {
      navigate("/");
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await studentApi.publicProfile(sicId);
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.status === 404
              ? "This student profile doesn't exist."
              : friendlyErrorMessage(err, "Something went wrong while loading this profile.")
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [sicId]);

  if (loading) {
    return (
      <div className="page container" style={{ maxWidth: 860, margin: "0 auto" }}>
        <div style={{ marginBottom: 16 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleBack}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <ArrowLeft size={15} /> Back
          </button>
        </div>
        <ProfileCardSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page container" style={{ maxWidth: 860, margin: "0 auto" }}>
        <div style={{ marginBottom: 16 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleBack}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <ArrowLeft size={15} /> Back
          </button>
        </div>
        <ErrorState title="Profile not found" description={error} />
      </div>
    );
  }

  const {
    name,
    year,
    branch = data.user?.branch || "Computer Science and Engineering",
    leetcodeUsername,
    codeforcesUsername,
    hackerrankUsername,
    codechefUsername,
    geeksforgeeksUsername,
    profilePicture,
    ranking,
    totalPoints,
    totalSolved,
    leetcode,
    codeforces,
    hackerrank,
    codechef,
    geeksforgeeks
  } = data;

  const lcUrl = leetcodeProfileUrl(leetcodeUsername);
  const cfUrl = codeforcesProfileUrl(codeforcesUsername);
  const hrUrl = hackerrankProfileUrl(hackerrankUsername);
  const ccUrl = codechefProfileUrl(codechefUsername);
  const gfgUrl = geeksforgeeksProfileUrl(geeksforgeeksUsername);

  return (
    <div className="page container" style={{ maxWidth: 860, margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 16,
          flexWrap: "wrap"
        }}
      >
        <button
          className="btn btn-ghost btn-sm"
          style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          onClick={handleBack}
        >
          <ArrowLeft size={15} /> Back
        </button>

        {isAdmin && (
          <button
            className="btn btn-ghost btn-sm"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              color: "var(--primary)",
              fontWeight: 600
            }}
            onClick={() => navigate("/admin")}
          >
            <Shield size={14} /> Back to Admin
          </button>
        )}
      </div>

      <Reveal>
        <div className="card public-profile-hero">
          <Avatar src={profilePicture} name={name} size={72} />
          <h1 style={{ marginTop: 12 }}>{name}</h1>
          <p className="sic-tag">
            {sicId} · {Number(year) === 5 ? "IMCA Final" : `Year ${year}`} · {branch}
          </p>

          <div className="rank-badges" style={{ marginTop: 14 }}>
            <span className="badge badge-gold">
              <Trophy size={13} /> Campus Rank #{ranking?.campusRank || "—"} ({formatOrdinalRank(ranking?.campusRank)})
            </span>
            <span className="badge badge-accent">
              <Users size={13} /> Batch Rank #{ranking?.yearRank || "—"} (in {Number(year) === 5 ? "IMCA Final" : `Year ${year}`})
            </span>
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              justifyContent: "center",
              marginTop: 18
            }}
          >
            {lcUrl && (
              <Button as="a" href={lcUrl} target="_blank" rel="noreferrer" variant="secondary" size="sm">
                LeetCode <ExternalLink size={13} />
              </Button>
            )}
            {cfUrl && (
              <Button as="a" href={cfUrl} target="_blank" rel="noreferrer" variant="secondary" size="sm">
                Codeforces <ExternalLink size={13} />
              </Button>
            )}
            {hrUrl && (
              <Button as="a" href={hrUrl} target="_blank" rel="noreferrer" variant="secondary" size="sm">
                HackerRank <ExternalLink size={13} />
              </Button>
            )}
            {ccUrl && (
              <Button as="a" href={ccUrl} target="_blank" rel="noreferrer" variant="secondary" size="sm">
                CodeChef <ExternalLink size={13} />
              </Button>
            )}
            {gfgUrl && (
              <Button as="a" href={gfgUrl} target="_blank" rel="noreferrer" variant="secondary" size="sm">
                GeeksforGeeks <ExternalLink size={13} />
              </Button>
            )}
          </div>
        </div>
      </Reveal>

      {/* OVERALL CAMPUS STATS */}
      <Reveal delay={80}>
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 12, color: "var(--text-secondary)" }}>
            Overall Campus Performance
          </h3>
          <div className="public-stats-grid">
            <StatCard
              icon={Trophy}
              label="Campus Points"
              value={formatNumber(totalPoints || data.points)}
              accent="var(--gold)"
            />
            <StatCard
              icon={ListChecks}
              label="Total Solved"
              value={formatNumber(totalSolved)}
              accent="var(--accent)"
            />
            <StatCard
              icon={Award}
              label="Campus Rank"
              value={formatOrdinalRank(ranking?.campusRank)}
              accent="var(--gold)"
            />
            <StatCard
              icon={Users}
              label={Number(year) === 5 ? "IMCA Final Batch Rank" : `Year ${year} Batch Rank`}
              value={formatOrdinalRank(ranking?.yearRank)}
              accent="var(--accent)"
            />
          </div>
        </div>
      </Reveal>

      {/* PLATFORM CARDS */}
      <div style={{ marginTop: 32, display: "flex", flexDirection: "column", gap: 20 }}>
        {/* 1. LEETCODE CARD */}
        <Reveal delay={120}>
          <div className="card card-padded" style={{ borderLeft: "4px solid #FFA116" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <LeetCodeIcon size={24} />
                <div>
                  <h3 style={{ fontSize: 17, margin: 0 }}>LeetCode</h3>
                  {leetcodeUsername ? (
                    <span className="text-secondary" style={{ fontSize: 13 }}>
                      @{leetcodeUsername} {ranking?.leetcodeRank && `· Global #${formatNumber(ranking.leetcodeRank)}`}
                    </span>
                  ) : (
                    <span className="text-secondary" style={{ fontSize: 13 }}>Not linked yet</span>
                  )}
                </div>
              </div>
              {lcUrl && (
                <a href={lcUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>

            {leetcode ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Total Solved</div>
                  <strong style={{ fontSize: 18, color: "var(--text-primary)" }}>{formatNumber(leetcode.totalSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Easy</div>
                  <strong style={{ fontSize: 18, color: "var(--success)" }}>{formatNumber(leetcode.easySolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Medium</div>
                  <strong style={{ fontSize: 18, color: "var(--warning)" }}>{formatNumber(leetcode.mediumSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Hard</div>
                  <strong style={{ fontSize: 18, color: "var(--danger, #ef4444)" }}>{formatNumber(leetcode.hardSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Points</div>
                  <strong style={{ fontSize: 18, color: "var(--gold)" }}>{formatNumber(leetcode.points)}</strong>
                </div>
              </div>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
                This student has not linked a LeetCode profile.
              </p>
            )}
          </div>
        </Reveal>

        {/* 2. CODEFORCES CARD */}
        <Reveal delay={160}>
          <div className="card card-padded" style={{ borderLeft: "4px solid #318CE7" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CodeforcesIcon size={24} />
                <div>
                  <h3 style={{ fontSize: 17, margin: 0 }}>Codeforces</h3>
                  {codeforcesUsername ? (
                    <span className="text-secondary" style={{ fontSize: 13 }}>
                      @{codeforcesUsername}
                      {codeforces?.rating ? ` · Rating ${codeforces.rating} (${codeforces.rank})` : " · Unrated"}
                    </span>
                  ) : (
                    <span className="text-secondary" style={{ fontSize: 13 }}>Not linked yet</span>
                  )}
                </div>
              </div>
              {cfUrl && (
                <a href={cfUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>

            {codeforces ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Total Solved</div>
                  <strong style={{ fontSize: 18, color: "var(--text-primary)" }}>{formatNumber(codeforces.totalSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Easy (≤ 1200)</div>
                  <strong style={{ fontSize: 18, color: "var(--success)" }}>{formatNumber(codeforces.easySolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Medium (1201-1699)</div>
                  <strong style={{ fontSize: 18, color: "var(--warning)" }}>{formatNumber(codeforces.mediumSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Hard (≥ 1700)</div>
                  <strong style={{ fontSize: 18, color: "var(--danger, #ef4444)" }}>{formatNumber(codeforces.hardSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Points</div>
                  <strong style={{ fontSize: 18, color: "var(--gold)" }}>{formatNumber(codeforces.points)}</strong>
                </div>
              </div>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
                This student has not linked a Codeforces profile.
              </p>
            )}
          </div>
        </Reveal>

        {/* 3. HACKERRANK CARD */}
        <Reveal delay={200}>
          <div className="card card-padded" style={{ borderLeft: "4px solid #2EC866" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <HackerRankIcon size={24} />
                <div>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h3 style={{ fontSize: 17, margin: 0 }}>HackerRank</h3>
                    <span className="badge" style={{ fontSize: 11, background: "var(--surface-muted)", color: "var(--text-secondary)" }}>
                      Easy: 1 pt · Medium: 2 pts · Hard: 3 pts
                    </span>
                  </div>
                  {hackerrankUsername ? (
                    <span className="text-secondary" style={{ fontSize: 13 }}>
                      @{hackerrankUsername}
                      {hackerrank?.ranking ? ` · Global #${formatNumber(hackerrank.ranking)}` : ""}
                    </span>
                  ) : (
                    <span className="text-secondary" style={{ fontSize: 13 }}>Not linked yet</span>
                  )}
                </div>
              </div>
              {hrUrl && (
                <a href={hrUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>

            {hackerrank ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Total Solved</div>
                  <strong style={{ fontSize: 18, color: "var(--text-primary)" }}>{formatNumber(hackerrank.totalSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Easy (1 pt)</div>
                  <strong style={{ fontSize: 18, color: "var(--success)" }}>{formatNumber(hackerrank.easySolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Medium (2 pts)</div>
                  <strong style={{ fontSize: 18, color: "var(--warning)" }}>{formatNumber(hackerrank.mediumSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Hard (3 pts)</div>
                  <strong style={{ fontSize: 18, color: "var(--danger, #ef4444)" }}>{formatNumber(hackerrank.hardSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Points</div>
                  <strong style={{ fontSize: 18, color: "var(--gold)" }}>{formatNumber(hackerrank.points)}</strong>
                </div>
              </div>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
                This student has not linked a HackerRank profile.
              </p>
            )}
          </div>
        </Reveal>

        {/* 4. CODECHEF CARD */}
        <Reveal delay={240}>
          <div className="card card-padded" style={{ borderLeft: "4px solid #5B4638" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CodeChefIcon size={24} />
                <div>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h3 style={{ fontSize: 17, margin: 0 }}>CodeChef</h3>
                    <span className="badge" style={{ fontSize: 11, background: "var(--surface-muted)", color: "var(--text-secondary)" }}>
                      Contest Rating &lt; 700: 1 pt / 5 solved · 700–1599: 1 pt / 2 solved · ≥ 1600: 2 pts / question
                    </span>
                  </div>
                  {codechefUsername ? (
                    <span className="text-secondary" style={{ fontSize: 13 }}>
                      @{codechefUsername}
                      {codechef?.stars ? ` · ${codechef.stars}` : ""}
                      {codechef?.rating != null && Number(codechef.rating) > 0 ? ` · Profile Contest Rating: ${formatNumber(codechef.rating)}` : " · Profile Contest Rating: Unrated (< 700)"}
                      {codechef?.globalRank ? ` · Global #${formatNumber(codechef.globalRank)}` : ""}
                    </span>
                  ) : (
                    <span className="text-secondary" style={{ fontSize: 13 }}>Not linked yet</span>
                  )}
                </div>
              </div>
              {ccUrl && (
                <a href={ccUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>

            {codechef ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Total Solved</div>
                  <strong style={{ fontSize: 18, color: "var(--text-primary)" }}>{formatNumber(codechef.totalSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Easy (1 pt)</div>
                  <strong style={{ fontSize: 18, color: "var(--success)" }}>{formatNumber(codechef.easySolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Medium (2 pts)</div>
                  <strong style={{ fontSize: 18, color: "var(--warning)" }}>{formatNumber(codechef.mediumSolved)}</strong>
                </div>
                <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                  <div className="text-secondary" style={{ fontSize: 12 }}>Points</div>
                  <strong style={{ fontSize: 18, color: "var(--gold)" }}>{formatNumber(codechef.points)}</strong>
                </div>
              </div>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
                This student has not linked a CodeChef profile.
              </p>
            )}
          </div>
        </Reveal>

        {/* 5. GEEKSFORGEEKS CARD */}
        <Reveal delay={260}>
          <div className="card card-padded" style={{ borderLeft: "4px solid #2F8D46" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <GeeksforGeeksIcon size={24} />
                <div>
                  <h3 style={{ fontSize: 17, margin: 0 }}>GeeksforGeeks</h3>
                  {geeksforgeeksUsername ? (
                    <span className="text-secondary" style={{ fontSize: 13 }}>
                      @{geeksforgeeksUsername}
                      {geeksforgeeks?.codingScore != null ? ` · Score: ${geeksforgeeks.codingScore}` : ""}
                      {geeksforgeeks?.instituteRank ? ` · College Rank #${formatNumber(geeksforgeeks.instituteRank)}` : ""}
                    </span>
                  ) : (
                    <span className="text-secondary" style={{ fontSize: 13 }}>Not linked yet</span>
                  )}
                </div>
              </div>
              {gfgUrl && (
                <a href={gfgUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>

            {geeksforgeeks ? (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 12 }}>
                  <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 12 }}>Total Solved</div>
                    <strong style={{ fontSize: 18, color: "var(--text-primary)" }}>{formatNumber(geeksforgeeks.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 12 }}>Easy</div>
                    <strong style={{ fontSize: 18, color: "var(--success)" }}>{formatNumber(geeksforgeeks.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 12 }}>Medium</div>
                    <strong style={{ fontSize: 18, color: "var(--warning)" }}>{formatNumber(geeksforgeeks.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 12 }}>Hard</div>
                    <strong style={{ fontSize: 18, color: "var(--danger, #ef4444)" }}>{formatNumber(geeksforgeeks.hardSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "12px 14px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 12 }}>Points</div>
                    <strong style={{ fontSize: 18, color: "var(--gold)" }}>{formatNumber(geeksforgeeks.points)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
                This student has not linked a GeeksforGeeks profile.
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
