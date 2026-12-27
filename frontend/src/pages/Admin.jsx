import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Users, CheckCircle as CheckCircle2, Stack as Layers, Clock, MagnifyingGlass as Search, ArrowsClockwise as RefreshCw, Eye, ClockCounterClockwise as History, Warning as AlertTriangle, ArrowSquareOut as ExternalLink, Phone, Envelope as Mail, Shield } from "@phosphor-icons/react";
import { adminApi } from "../lib/api";
import { useToast } from "../context/ToastContext";
import StatCard from "../components/StatCard";
import Avatar from "../components/Avatar";
import ContributorManager from "../components/ContributorManager";
import Button from "../components/Button";
import Modal, { ConfirmDialog } from "../components/Modal";
import { ErrorState } from "../components/EmptyState";
import { StatCardSkeleton } from "../components/LoadingSkeleton";
import CampusLoader from "../components/CampusLoader";
import { generatePagination } from "../components/Leaderboard";
import { formatNumber, formatDateTime, formatRelativeTime, friendlyErrorMessage } from "../lib/utils";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";

const PAGE_SIZE = 10;

const ACTION_LABELS = {
  hide_contributor: "Hid contributor from About",
  restore_contributor: "Restored contributor to About",
  edit_student: "Edited student account",
  delete_student: "Deleted student account",
  self_delete_account: "Deleted account (Self)",
  sync_all: "Ran Sync All Students",
  sync_failed: "Handle Sync Failed",
  manual_year_progression_trigger: "Manually ran year progression",
  year_promoted: "Auto-promoted to next year",
  year_graduated_deleted: "Auto-removed (graduated)",
  year_graduated: "Auto-removed (graduated)"
};

const getActorDisplayName = (entry) => {
  if (entry.actorType === "student" || entry.action === "self_delete_account") {
    return "Student";
  }
  if (entry.actorType === "system") {
    return "System";
  }

  const resolved =
    entry.adminName ||
    entry.actorId?.name ||
    entry.details?.adminName ||
    entry.details?.deletedBy ||
    (entry.actorName && !entry.actorName.includes("@") && entry.actorName !== "Admin" ? entry.actorName : null);

  if (resolved) {
    if (resolved.includes("@")) {
      const local = resolved.split("@")[0].replace(/[._-]/g, " ");
      return local
        .split(" ")
        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
        .join(" ");
    }
    return resolved;
  }

  const raw = entry.actorName || "Admin";
  // If an email was previously recorded, format the local part as a human name
  if (raw.includes("@")) {
    const local = raw.split("@")[0].replace(/[._-]/g, " ");
    return local
      .split(" ")
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
      .join(" ");
  }
  return raw;
};

