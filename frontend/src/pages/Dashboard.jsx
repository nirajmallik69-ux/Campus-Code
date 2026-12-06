import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trophy, Users, Lightning as Zap, ListChecks, ArrowsClockwise as RefreshCw, Globe as Globe2, Trash as Trash2, Warning as AlertTriangle, Question as HelpCircle, Shield, Envelope as Mail } from "@phosphor-icons/react";
import { studentApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import Avatar from "../components/Avatar";
import StatCard from "../components/StatCard";
import AnimatedNumber from "../components/AnimatedNumber";
import Reveal from "../components/Reveal";
import CampusLoader from "../components/CampusLoader";
import { StatCardSkeleton, SkeletonBlock } from "../components/LoadingSkeleton";
import { ErrorState } from "../components/EmptyState";
import { formatNumber, formatOrdinalRank, formatRelativeTime, friendlyErrorMessage } from "../lib/utils";
import Button from "../components/Button";
import Modal, { ConfirmDialog } from "../components/Modal";
import AnimatedCryingEmoji from "../components/AnimatedCryingEmoji";
import { useToast } from "../context/ToastContext";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";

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
  const [activePlatform, setActivePlatform] = useState("leetcode");
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [adminsModalOpen, setAdminsModalOpen] = useState(false);
  const [adminsList, setAdminsList] = useState(null);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState(null);

  const loadAdmins = useCallback(async () => {
    setAdminsLoading(true);
    setAdminsError(null);
    try {
      const res = await studentApi.getAdmins();
      setAdminsList(res.admins || []);
    } catch (err) {
      setAdminsError(friendlyErrorMessage(err, "Unable to load administrators right now."));
    } finally {
      setAdminsLoading(false);
    }
  }, []);

  const handleOpenAdmins = () => {
    setAdminsModalOpen(true);
    if (!adminsList) {
      loadAdmins();
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount();
      toast.success("Your account and all associated data have been permanently deleted.");
      setDeleteOpen(false);
      navigate("/");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to delete account. Please try again."));
      setIsDeleting(false);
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
      } else if (!result?.leetcode && !result?.codeforces && !result?.hackerrank && !result?.codechef && result?.geeksforgeeks) {
        setActivePlatform("geeksforgeeks");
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
      <div className="page container" style={{ maxWidth: 860, margin: "0 auto", paddingTop: 40 }}>
        <CampusLoader message="Loading your dashboard..." minHeight={340} />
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

  const { user, leetcode, codeforces, hackerrank, codechef, geeksforgeeks, ranking } = data;
  const totalSolved = data.totalSolved != null ? data.totalSolved : (leetcode?.totalSolved || 0);
  const totalPoints = data.totalPoints ?? data.points ?? leetcode?.points ?? 0;

  const platforms = [
    leetcode && { id: "leetcode", label: "LeetCode", icon: <LeetCodeIcon size={14} />, stats: leetcode },
    codeforces && { id: "codeforces", label: "Codeforces", icon: <CodeforcesIcon size={14} />, stats: codeforces },
    hackerrank && { id: "hackerrank", label: "HackerRank", icon: <HackerRankIcon size={14} />, stats: hackerrank },
    codechef && { id: "codechef", label: "CodeChef", icon: <CodeChefIcon size={14} />, stats: codechef },
    geeksforgeeks && { id: "geeksforgeeks", label: "GeeksforGeeks", icon: <GeeksforGeeksIcon size={14} />, stats: geeksforgeeks }
  ].filter(Boolean);

  const currentPlatform = platforms.find((p) => p.id === activePlatform) || platforms[0];
  const pStats = currentPlatform?.stats;
  const pTotal = pStats?.totalSolved || 0;
  const pEasy = pStats?.easySolved || 0;
  const pMedium = pStats?.mediumSolved || 0;
  const pHard = pStats?.hardSolved || 0;
  const pct = (n) => (pTotal > 0 ? Math.round((n / pTotal) * 100) : 0);
  const lastSyncTime = leetcode?.lastUpdated || codeforces?.lastUpdated || hackerrank?.lastUpdated || codechef?.lastUpdated || geeksforgeeks?.lastUpdated;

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
          <StatCard icon={Users} label={user?.year ? (Number(user.year) === 5 ? "IMCA Final Batch Rank" : `Year ${user.year} Batch Rank`) : "Batch Rank"} value={formatOrdinalRank(ranking?.yearRank)} accent="var(--violet)" />
          <StatCard icon={Zap} label="Campus Points" value={formatNumber(totalPoints)} accent="var(--accent)" />
          <StatCard icon={ListChecks} label="Total Solved" value={formatNumber(totalSolved)} accent="var(--success)" />
        </div>
      </Reveal>

      {data.syncFailures && data.syncFailures.length > 0 && (
        <Reveal delay={80}>
          <div
            style={{
              background: "rgba(239, 68, 68, 0.08)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              borderRadius: 10,
              padding: "14px 18px",
              marginTop: 18,
              display: "flex",
              flexDirection: "column",
              gap: 8
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--danger)", fontWeight: 600, fontSize: 14 }}>
              <AlertTriangle size={16} /> Sync Error Detected
            </div>
            {data.syncFailures.map((f, i) => (
              <div key={i} style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                • <strong>{f.platformLabel || f.platform}</strong> handle <code className="mono" style={{ color: "var(--danger)" }}>@{f.username}</code> could not be synced: {f.error}. Please check and update your handle in your <Link to="/profile" style={{ color: "var(--primary)", textDecoration: "underline", fontWeight: 600 }}>Profile Settings</Link>.
              </div>
            ))}
          </div>
        </Reveal>
      )}

      <Reveal delay={120}>
        <div className="dashboard-grid">
          <div className="card card-padded">
            <div className="dashboard-platform-header">
              {platforms.length > 1 ? (
                <div className="dashboard-platform-tabs">
                  {platforms.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePlatform(p.id)}
                      className={`dashboard-platform-btn ${activePlatform === p.id ? "active" : ""}`}
                    >
                      <span className="platform-icon">{p.icon}</span>
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <h2 style={{ fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ display: "inline-flex", alignItems: "center" }}>{currentPlatform?.icon || <LeetCodeIcon size={18} />}</span> {currentPlatform?.label || "LeetCode"} Statistics
                </h2>
              )}

              {activePlatform === "leetcode" && leetcode?.leetcodeRank != null && (
                <span className="badge platform-rank-badge">
                  <Globe2 size={12} /> Global Rank #{formatNumber(leetcode.leetcodeRank)}
                </span>
              )}
              {activePlatform === "codeforces" && codeforces?.rating != null && (
                <span className="badge platform-rank-badge">
                  Rating: {codeforces.rating} {codeforces.rank ? `(${codeforces.rank})` : ""}
                </span>
              )}
              {activePlatform === "hackerrank" && (
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <span className="badge" style={{ fontSize: 11, background: "var(--surface-muted)", color: "var(--text-secondary)" }}>
                    Easy: 1 pt · Medium: 2 pts · Hard: 3 pts
                  </span>
                  {hackerrank?.ranking != null && (
                    <span className="badge platform-rank-badge">
                      Global Rank: #{formatNumber(hackerrank.ranking)}
                    </span>
                  )}
                </div>
              )}
              {activePlatform === "codechef" && (
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <span className="badge" style={{ fontSize: 11, background: "var(--surface-muted)", color: "var(--text-secondary)" }}>
                    Contest Rating &lt; 700: 1 pt / 10 solved · 700–1599: 1 pt / 4 solved · ≥ 1600: 1 pt / question
                  </span>
                  <span className="badge platform-rank-badge" style={{ fontWeight: 600 }}>
                    {codechef?.stars ? `${codechef.stars} · ` : ""}Profile Contest Rating: {codechef?.rating != null && Number(codechef.rating) > 0 ? formatNumber(codechef.rating) : "Unrated (< 700)"} {codechef?.globalRank ? `(Global #${formatNumber(codechef.globalRank)})` : ""}
                  </span>
                </div>
              )}
              {activePlatform === "geeksforgeeks" && (geeksforgeeks?.codingScore != null || geeksforgeeks?.instituteRank != null) && (
                <span className="badge platform-rank-badge">
                  Score: {geeksforgeeks.codingScore || 0} {geeksforgeeks.instituteRank ? `(College Rank #${formatNumber(geeksforgeeks.instituteRank)})` : ""}
                </span>
              )}
            </div>

            <div className="leetcode-stats-grid" style={{ gridTemplateColumns: activePlatform === "codechef" ? "repeat(3, 1fr)" : undefined }}>
              <div className="card solved-stat easy">
                <div className="solved-value">
                  <AnimatedNumber value={pEasy} />
                </div>
                <div className="solved-label">
                  {activePlatform === "codechef" ? "Easy (1 pt)" : activePlatform === "codeforces" ? "Easy (≤ 1200)" : "Easy (1 pt)"}
                </div>
                <ProgressBar targetPct={pct(pEasy)} color="var(--success)" />
              </div>
              <div className="card solved-stat medium">
                <div className="solved-value">
                  <AnimatedNumber value={pMedium} />
                </div>
                <div className="solved-label">
                  {activePlatform === "codechef" ? "Medium (2 pts)" : activePlatform === "codeforces" ? "Medium (1201-1699)" : "Medium (2 pts)"}
                </div>
                <ProgressBar targetPct={pct(pMedium)} color="var(--warning)" />
              </div>
              {activePlatform !== "codechef" && (
                <div className="card solved-stat hard">
                  <div className="solved-value">
                    <AnimatedNumber value={pHard} />
                  </div>
                  <div className="solved-label">
                    {activePlatform === "codeforces" ? "Hard (≥ 1700)" : "Hard (3 pts)"}
                  </div>
                  <ProgressBar targetPct={pct(pHard)} color="var(--danger)" />
                </div>
              )}
              <div className="card solved-stat total">
                <div className="solved-value">
                  <AnimatedNumber value={pTotal} />
                </div>
                <div className="solved-label">Total Solved</div>
                <ProgressBar targetPct={100} color="var(--accent)" />
              </div>
            </div>
          </div>

          <div className="card sync-panel">
            <RefreshCw size={28} color="var(--accent)" className="sync-icon-pulse" />
            <div>
              <h2 style={{ fontSize: 17, marginBottom: 4 }}>Auto-Sync</h2>
              <p className="sync-last">Last synced {formatRelativeTime(lastSyncTime)}</p>
            </div>
            <p className="field-hint" style={{ margin: 0 }}>
              Your stats and campus rankings sync automatically every 2 hours in the background.
            </p>
            <span
              className="badge"
              style={{
                fontSize: 11.5,
                padding: "4px 10px",
                background: "rgba(16, 185, 129, 0.12)",
                color: "#10b981",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                display: "inline-flex",
                alignItems: "center",
                gap: 6
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981" }} />
              Active
            </span>
          </div>
        </div>
      </Reveal>

      <Reveal delay={170}>
        <div
          className="card card-padded scoring-guide-card"
          style={{
            marginTop: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
            background: "var(--surface-muted)",
            borderColor: "var(--border-subtle)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, maxWidth: 640 }}>
            <HelpCircle size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
              Not Sure How the Points System Works? Check Out the{" "}
              <Link to="/about" style={{ color: "var(--accent)", fontWeight: 600, textDecoration: "underline" }}>
                About Page
              </Link>{" "}
              and Get the answer.
            </span>
          </div>
          <Link
            to="/about"
            className="btn btn-secondary btn-sm"
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
          >
            View Scoring Guide
          </Link>
        </div>
      </Reveal>

      <Reveal delay={175}>
        <div
          className="card card-padded contact-admin-card"
          style={{
            marginTop: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
            background: "var(--surface)",
            border: "1px solid var(--border)"
          }}
        >
          <div style={{ maxWidth: 640 }}>
            <strong style={{ fontSize: 15, display: "block", color: "var(--text-primary)" }}>
              Having queries or issues?
            </strong>
            <p className="text-secondary" style={{ fontSize: 13.5, marginTop: 4, lineHeight: 1.5 }}>
              Don't worry, we've got your back. Contact an admin.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleOpenAdmins}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
          >
            <Shield size={14} />
            <span>Admins</span>
          </Button>
        </div>
      </Reveal>

      <Reveal delay={180}>
        <div className="card card-padded mt-lg danger-zone-card" style={{ borderColor: "rgba(193, 39, 45, 0.28)", marginTop: 24 }}>
          <div className="flex-between" style={{ flexWrap: "wrap", gap: 16 }}>
            <div style={{ maxWidth: 640 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--danger)" }}>
                <AlertTriangle size={18} />
                <strong style={{ fontSize: 16 }}>Danger Zone</strong>
              </div>
              <p className="text-secondary" style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.5 }}>
                Permanently delete your account. This will completely erase your profile, all connected platform statistics (LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks), your campus ranking, and delete your profile picture from Cloudinary. This action is irreversible.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              style={{ flexShrink: 0 }}
            >
              <Trash2 size={14} />
              <span>Delete Account</span>
            </Button>
          </div>
        </div>
      </Reveal>

      <Modal open={adminsModalOpen} onClose={() => setAdminsModalOpen(false)}>
        <div className="confirm-dialog-content" style={{ maxWidth: 540, width: "100%", textAlign: "left" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  background: "rgba(59, 130, 246, 0.15)",
                  color: "var(--primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }}
              >
                <Shield size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 18 }}>Campus Code Admins</h3>
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                  Having queries or issues? Don't worry, we've got your back. Contact an admin.
                </p>
              </div>
            </div>
          </div>

          {adminsLoading ? (
            <div style={{ padding: "32px 0", textAlign: "center" }}>
              <span className="spinner" />
            </div>
          ) : adminsError ? (
            <p style={{ color: "var(--danger)", fontSize: 13 }}>{adminsError}</p>
          ) : (
            <div
              style={{
                maxHeight: "285px",
                overflowY: "auto",
                overscrollBehavior: "contain",
                display: "flex",
                flexDirection: "column",
                gap: 10,
                margin: "12px 0 16px",
                paddingRight: 6
              }}
            >
              {(adminsList || []).map((admin) => (
                <div
                  key={admin.id || admin._id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    flexShrink: 0
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                    <Avatar src={admin.profilePicture} name={admin.name || admin.email} size={38} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", minWidth: 0 }}>
                        <span style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: "nowrap" }}>
                          {admin.name || "Administrator"}
                        </span>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                          <span
                            className="badge"
                            style={{
                              fontSize: 10,
                              padding: "1px 5px",
                              background: "rgba(59, 130, 246, 0.15)",
                              color: "var(--primary)",
                              fontWeight: 600,
                              lineHeight: "14px",
                              whiteSpace: "nowrap"
                            }}
                          >
                            Admin
                          </span>
                          {admin.year && (
                            <span
                              className="badge"
                              style={{
                                fontSize: 10,
                                padding: "1px 5px",
                                background: "rgba(168, 85, 247, 0.12)",
                                color: "#c084fc",
                                border: "1px solid rgba(168, 85, 247, 0.25)",
                                fontWeight: 600,
                                lineHeight: "14px",
                                whiteSpace: "nowrap"
                              }}
                            >
                              {Number(admin.year) === 5 ? "IMCA Final" : `Year ${admin.year}`}
                            </span>
                          )}
                        </div>
                      </div>
                      <a
                        href={`mailto:${admin.email}`}
                        className="text-secondary"
                        style={{
                          fontSize: 12,
                          display: "block",
                          marginTop: 2,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          textDecoration: "none"
                        }}
                        title={admin.email}
                      >
                        {admin.email}
                      </a>
                    </div>
                  </div>

                  <div style={{ flexShrink: 0, marginLeft: 6 }}>
                    {admin.whatsappNumber ? (
                      <a
                        href={`https://wa.me/${admin.whatsappNumber.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn"
                        style={{
                          background: "#25D366",
                          color: "#ffffff",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 36,
                          height: 36,
                          minWidth: 36,
                          padding: 0,
                          borderRadius: "50%",
                          boxShadow: "0 2px 8px rgba(37, 211, 102, 0.3)",
                          textDecoration: "none",
                          transition: "transform 0.15s ease, box-shadow 0.15s ease"
                        }}
                        title={`Contact ${admin.name || "Admin"} on WhatsApp`}
                        aria-label={`Contact ${admin.name || "Admin"} on WhatsApp`}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.888 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                        </svg>
                      </a>
                    ) : (
                      <a
                        href={`mailto:${admin.email}`}
                        className="btn btn-secondary"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 36,
                          height: 36,
                          minWidth: 36,
                          padding: 0,
                          borderRadius: "50%"
                        }}
                        title={`Email ${admin.name || "Admin"}`}
                        aria-label={`Email ${admin.name || "Admin"}`}
                      >
                        <Mail size={16} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="modal-actions" style={{ justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setAdminsModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        icon={<AnimatedCryingEmoji size={72} />}
        centered
        title="Delete Your Account Permanently?"
        description="Are you absolutely sure you want to delete your Campus Code account? This action cannot be undone. All your scores, ranking, stats across LeetCode, Codeforces, HackerRank, CodeChef, and GeeksforGeeks, active sessions, and profile picture on Cloudinary will be permanently removed."
        confirmLabel="Yes, Delete My Account"
        cancelLabel="Keep Account"
        danger
        loading={isDeleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => !isDeleting && setDeleteOpen(false)}
      />
    </div>
  );
}
