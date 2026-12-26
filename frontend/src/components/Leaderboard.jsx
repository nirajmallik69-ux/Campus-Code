import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MagnifyingGlass as Search, Trophy, X, CaretDown as ChevronDown } from "@phosphor-icons/react";
import { leaderboardApi } from "../lib/api";
import { friendlyErrorMessage } from "../lib/utils";
import LeaderboardRow, { StudentCardRow } from "./LeaderboardRow";
import { LeaderboardRowSkeleton } from "./LoadingSkeleton";
import CampusLoader from "./CampusLoader";
import EmptyState, { ErrorState } from "./EmptyState";
import Podium from "./Podium";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "./PlatformIcons";

const PAGE_SIZE = 10;

const BRANCH_OPTIONS = [
  { key: "all", label: "All Branches" },
  { key: "Computer Science and Engineering", label: "CSE" },
  { key: "Electronics and Communication Engineering", label: "ECE" },
  { key: "Electrical and Electronics Engineering", label: "EEE" },
  { key: "VLSI", label: "VLSI" },
  { key: "MCA", label: "MCA" },
  { key: "IMCA", label: "IMCA" }
];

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

// The heart of Campus Code. Fetches either the overall campus
// leaderboard or a single year's leaderboard from the backend
// with server-side pagination, search, podium, and smooth page transitions.
export default function Leaderboard({ year = null, showPodium = true, attempt, refresh, onRetry }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const platform = searchParams.get("platform") || "all";
  const branch = searchParams.get("branch") || "all";
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const search = searchParams.get("q") || "";

  const [searchInput, setSearchInput] = useState(search);
  const [result, setResult] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState(null);

  const [stale, setStale] = useState(false);
  const lastQuery = useRef("");
  const containerRef = useRef(null);
  const prevYearRef = useRef(year);

  const updateParams = (updates) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if ("platform" in updates) {
        if (!updates.platform || updates.platform === "all") next.delete("platform");
        else next.set("platform", updates.platform);
      }
      if ("branch" in updates) {
        if (!updates.branch || updates.branch === "all") next.delete("branch");
        else next.set("branch", updates.branch);
      }
      if ("page" in updates) {
        if (!updates.page || updates.page <= 1) next.delete("page");
        else next.set("page", String(updates.page));
      }
      if ("q" in updates) {
        if (!updates.q) next.delete("q");
        else next.set("q", updates.q);
      }
      return next;
    }, { replace: true });
  };

  // Debounce search input changes so we don't query on every keystroke
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = setTimeout(() => {
      updateParams({ q: trimmed, page: 1 });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, search, searchParams]);

  // Reset search and result when year tab actually changes so loader appears cleanly
  useEffect(() => {
    if (prevYearRef.current === year) return;
    prevYearRef.current = year;
    setSearchInput("");
    setResult(null);
  }, [year]);

  // Fetch leaderboard data from API
  useEffect(() => {
    let cancelled = false;
    let timer;
    const query = JSON.stringify([year, page, search, platform, branch, attempt]);
    const background = result && lastQuery.current === query;

    async function load() {
      if (background) {
        setIsUpdating(false);
      } else if (result) {
        setIsUpdating(true);
      } else {
        setInitialLoading(true);
      }
      setError(null);

      try {
        const data = year
          ? await leaderboardApi.year(year, { page, limit: PAGE_SIZE, search, platform, branch })
          : await leaderboardApi.campus({ page, limit: PAGE_SIZE, search, platform, branch, refresh });

        if (!cancelled) {
          lastQuery.current = query;
          setStale(false);
          setResult(data);
          // If current page is beyond total pages (e.g. after search filter), clamp to page 1
          if (data.totalPages > 0 && page > data.totalPages) {
            updateParams({ page: 1 });
          }
        }
      } catch (err) {
        if (!cancelled && background) {
          setStale(true);
          timer = setTimeout(load, 30000);
        } else if (!cancelled) {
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
      clearTimeout(timer);
    };
  }, [year, page, search, platform, branch, attempt, refresh]);

  const handlePageChange = (newPage) => {
    if (newPage < 1 || (result?.totalPages && newPage > result.totalPages) || newPage === page) {
      return;
    }
    updateParams({ page: newPage });
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const clearSearch = () => {
    setSearchInput("");
    updateParams({ q: "", page: 1 });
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
            <input className="input" placeholder="Search by name, SIC ID, or username..." disabled />
          </div>
        </div>
        <CampusLoader
          message={year ? `Loading Year ${year === 5 ? "IMCA Final" : year} Leaderboard...` : "Loading Campus Leaderboard..."}
          minHeight={280}
        />
      </div>
    );
  }

  if (error) {
    return <ErrorState description={error} onRetry={onRetry} />;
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
              updateParams({ platform: p.key, q: searchInput.trim(), page: 1 });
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
        <div className="leaderboard-toolbar-filters">
          <div className="search-box">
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

          <div className="branch-select-box">
            <select
              value={branch}
              onChange={(e) => {
                updateParams({ branch: e.target.value, q: searchInput.trim(), page: 1 });
              }}
              className="branch-select"
              aria-label="Filter leaderboard by branch"
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="branch-select-arrow" />
          </div>
        </div>

        <Link className="btn btn-secondary btn-sm" to="/compare">Compare students</Link>
        <span className="text-secondary" style={{ fontSize: 13, whiteSpace: "nowrap" }}>
          {totalStudents} student{totalStudents === 1 ? "" : "s"} {search || branch !== "all" ? "found" : "ranked"}
        </span>
      </div>

      {stale && <p role="status">Showing previous rankings. Retrying shortly…</p>}
      {!isUpdating && students.some(student => Number.isInteger(student.rankChange)) && (
        <p className="movement-guide">
          {year ? "Year" : "Campus"} rank since today’s first snapshot (IST) · ↑ up · ↓ down · – unchanged
        </p>
      )}
      {isUpdating ? (
        <CampusLoader
          message={search ? `Searching for "${search}"...` : "Updating leaderboard..."}
          minHeight={260}
        />
      ) : students.length === 0 ? (
        search ? (
          <EmptyState
            title="No matching students found"
            description={`No student rankings matched "${search}". Try searching by another name, SIC ID, or username.`}
            actionLabel="Clear search"
            onAction={clearSearch}
          />
        ) : branch !== "all" ? (
          <EmptyState
            icon={Trophy}
            title={`No students found in ${BRANCH_OPTIONS.find((b) => b.key === branch)?.label || "this branch"}`}
            description="No coding stats available for this branch yet. Try switching back to All Branches."
            actionLabel="View All Branches"
            onAction={() => updateParams({ branch: "all", page: 1 })}
          />
        ) : (
          <EmptyState
            icon={Trophy}
            title="No leaderboard data available yet"
            description="Once students sync their coding stats, rankings will appear here."
          />
        )
      ) : (
        <div>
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