function AuditLogPanel({ enabled }) {
  const latestRequest = useRef(0);
  const [entries, setEntries] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filterType, setFilterType] = useState("all"); // "all" | "deletions"
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (targetType = filterType, targetPage = 1, append = false) => {
    const request = ++latestRequest.current;
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await adminApi.auditLog({
        page: targetPage,
        limit: 20,
        type: targetType === "deletions" ? "deletions" : targetType === "sync_failures" ? "sync_failures" : ""
      });
      if (request !== latestRequest.current) return;
      setEntries((prev) => (append && prev ? [...prev, ...data.entries] : data.entries));
      setTotal(data.total || 0);
      setPage(targetPage);
    } catch (err) {
      if (request === latestRequest.current) setError(friendlyErrorMessage(err, "Unable to load activity logs."));
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [filterType]);

  useEffect(() => {
    if (enabled) load(filterType, 1, false);
  }, [enabled, filterType, load]);

  const handleFilterChange = (type) => {
    if (type === filterType) return;
    setFilterType(type);
    setEntries(null);
  };

  const handleLoadMore = () => {
    load(filterType, page + 1, true);
  };

  return (
    <div className="card card-padded" style={{ marginTop: 16 }}>
      <div className="flex-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
        <strong style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15 }}>
          <History size={16} /> Audit Logs &amp; Activity
          {total > 0 && <span className="text-secondary" style={{ fontSize: 13, fontWeight: "normal" }}>({total} total)</span>}
        </strong>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, maxWidth: "100%" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 4,
              background: "var(--badge-bg)",
              borderRadius: 8,
              padding: 3,
              maxWidth: "100%"
            }}
          >
            <button
              className={`btn btn-sm ${filterType === "all" ? "btn-primary" : "btn-ghost"}`}
              style={{
                fontSize: 12,
                padding: "4px 10px",
                height: "auto",
                textTransform: "none",
                letterSpacing: "normal",
                color: filterType === "all" ? "#ffffff" : "var(--text-secondary)",
                fontWeight: filterType === "all" ? 600 : 500,
                borderRadius: 6,
                flexShrink: 0
              }}
              onClick={() => handleFilterChange("all")}
            >
              All Activity
            </button>
            <button
              className={`btn btn-sm ${filterType === "deletions" ? "btn-primary" : "btn-ghost"}`}
              style={{
                fontSize: 12,
                padding: "4px 10px",
                height: "auto",
                textTransform: "none",
                letterSpacing: "normal",
                color: filterType === "deletions" ? "#ffffff" : "var(--danger)",
                fontWeight: filterType === "deletions" ? 600 : 500,
                borderRadius: 6,
                flexShrink: 0
              }}
              onClick={() => handleFilterChange("deletions")}
            >
              Deleted Students
            </button>
            <button
              className={`btn btn-sm ${filterType === "sync_failures" ? "btn-primary" : "btn-ghost"}`}
              style={{
                fontSize: 12,
                padding: "4px 10px",
                height: "auto",
                textTransform: "none",
                letterSpacing: "normal",
                color: filterType === "sync_failures" ? "#ffffff" : "#f59e0b",
                fontWeight: filterType === "sync_failures" ? 600 : 500,
                borderRadius: 6,
                flexShrink: 0
              }}
              onClick={() => handleFilterChange("sync_failures")}
            >
              Sync Failures
            </button>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            style={{
              fontSize: 12,
              padding: "4px 10px",
              height: "auto",
              textTransform: "none",
              letterSpacing: "normal"
            }}
            onClick={() => load(filterType, 1, false)}
            disabled={!enabled || loading}
          >
            <RefreshCw size={13} className={loading ? "spinner" : ""} /> Refresh
          </button>
        </div>
      </div>

      {error ? (
        <p className="text-secondary" style={{ fontSize: 13.5 }}>{error}</p>
      ) : entries === null || (loading && entries.length === 0) ? (
        <p className="text-secondary" style={{ fontSize: 13.5 }}>Loading...</p>
      ) : entries.length === 0 ? (
        <p className="text-secondary" style={{ fontSize: 13.5 }}>
          {filterType === "deletions"
            ? "No deleted student accounts recorded."
            : filterType === "sync_failures"
            ? "No sync failures recorded! All platform handles are healthy."
            : "No activity recorded yet."}
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            maxHeight: 340,
            overflowY: "auto",
            paddingRight: 6
          }}
        >
          {entries.map((entry) => {
            const actorName = getActorDisplayName(entry);
            const isDeletion =
              entry.action === "delete_student" ||
              entry.action === "self_delete_account" ||
              entry.action === "year_graduated_deleted" ||
              entry.action === "year_graduated";
            const isSyncFailure = entry.action === "sync_failed";
            const studentName = entry.details?.studentName || entry.details?.name || (isDeletion ? "Student" : null);
            const studentSic = entry.details?.studentSicId || entry.details?.sicId;
            const phone = entry.details?.studentPhone || entry.details?.phone || entry.details?.whatsappNumber;
            const email = entry.details?.studentEmail || entry.details?.email;
            const branch = entry.details?.studentBranch || entry.details?.branch || entry.details?.program;
            const year = entry.details?.studentYear || entry.details?.year || entry.details?.graduatedYear;
            const points = entry.details?.totalPoints;
            const rank = entry.details?.campusRank;

            return (
              <div
                key={entry._id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  paddingBottom: 12,
                  borderBottom: "1px solid var(--border)",
                  fontSize: 13.5
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <span
                      className="badge"
                      style={{
                        backgroundColor:
                          isSyncFailure
                            ? "rgba(245, 158, 11, 0.14)"
                            : entry.actorType === "student" || entry.action === "self_delete_account"
                            ? "rgba(239, 68, 68, 0.12)"
                            : entry.actorType === "system"
                            ? "var(--badge-bg)"
                            : "rgba(59, 130, 246, 0.12)",
                        color:
                          isSyncFailure
                            ? "#f59e0b"
                            : entry.actorType === "student" || entry.action === "self_delete_account"
                            ? "var(--danger)"
                            : entry.actorType === "system"
                            ? "var(--text-secondary)"
                            : "var(--primary)",
                        fontWeight: 600,
                        padding: "2px 8px"
                      }}
                    >
                      {entry.actorType === "admin"
                        ? `Admin: ${actorName}`
                        : isSyncFailure && entry.actorType === "system"
                        ? "Auto Sync"
                        : actorName}
                    </span>
                    <strong
                      style={{
                        color: isDeletion ? "var(--danger)" : isSyncFailure ? "#f59e0b" : "inherit",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5
                      }}
                    >
                      {isSyncFailure && <AlertTriangle size={13} style={{ color: "#f59e0b" }} />}
                      {ACTION_LABELS[entry.action] || entry.action}
                      {entry.details?.githubLogin && " @" + entry.details.githubLogin}
                    </strong>
                    {(studentName || studentSic) && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-primary)" }}>
                        —
                        <span style={{ fontWeight: 600 }}>{studentName || "Student"}</span>
                        {studentSic && <span className="text-secondary mono" style={{ fontSize: 12.5 }}>({studentSic})</span>}
                      </span>
                    )}
                  </div>
                  <span className="text-secondary" style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>

                {
                  // Contact and academic details card for deletion events
                }
                {isDeletion && (
                  <div
                    style={{
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid rgba(239, 68, 68, 0.2)",
                      borderRadius: 8,
                      padding: "10px 14px",
                      marginTop: 6,
                      fontSize: 12.5,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      wordBreak: "break-word"
                    }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
                      <div>
                        <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Deleted Student</span>
                        <strong style={{ color: "var(--text-primary)", fontSize: 13 }}>{studentName || "Student"}</strong>
                        {studentSic && <span className="mono text-secondary" style={{ marginLeft: 6 }}>({studentSic})</span>}
                      </div>

                      <div>
                        <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Phone / WhatsApp</span>
                        {phone ? (
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <a
                              href={`tel:${phone}`}
                              style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "underline" }}
                              title="Call student"
                            >
                              <Phone size={12} style={{ verticalAlign: "middle", marginRight: 4, color: "var(--emerald, #10b981)" }} />
                              {phone}
                            </a>
                            <a
                              href={`https://wa.me/${phone.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: "#25D366",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 2,
                                fontSize: 11.5,
                                fontWeight: 600,
                                textDecoration: "none",
                                background: "rgba(37, 211, 102, 0.12)",
                                border: "1px solid rgba(37, 211, 102, 0.3)",
                                padding: "2px 7px",
                                borderRadius: 4
                              }}
                              title="Chat on WhatsApp"
                            >
                              WhatsApp
                            </a>
                          </div>
                        ) : (
                          <span className="text-secondary" style={{ fontStyle: "italic", fontSize: 12 }}>
                            <Phone size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                            Not provided (or deleted prior to phone logging)
                          </span>
                        )}
                      </div>

                      {email && (
                        <div>
                          <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Email</span>
                          <a
                            href={`mailto:${email}`}
                            style={{ color: "var(--primary)", textDecoration: "underline", wordBreak: "break-all" }}
                          >
                            <Mail size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                            {email}
                          </a>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: 12,
                        paddingTop: 6,
                        borderTop: "1px dashed rgba(255, 255, 255, 0.08)",
                        color: "var(--text-secondary)",
                        fontSize: 12
                      }}
                    >
                      {branch && (
                        <span>
                          <strong>Branch:</strong> {branch}
                        </span>
                      )}
                      {year && (
                        <span>
                          <strong>Academic Year:</strong> Year {year}
                        </span>
                      )}
                      {points != null && <span><strong>Points:</strong> {points}</span>}
                      {rank != null && <span><strong>Rank:</strong> #{rank}</span>}
                      {entry.actorType === "admin" && (
                        <span style={{ color: "var(--primary)", fontWeight: 500, marginLeft: "auto" }}>
                          Deleted by Admin: {actorName}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {
                  // Sync Failure details card
                }
                {isSyncFailure && (
                  <div
                    style={{
                      background: "rgba(245, 158, 11, 0.04)",
                      border: "1px solid rgba(245, 158, 11, 0.25)",
                      borderRadius: 8,
                      padding: "10px 14px",
                      marginTop: 6,
                      fontSize: 12.5,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      wordBreak: "break-word"
                    }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                      <div>
                        <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Platform &amp; Handle</span>
                        <strong style={{ color: "var(--text-primary)", fontSize: 13 }}>
                          {entry.details?.platformLabel || entry.details?.platform || "Coding Platform"}
                        </strong>
                        <span className="mono" style={{ marginLeft: 6, color: "var(--primary)", fontWeight: 600 }}>
                          @{entry.details?.username || "unknown"}
                        </span>
                      </div>

                      <div>
                        <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Error / Reason</span>
                        <span style={{ color: "var(--danger)", fontWeight: 500, fontSize: 12.5 }}>
                          {entry.details?.error || "Profile does not exist or API error"}
                        </span>
                      </div>

                      {email && (
                        <div>
                          <span className="text-secondary" style={{ display: "block", fontSize: 11.5, marginBottom: 2 }}>Student Contact</span>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <a href={`mailto:${email}`} style={{ color: "var(--primary)", textDecoration: "underline" }}>
                              <Mail size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                              {email}
                            </a>
                            {phone && (
                              <a
                                href={`https://wa.me/${phone.replace(/[^0-9]/g, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  color: "#25D366",
                                  fontSize: 11.5,
                                  fontWeight: 600,
                                  textDecoration: "none",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 2
                                }}
                                title="WhatsApp student"
                              >
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        paddingTop: 6,
                        borderTop: "1px dashed rgba(245, 158, 11, 0.2)",
                        color: "var(--text-secondary)",
                        fontSize: 12
                      }}
                    >
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span>
                          <strong>Trigger:</strong> {entry.details?.syncType === "auto" ? "Scheduled Auto Sync" : "Manual Sync"}
                        </span>
                        {entry.details?.attemptsCount > 1 && (
                          <span className="badge" style={{ fontSize: 10.5, padding: "1px 6px", background: "rgba(245, 158, 11, 0.15)", color: "#f59e0b" }}>
                            {entry.details.attemptsCount} failed attempts
                          </span>
                        )}
                      </div>

                      {entry.targetId && (
                        <Link
                          to={`/admin/students/${entry.targetId}`}
                          className="btn btn-sm btn-ghost"
                          style={{
                            fontSize: 12,
                            padding: "3px 10px",
                            color: "var(--primary)",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4
                          }}
                        >
                          Fix Handle <ExternalLink size={12} />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {entries.length < total && (
            <div style={{ textAlign: "center", marginTop: 8 }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading more..." : `Load More (${total - entries.length} remaining)`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const toast = useToast();
  const navigate = useNavigate();

  const [overviewReady, setOverviewReady] = useState(false);
  const listRequest = useRef(0);
  const statsRequest = useRef(0);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(null);

  const [page, setPage] = useState(1);
  const [year, setYear] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [list, setList] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);

  const [syncingId, setSyncingId] = useState(null);
  const [syncAllOpen, setSyncAllOpen] = useState(false);
  const [syncAllRunning, setSyncAllRunning] = useState(false);
  const [syncFailures, setSyncFailures] = useState([]);
  const [syncFailuresOpen, setSyncFailuresOpen] = useState(false);

  const [adminsModalOpen, setAdminsModalOpen] = useState(false);
  const [adminsList, setAdminsList] = useState(null);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState(null);

  const openAdmins = async () => {
    setAdminsModalOpen(true);
    if (adminsLoading) return;
    setAdminsLoading(true);
    setAdminsError(null);
    try {
      const data = await adminApi.listAdmins();
      setAdminsList(data.admins || []);
    } catch (err) {
      setAdminsError(friendlyErrorMessage(err, "Unable to load administrators."));
    } finally {
      setAdminsLoading(false);
    }
  };

  const loadStats = useCallback(async () => {
    const request = ++statsRequest.current;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await adminApi.stats();
      if (request === statsRequest.current) setStats(data);
    } catch (err) {
      if (request === statsRequest.current) setStatsError(friendlyErrorMessage(err, "Unable to load admin statistics."));
    } finally {
      if (request === statsRequest.current) setStatsLoading(false);
    }
  }, []);

  const loadList = useCallback(async () => {
    const request = ++listRequest.current;
    setListLoading(true);
    setListError(null);
    try {
      const data = await adminApi.listStudents({ page, limit: PAGE_SIZE, search, year: year || undefined });
      if (request !== listRequest.current) return;
      setList(data);
      if (data.totalPages > 0 && page > data.totalPages) {
        setPage(1);
      }
    } catch (err) {
      if (request === listRequest.current) setListError(friendlyErrorMessage(err, "Unable to load the student list."));
    } finally {
      if (request === listRequest.current) {
        setListLoading(false);
        setOverviewReady(true);
      }
    }
  }, [page, search, year]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  // Give students a head start without blocking other panels on a slow list.
  useEffect(() => {
    if (overviewReady) {
      loadStats();
      return;
    }
    const timer = setTimeout(() => setOverviewReady(true), 350);
    return () => clearTimeout(timer);
  }, [overviewReady, loadStats]);

  // Debounce free-text search so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleSyncOne = async (id) => {
    setSyncingId(id);
    try {
      const res = await adminApi.syncStudent(id);
      const results = res.results || {};
      const platformEntries = [
        { name: "LeetCode", res: results.leetcode },
        { name: "Codeforces", res: results.codeforces },
        { name: "HackerRank", res: results.hackerrank },
        { name: "CodeChef", res: results.codechef },
        { name: "GeeksforGeeks", res: results.geeksforgeeks }
      ].filter((p) => p.res);

      const failed = platformEntries.filter((p) => p.res.status === "failed" || p.res.error);
      const synced = platformEntries.filter((p) => p.res.status === "synced");

      if (failed.length > 0) {
        const errors = failed.map((p) => `${p.name}: ${p.res.error || "failed"}`).join(" | ");
        if (synced.length > 0) {
          toast.error(`Partial sync — some platforms failed: ${errors}`);
        } else {
          toast.error(`Sync error: ${errors}`);
        }
      } else if (synced.length > 0) {
        toast.success("Student synced across linked platforms.");
      } else {
        toast.info("All linked platforms are already up to date.");
      }
      loadList();
      loadStats();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to sync this student right now."));
    } finally {
      setSyncingId(null);
    }
  };

  const handleSyncAll = async () => {
    setSyncAllRunning(true);
    try {
      const { summary, failures = [] } = await adminApi.syncAll(true);
      if (failures.length > 0) {
        setSyncFailures(failures);
        setSyncFailuresOpen(true);
        toast.error(
          `Sync completed with ${failures.length} failure(s) (${summary.synced} synced, ${summary.failed} failed)`
        );
      } else {
        setSyncFailures([]);
        toast.success(
          `Sync complete — ${summary.synced} synced, ${summary.skippedCached} cached, 0 failed`
        );
      }
      loadList();
      loadStats();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to run a full sync right now."));
    } finally {
      setSyncAllRunning(false);
      setSyncAllOpen(false);
    }
  };

  const byYearMap = Object.fromEntries((stats?.byYear || []).map((r) => [r.year, r.count]));

  return (
    <div className="page container">
      <div className="page-header flex-between" style={{ flexWrap: "wrap", gap: 16 }}>
        <div>
          <span className="eyebrow">Admin</span>
          <h1>Campus Code control room</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {syncFailures.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => setSyncFailuresOpen(true)}
              style={{ borderColor: "rgba(239, 68, 68, 0.4)", color: "var(--danger, #ef4444)" }}
            >
              <AlertTriangle size={16} /> Failures ({syncFailures.length})
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={openAdmins}
          >
            <Shield size={16} /> Admins {stats?.adminCount != null || adminsList ? `(${adminsList?.length ?? stats.adminCount})` : ""}
          </Button>
          <ContributorManager />
          <Button variant="primary" onClick={() => setSyncAllOpen(true)} disabled={syncAllRunning}>
            <RefreshCw size={16} /> Sync All Students
          </Button>
        </div>
      </div>

      {statsError ? (
        <ErrorState description={statsError} onRetry={loadStats} />
      ) : statsLoading ? (
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="stat-grid">
          <StatCard icon={Users} label="Total Students" value={formatNumber(stats.totalStudents)} accent="var(--accent)" />
          <StatCard icon={CheckCircle2} label="Total Synchronized" value={formatNumber(stats.totalWithSyncedStats)} accent="var(--success)" />
          <StatCard
            icon={Layers}
            label="Students By Year"
            value={[1, 2, 3, 4, 5].map((y) => `Y${y}: ${byYearMap[y] || 0}`).join("  ·  ")}
            accent="var(--violet)"
          />
          <StatCard
            icon={Clock}
            label="Last Sync"
            value={stats.lastSync ? formatRelativeTime(stats.lastSync.at) : "Never"}
            accent="var(--warning)"
          />
        </div>
      )}

      <AuditLogPanel enabled={overviewReady} />

      <h2 className="section-title">Student Management</h2>
      <p className="section-subtitle">Search, filter, and manage every student's Campus Code account.</p>

      <div className="admin-toolbar">
        <div className="search-box" style={{ maxWidth: 320 }}>
          <Search size={16} />
          <input
            className="input"
            placeholder="Search name, SIC ID, email, handles..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div className="year-tabs">
          {["", 1, 2, 3, 4, 5].map((y) => (
            <button
              key={y || "all"}
              className={`year-tab ${year === y ? "active" : ""}`}
              onClick={() => {
                setYear(y);
                setPage(1);
              }}
            >
              {y === "" ? "All Years" : y === 5 ? "IMCA Final" : `Year ${y}`}
            </button>
          ))}
        </div>
      </div>

      <div className="card admin-table-wrap">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>SIC ID</th>
              <th>Year</th>
              <th>Handles</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {listLoading ? (
              <tr>
                <td colSpan={5} style={{ padding: 0 }}>
                  <CampusLoader message="Loading students..." minHeight={240} />
                </td>
              </tr>
            ) : listError ? (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  {listError}
                </td>
              </tr>
            ) : list?.students?.length ? (
              list.students.map((s) => (
                <tr key={s._id}>
                  <td>
                    <div className="student-cell">
                      <Avatar src={s.profilePicture} name={s.name || s.email} size={34} />
                      <div>
                        <div className="student-name">{s.name || "Incomplete Profile"}</div>
                        <div className="student-sic">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="mono">
                    {s.sicId || (
                      <span style={{ color: "var(--text-muted)", fontStyle: "italic", fontSize: 12 }}>
                        Pending
                      </span>
                    )}
                  </td>
                  <td>
                    {!s.year ? (
                      <span
                        style={{
                          display: "inline-block",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: 500,
                          backgroundColor: "rgba(234, 179, 8, 0.12)",
                          color: "#ca8a04",
                          border: "1px solid rgba(234, 179, 8, 0.3)"
                        }}
                      >
                        Onboarding Incomplete
                      </span>
                    ) : (
                      <>
                        <div>{Number(s.year) === 5 ? "IMCA Final" : `Year ${s.year}`}</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 180, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={s.branch || "Computer Science and Engineering"}>
                          {s.branch || "Computer Science and Engineering"}
                        </div>
                      </>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 12.5 }}>
                      {s.leetcodeUsername && (
                        <span title={`LeetCode: @${s.leetcodeUsername}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <LeetCodeIcon size={14} /> <span className="mono">{s.leetcodeUsername}</span>
                        </span>
                      )}
                      {s.codeforcesUsername && (
                        <span title={`Codeforces: @${s.codeforcesUsername}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <CodeforcesIcon size={14} /> <span className="mono">{s.codeforcesUsername}</span>
                        </span>
                      )}
                      {s.hackerrankUsername && (
                        <span title={`HackerRank: @${s.hackerrankUsername}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <HackerRankIcon size={14} /> <span className="mono">{s.hackerrankUsername}</span>
                        </span>
                      )}
                      {s.codechefUsername && (
                        <span title={`CodeChef: @${s.codechefUsername}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <CodeChefIcon size={14} /> <span className="mono">{s.codechefUsername}</span>
                        </span>
                      )}
                      {s.geeksforgeeksUsername && (
                        <span title={`GeeksforGeeks: @${s.geeksforgeeksUsername}`} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                          <GeeksforGeeksIcon size={14} /> <span className="mono">{s.geeksforgeeksUsername}</span>
                        </span>
                      )}
                      {!s.leetcodeUsername && !s.codeforcesUsername && !s.hackerrankUsername && !s.codechefUsername && !s.geeksforgeeksUsername && (
                        <span className="text-secondary">—</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/admin/students/${s._id}`)}>
                        <Eye size={14} /> View
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        disabled={syncingId === s._id}
                        onClick={() => handleSyncOne(s._id)}
                      >
                        {syncingId === s._id ? <span className="spinner" /> : <RefreshCw size={14} />}
                        Sync
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  No students found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {list && list.totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            disabled={page <= 1 || listLoading}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Previous page"
          >
            ‹
          </button>
          {generatePagination(page, list.totalPages).map((p, idx) =>
            p === "..." ? (
              <span key={`gap-${idx}`} style={{ color: "var(--text-muted)", padding: "0 4px" }}>
                …
              </span>
            ) : (
              <button
                type="button"
                key={p}
                className={p === page ? "active" : ""}
                disabled={listLoading}
                onClick={() => setPage(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </button>
            )
          )}
          <button
            type="button"
            disabled={page >= list.totalPages || listLoading}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      )}

      <ConfirmDialog
        open={syncAllOpen}
        title="Sync all students?"
        description="This fetches fresh stats across all linked platforms for every registered student in small batches. Depending on the student count, this may take a moment."
        confirmLabel="Start Sync"
        loading={syncAllRunning}
        onConfirm={handleSyncAll}
        onCancel={() => !syncAllRunning && setSyncAllOpen(false)}
      />

      <Modal open={syncFailuresOpen} onClose={() => setSyncFailuresOpen(false)}>
        <div className="confirm-dialog-content" style={{ maxWidth: 620, width: "100%", textAlign: "left" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <div style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              background: "rgba(239, 68, 68, 0.15)",
              color: "var(--danger, #ef4444)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}>
              <AlertTriangle size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 18 }}>Sync Failures ({syncFailures.length})</h3>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                The following account(s) encountered errors and could not be updated.
              </p>
            </div>
          </div>

          <div style={{
            maxHeight: "360px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
            margin: "16px 0",
            paddingRight: 4
          }}>
            {syncFailures.map((f, idx) => (
              <div
                key={idx}
                style={{
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid rgba(239, 68, 68, 0.25)",
                  background: "rgba(239, 68, 68, 0.05)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{f.studentName || "Student"}</strong>
                    {f.sicId && f.sicId !== "N/A" && (
                      <span className="badge" style={{ fontSize: 11, padding: "2px 6px" }}>
                        {f.sicId}
                      </span>
                    )}
                  </div>
                  <span
                    className="badge"
                    style={{
                      textTransform: "capitalize",
                      fontWeight: 600,
                      fontSize: 12,
                      background: "rgba(255, 255, 255, 0.08)"
                    }}
                  >
                    {f.platform}
                  </span>
                </div>
                <div style={{ fontSize: 13 }}>
                  <span style={{ color: "var(--text-muted)" }}>Handle: </span>
                  <code style={{ color: "var(--accent)", fontWeight: 600 }}>{f.username}</code>
                </div>
                <div style={{ fontSize: 12, color: "var(--danger, #f87171)", background: "rgba(0, 0, 0, 0.25)", padding: "6px 8px", borderRadius: "4px" }}>
                  <strong>Reason: </strong>{f.error || "Failed to fetch profile stats"}
                </div>
              </div>
            ))}
          </div>

          <div className="modal-actions" style={{ justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setSyncFailuresOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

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
                <h3 style={{ margin: 0, fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}>
                  Platform Administrators
                  {adminsList && (
                    <span className="text-secondary" style={{ fontSize: 13, fontWeight: "normal" }}>
                      ({adminsList.length} total)
                    </span>
                  )}
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                  Users with full platform administrative privileges.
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
                gap: 8,
                margin: "12px 0 16px",
                paddingRight: 6
              }}
            >
              {(adminsList || []).map((admin) => (
                <div
                  key={admin._id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    padding: "10px 12px",
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    flexShrink: 0
                  }}
                >
                  <Avatar src={admin.profilePicture} name={admin.name || admin.email} size={38} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", minWidth: 0 }}>
                      <span style={{ fontWeight: 600, fontSize: 13.5, color: "var(--text-primary)" }}>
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

                    {(admin.sicId || admin.branch) && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 11.5,
                          marginTop: 3,
                          color: "var(--text-muted)",
                          flexWrap: "wrap"
                        }}
                      >
                        {admin.sicId && (
                          <span className="mono" style={{ fontWeight: 600, color: "var(--text-secondary)" }}>
                            {admin.sicId}
                          </span>
                        )}
                        {admin.sicId && admin.branch && <span>•</span>}
                        {admin.branch && (
                          <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap"
                            }}
                            title={admin.branch}
                          >
                            {admin.branch}
                          </span>
                        )}
                      </div>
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
    </div>
  );
}
