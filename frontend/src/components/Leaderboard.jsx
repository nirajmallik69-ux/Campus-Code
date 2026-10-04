import { useEffect, useRef, useState } from "react";
import { Search, Trophy, X } from "lucide-react";
import { leaderboardApi } from "../lib/api";
import { friendlyErrorMessage } from "../lib/utils";
import LeaderboardRow, { StudentCardRow } from "./LeaderboardRow";
import { LeaderboardRowSkeleton } from "./LoadingSkeleton";
import EmptyState, { ErrorState } from "./EmptyState";
import Podium from "./Podium";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { studentApi } from "../lib/api";
import Button from "./Button";
import { RefreshCw } from "lucide-react";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "./PlatformIcons";

const PAGE_SIZE = 10;

export function generatePagination(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

/**
 * The heart of Campus Code. Fetches either the overall campus
 * leaderboard or a single year's leaderboard from the backend
 * with server-side pagination, search, podium, and smooth page transitions.
 */
export default function Leaderboard({ year = null, showPodium = true }) {
  const [platform, setPlatform] = useState("all");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const { user, status } = useAuth();
  const toast = useToast();
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncMyStats = async () => {
    setIsSyncing(true);
    try {
      await studentApi.sync();
      toast.success("Synced! Refreshing leaderboard...");
      // Triggers existing reloadKey to re-fetch the leaderboard with the student's new rank & points
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Sync failed."));
    } finally {
      setIsSyncing(false);
    }
  };

  const containerRef = useRef(null);

  // Debounce search input changes so we don't query on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset page and search when year tab changes
  useEffect(() => {
    setPage(1);
    setSearchInput("");
    setSearch("");
  }, [year]);

  // Fetch leaderboard data from API
  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (result) {
        setIsUpdating(true);
      } else {
        setInitialLoading(true);
      }
      setError(null);

      try {
        const data = year
          ? await leaderboardApi.year(year, { page, limit: PAGE_SIZE, search, platform })
          : await leaderboardApi.campus({ page, limit: PAGE_SIZE, search, platform });

        if (!cancelled) {
          setResult(data);
          // If current page is beyond total pages (e.g. after search filter), clamp to page 1
          if (data.totalPages > 0 && page > data.totalPages) {
            setPage(1);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(friendlyErrorMessage(err, "Something went wrong while loading the leaderboard."));
        }
      } finally {
        if (!cancelled) {
          setInitialLoading(false);
          setIsUpdating(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [year, page, search, platform, reloadKey]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || (result?.totalPages && newPage > result.totalPages) || newPage === page) {
      return;
    }
    setPage(newPage);
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const clearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const topThree = page === 1 && !search && result?.leaderboard?.length ? result.leaderboard.slice(0, 3) : null;
  const totalPages = result?.totalPages || 0;
  const totalStudents = result?.totalStudents || 0;
  const students = result?.leaderboard || [];

  if (initialLoading) {
    return (
      <div ref={containerRef}>
        {showPodium && (
          <div className="podium" aria-hidden="true">
            <div className="podium-card rank-1" style={{ minHeight: 260 }}>
              <div className="skeleton" style={{ width: 76, height: 76, borderRadius: "50%", margin: "0 auto 12px" }} />
              <div className="skeleton" style={{ height: 16, width: "70%", margin: "0 auto 8px" }} />
              <div className="skeleton" style={{ height: 22, width: "50%", margin: "0 auto" }} />
            </div>
            <div className="podium-card rank-2" style={{ minHeight: 220 }}>
              <div className="skeleton" style={{ width: 60, height: 60, borderRadius: "50%", margin: "0 auto 12px" }} />
              <div className="skeleton" style={{ height: 16, width: "70%", margin: "0 auto 8px" }} />
              <div className="skeleton" style={{ height: 22, width: "50%", margin: "0 auto" }} />
            </div>
            <div className="podium-card rank-3" style={{ minHeight: 220 }}>
              <div className="skeleton" style={{ width: 60, height: 60, borderRadius: "50%", margin: "0 auto 12px" }} />
              <div className="skeleton" style={{ height: 16, width: "70%", margin: "0 auto 8px" }} />
              <div className="skeleton" style={{ height: 22, width: "50%", margin: "0 auto" }} />
            </div>
          </div>
        )}
        <div className="leaderboard-toolbar">
          <div className="search-box">
            <Search size={16} />
            <input className="input" placeholder="Search by name, SIC ID, or LeetCode username..." disabled />
          </div>
        </div>
        <div className="card card-padded desktop-only">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>Year</th>
                <th>Easy</th>
                <th>Medium</th>
                <th>Hard</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }).map((_, i) => (
                <LeaderboardRowSkeleton key={i} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState description={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  }

  return (
    <div ref={containerRef}>
      {topThree && showPodium && <Podium topThree={topThree} />}

      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 16,
          flexWrap: "wrap",
          alignItems: "center"
        }}
      >
        {[
          { key: "all", label: "Overall", icon: null },
          { key: "leetcode", label: "LeetCode", icon: <LeetCodeIcon size={14} style={{ marginRight: 6 }} /> },
          { key: "codeforces", label: "Codeforces", icon: <CodeforcesIcon size={14} style={{ marginRight: 6 }} /> },
          { key: "hackerrank", label: "HackerRank", icon: <HackerRankIcon size={14} style={{ marginRight: 6 }} /> },
          { key: "codechef", label: "CodeChef", icon: <CodeChefIcon size={14} style={{ marginRight: 6 }} /> },
          { key: "geeksforgeeks", label: "GeeksforGeeks", icon: <GeeksforGeeksIcon size={14} style={{ marginRight: 6 }} /> }
        ].map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              setPlatform(p.key);
              setPage(1);
            }}
            className={`btn btn-sm ${platform === p.key ? "btn-primary" : "btn-secondary"}`}
            style={{
              borderRadius: 9999,
              padding: "5px 14px",
              fontSize: 13,
              fontWeight: platform === p.key ? 600 : 400,
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            {p.icon}
            {p.label}
          </button>
        ))}
      </div>

      <div className="leaderboard-toolbar">
        <div className="search-box" style={{ position: "relative" }}>
          <Search size={16} />
          <input
            className="input"
            placeholder="Search by name, SIC ID, or username..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearSearch}
              style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", padding: 4 }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {status === "authenticated" && user?.role === "student" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSyncMyStats}
              loading={isSyncing}
              title="Sync your stats across all platforms and refresh your rank on the leaderboard"
            >
              <RefreshCw size={14} className={isSyncing ? "spin" : ""} />
              <span>Sync</span>
            </Button>
          )}
          <span className="text-secondary" style={{ fontSize: 13 }}>
            {totalStudents} student{totalStudents === 1 ? "" : "s"} {search ? "found" : "ranked"}
          </span>
        </div>
      </div>

      {students.length === 0 ? (
        search ? (
          <EmptyState
            title="No matching students found"
            description={`No student rankings matched "${search}". Try searching by another name, SIC ID, or LeetCode username.`}
            action={
              <button type="button" className="btn btn-secondary btn-sm" onClick={clearSearch}>
                Clear search
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={Trophy}
            title="No leaderboard data available yet"
            description="Once students sync their LeetCode stats, rankings will appear here."
          />
        )
      ) : (
        <div style={{ opacity: isUpdating ? 0.6 : 1, transition: "opacity 0.15s ease" }}>
          <div className="card card-padded desktop-only">
            <table className="leaderboard-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>Year</th>
                  <th>Easy</th>
                  <th>Medium</th>
                  <th>Hard</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, i) => (
                  <LeaderboardRow key={student.userId || `${student.sicId}-${i}`} student={student} index={i} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="student-card-list mobile-only">
            {students.map((student, i) => (
              <StudentCardRow key={student.userId || `${student.sicId}-${i}`} student={student} index={i} />
            ))}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            disabled={page <= 1 || isUpdating}
            onClick={() => handlePageChange(page - 1)}
            aria-label="Previous page"
          >
            ‹
          </button>
          {generatePagination(page, totalPages).map((p, idx) =>
            p === "..." ? (
              <span key={`gap-${idx}`} style={{ color: "var(--text-muted)", padding: "0 4px" }}>
                …
              </span>
            ) : (
              <button
                type="button"
                key={p}
                className={p === page ? "active" : ""}
                disabled={isUpdating}
                onClick={() => handlePageChange(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </button>
            )
          )}
          <button
            type="button"
            disabled={page >= totalPages || isUpdating}
            onClick={() => handlePageChange(page + 1)}
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
