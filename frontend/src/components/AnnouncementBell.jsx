import { useState, useEffect, useRef } from "react";
import { Bell, X, Megaphone, Trophy, AlertCircle, Sparkles, ExternalLink, Clock } from "lucide-react";
import { announcementApi } from "../lib/api";
import { formatDateTime } from "../lib/utils";
import { renderMessageWithLinks } from "../utils/linkUtils";

const CATEGORY_MAP = {
  contest: { icon: Trophy, color: "#f59e0b", bg: "rgba(245, 158, 11, 0.14)", label: "Contest" },
  important: { icon: AlertCircle, color: "#ef4444", bg: "rgba(239, 68, 68, 0.14)", label: "Important" },
  celebration: { icon: Sparkles, color: "#10b981", bg: "rgba(16, 185, 129, 0.14)", label: "Celebration" },
  general: { icon: Megaphone, color: "#3b82f6", bg: "rgba(59, 130, 246, 0.14)", label: "Notice" }
};

export default function AnnouncementBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [filter, setFilter] = useState("all");
  const [hasUnread, setHasUnread] = useState(false);
  const [loading, setLoading] = useState(false);
  const drawerRef = useRef(null);

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await announcementApi.getAnnouncements();
      const list = res?.announcements || [];
      setAnnouncements(list);

      // Check unread state: compare latest announcement timestamp to last seen in localStorage
      const lastSeen = Number(localStorage.getItem("campuscode_announcements_last_seen") || 0);
      const latestTime = list.length > 0 ? new Date(list[0].createdAt).getTime() : 0;
      if (latestTime > lastSeen && list.length > 0) {
        setHasUnread(true);
      } else {
        setHasUnread(false);
      }
    } catch {
      // Fails silently on network drop
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();

    const handleRefresh = () => fetchAnnouncements();
    window.addEventListener("campuscode:announcements-updated", handleRefresh);

    return () => {
      window.removeEventListener("campuscode:announcements-updated", handleRefresh);
    };
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (drawerRef.current && !drawerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const toggleOpen = () => {
    if (!isOpen) {
      setIsOpen(true);
      setHasUnread(false);
      localStorage.setItem("campuscode_announcements_last_seen", String(Date.now()));
    } else {
      setIsOpen(false);
    }
  };

  const filteredAnnouncements = announcements.filter((a) => {
    if (filter === "all") return true;
    return a.category === filter;
  });

  return (
    <div
      ref={drawerRef}
      style={{
        position: "fixed",
        bottom: 24,
        right: 24,
        zIndex: 9999,
        fontFamily: "inherit"
      }}
    >
      {/* ========================================================
          SLIDE-UP / POPUP DRAWER WITH SMOOTH TRANSITION
          ======================================================== */}
      <div
        style={{
          position: "absolute",
          bottom: 60,
          right: 0,
          width: "min(390px, calc(100vw - 36px))",
          maxHeight: "min(560px, calc(100vh - 120px))",
          display: "flex",
          flexDirection: "column",
          background: "rgba(18, 20, 29, 0.94)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: 16,
          boxShadow: "0 20px 45px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05)",
          overflow: "hidden",
          transition: "all 0.32s cubic-bezier(0.16, 1, 0.3, 1)",
          transformOrigin: "bottom right",
          transform: isOpen
            ? "scale(1) translateY(0) translateZ(0)"
            : "scale(0.85) translateY(20px) translateZ(0)",
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? "auto" : "none",
          visibility: isOpen ? "visible" : "hidden"
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 18px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            background: "rgba(255, 255, 255, 0.02)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: "rgba(59, 130, 246, 0.16)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--primary, #3b82f6)"
              }}
            >
              <Bell size={15} />
            </div>
            <strong style={{ fontSize: 14.5, color: "var(--text-primary)" }}>
              Announcements
            </strong>
            {announcements.length > 0 && (
              <span
                style={{
                  fontSize: 11,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "var(--text-secondary)",
                  fontWeight: 600
                }}
              >
                {announcements.length}
              </span>
            )}
          </div>

          <button
            onClick={() => setIsOpen(false)}
            aria-label="Close announcements"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: 5,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s"
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-secondary)")}
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter Pills */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "10px 18px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
            background: "rgba(0, 0, 0, 0.15)",
            overflowX: "auto"
          }}
        >
          {[
            { id: "all", label: "All" },
            { id: "contest", label: "Contests" },
            { id: "important", label: "Important" },
            { id: "general", label: "Notices" }
          ].map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                style={{
                  padding: "3px 11px",
                  borderRadius: 999,
                  border: active ? "1px solid rgba(59, 130, 246, 0.4)" : "1px solid transparent",
                  background: active ? "rgba(59, 130, 246, 0.18)" : "rgba(255, 255, 255, 0.04)",
                  color: active ? "#60a5fa" : "var(--text-secondary)",
                  fontSize: 11.5,
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  transition: "all 0.15s",
                  whiteSpace: "nowrap"
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* List of Announcements */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "12px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 10
          }}
        >
          {loading && announcements.length === 0 ? (
            <div style={{ textAlign: "center", padding: "28px 0", color: "var(--text-secondary)", fontSize: 13 }}>
              Loading announcements...
            </div>
          ) : filteredAnnouncements.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "36px 16px",
                color: "var(--text-secondary)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.04)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)"
                }}
              >
                <Megaphone size={20} />
              </div>
              <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>No announcements</strong>
              <p style={{ fontSize: 12.5, margin: 0, maxWidth: 220 }}>
                {filter === "all"
                  ? "You're all caught up! New campus contests and updates will appear here."
                  : `No ${filter} notices right now.`}
              </p>
            </div>
          ) : (
            filteredAnnouncements.map((item) => {
              const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.general;
              const CatIcon = cat.icon;
              return (
                <article
                  key={item._id}
                  style={{
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                    borderRadius: 12,
                    padding: "12px 14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    transition: "border-color 0.15s, background 0.15s",
                    opacity: item.isExpired ? 0.65 : 1
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.16)";
                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.05)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.07)";
                    e.currentTarget.style.background = "rgba(255, 255, 255, 0.03)";
                  }}
                >
                  {/* Top Bar: Category pill & date */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "2px 7px",
                        borderRadius: 999,
                        background: cat.bg,
                        color: cat.color,
                        fontSize: 10.5,
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.4px"
                      }}
                    >
                      <CatIcon size={11} />
                      {cat.label}
                    </span>

                    <span
                      style={{
                        fontSize: 11,
                        color: "var(--text-secondary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4
                      }}
                      title={new Date(item.createdAt).toLocaleString()}
                    >
                      <Clock size={11} />
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>

                  {/* Title */}
                  <h4
                    style={{
                      margin: 0,
                      fontSize: 14,
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      lineHeight: 1.3
                    }}
                  >
                    {item.title}
                  </h4>

                  {/* Message with autolinks */}
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                      wordBreak: "break-word"
                    }}
                  >
                    {renderMessageWithLinks(item.message)}
                  </div>

                  {/* Optional Action Button or Expired notice */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 }}>
                    {item.linkUrl ? (
                      <a
                        href={item.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "5px 12px",
                          borderRadius: 8,
                          background: "var(--primary, #3b82f6)",
                          color: "#fff",
                          fontSize: 12,
                          fontWeight: 600,
                          textDecoration: "none",
                          transition: "opacity 0.15s"
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                        onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                      >
                        {item.linkText || "Open Link"}
                        <ExternalLink size={12} />
                      </a>
                    ) : <span />}

                    {item.isExpired && (
                      <span
                        style={{
                          fontSize: 10.5,
                          color: "var(--text-secondary)",
                          fontStyle: "italic"
                        }}
                      >
                        Archived notice
                      </span>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Footer info: 30-day retention hint */}
        <div
          style={{
            padding: "9px 16px",
            borderTop: "1px solid rgba(255, 255, 255, 0.06)",
            fontSize: 11,
            color: "var(--text-secondary)",
            textAlign: "center",
            background: "rgba(0, 0, 0, 0.2)"
          }}
        >
          Notices are preserved for 30 days past expiry
        </div>
      </div>

      {/* ========================================================
          MINIMAL FLOATING BELL BUTTON (TRIGGER)
          ======================================================== */}
      <button
        onClick={toggleOpen}
        aria-label="Open announcements"
        title="Campus Announcements & Contests"
        style={{
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: isOpen ? "var(--primary, #3b82f6)" : "rgba(18, 20, 29, 0.88)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          border: isOpen
            ? "1px solid rgba(255, 255, 255, 0.3)"
            : "1px solid rgba(255, 255, 255, 0.15)",
          color: isOpen ? "#ffffff" : "var(--text-primary, #f1f5f9)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          boxShadow: isOpen
            ? "0 8px 25px rgba(59, 130, 246, 0.45)"
            : "0 6px 20px rgba(0, 0, 0, 0.45)",
          transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
          position: "relative",
          outline: "none"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.08) translateY(-2px)";
          if (!isOpen) e.currentTarget.style.borderColor = "rgba(59, 130, 246, 0.5)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1) translateY(0)";
          if (!isOpen) e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.15)";
        }}
      >
        <Bell
          size={20}
          style={{
            transform: isOpen ? "rotate(15deg)" : "rotate(0deg)",
            transition: "transform 0.25s ease"
          }}
        />

        {/* Glowing unread notification dot */}
        {hasUnread && !isOpen && (
          <span
            style={{
              position: "absolute",
              top: 3,
              right: 3,
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#ef4444",
              border: "2px solid #0f172a",
              boxShadow: "0 0 10px #ef4444",
              animation: "pulse 2s infinite"
            }}
          />
        )}
      </button>
    </div>
  );
}
