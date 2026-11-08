import { useState, useEffect, useRef } from "react";
import { Bell, X, Megaphone, Trophy, AlertCircle, Sparkles, ExternalLink, Clock, Trash2, Eye } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { announcementApi } from "../lib/api";
import { formatDateTime } from "../lib/utils";
import { renderMessageWithLinks } from "../utils/linkUtils";

const CATEGORY_MAP = {
  contest: { icon: Trophy, color: "#a35200", bg: "rgba(224, 140, 31, 0.12)", label: "Contest" },
  important: { icon: AlertCircle, color: "#9e1f24", bg: "rgba(193, 39, 45, 0.12)", label: "Important" },
  celebration: { icon: Sparkles, color: "#047857", bg: "rgba(16, 185, 129, 0.12)", label: "Celebration" },
  general: { icon: Megaphone, color: "var(--accent, #14468f)", bg: "rgba(20, 70, 143, 0.10)", label: "Notice" }
};

export default function AnnouncementBell() {
  const { isAdmin } = useAuth();
  const toast = useToast();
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

  const handleDeleteInline = async (item) => {
    if (!window.confirm(`Delete announcement "${item.title}" permanently?`)) return;
    try {
      await announcementApi.deleteAnnouncement(item._id);
      setAnnouncements((prev) => prev.filter((a) => a._id !== item._id));
      toast.success("Announcement deleted successfully.");
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch {
      toast.error("Failed to delete announcement.");
    }
  };

  const handleOpenPopupModal = (item) => {
    localStorage.removeItem(`dismissed_announcement_${item._id}`);
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent("campuscode:open-announcement-popup", { detail: item }));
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
          SLIDE-UP / POPUP DRAWER (CAMPUS CODE THEME)
          ======================================================== */}
      <div
        style={{
          position: "absolute",
          bottom: 58,
          right: 0,
          width: "min(390px, calc(100vw - 36px))",
          maxHeight: "min(560px, calc(100vh - 120px))",
          display: "flex",
          flexDirection: "column",
          background: "rgba(255, 255, 255, 0.98)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          border: "1px solid var(--border-strong, #cdd3da)",
          borderRadius: 16,
          boxShadow: "0 18px 45px rgba(20, 70, 143, 0.16), 0 3px 10px rgba(0, 0, 0, 0.08)",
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
            borderBottom: "1px solid var(--border, #e3e6ea)",
            background: "var(--bg-elevated, #f7f8fa)"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: "rgba(20, 70, 143, 0.10)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--accent, #14468f)"
              }}
            >
              <Bell size={15} />
            </div>
            <strong style={{ fontSize: 14.5, color: "var(--text-primary, #16181d)" }}>
              Announcements
            </strong>
            {announcements.length > 0 && (
              <span
                style={{
                  fontSize: 11,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "var(--surface-2, #f2f4f7)",
                  color: "var(--text-secondary, #55606e)",
                  border: "1px solid var(--border, #e3e6ea)",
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
              color: "var(--text-muted, #8892a0)",
              cursor: "pointer",
              padding: 5,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s ease"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--text-primary, #16181d)";
              e.currentTarget.style.background = "rgba(0, 0, 0, 0.05)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--text-muted, #8892a0)";
              e.currentTarget.style.background = "transparent";
            }}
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
            borderBottom: "1px solid var(--border, #e3e6ea)",
            background: "#ffffff",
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
                  border: active ? "1px solid var(--accent, #14468f)" : "1px solid var(--border, #e3e6ea)",
                  background: active ? "var(--accent, #14468f)" : "var(--surface-2, #f2f4f7)",
                  color: active ? "#ffffff" : "var(--text-secondary, #55606e)",
                  fontSize: 11.5,
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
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
            gap: 10,
            background: "var(--bg-elevated, #f7f8fa)"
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
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: "var(--surface-2, #f2f4f7)",
                  border: "1px solid var(--border, #e3e6ea)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--accent, #14468f)"
                }}
              >
                <Megaphone size={20} />
              </div>
              <strong style={{ fontSize: 14, color: "var(--text-primary)" }}>No announcements</strong>
              <p style={{ fontSize: 12.5, margin: 0, maxWidth: 220, color: "var(--text-secondary)" }}>
                {filter === "all"
                  ? "You're all caught up! New campus contests and updates will appear here."
                  : `No ${filter} notices right now.`}
              </p>
            </div>
          ) : (
            filteredAnnouncements.map((item) => {
              const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.general;
              const CatIcon = cat.icon;
              const isExpired = Boolean(item.isExpired) || new Date(item.expiresAt).getTime() <= Date.now();

              return (
                <article
                  key={item._id}
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--border, #e3e6ea)",
                    borderLeft: isExpired ? "3px solid #c1272d" : "1px solid var(--border, #e3e6ea)",
                    borderRadius: 12,
                    padding: "12px 14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
                    transition: "border-color 0.15s, box-shadow 0.15s",
                    opacity: isExpired ? 0.78 : 1
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "var(--border-strong, #cdd3da)";
                    if (isExpired) e.currentTarget.style.borderLeftColor = "#c1272d";
                    e.currentTarget.style.boxShadow = "0 3px 8px rgba(20, 70, 143, 0.08)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "var(--border, #e3e6ea)";
                    if (isExpired) e.currentTarget.style.borderLeftColor = "#c1272d";
                    e.currentTarget.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.04)";
                  }}
                >
                  {/* Top Bar: Category pill & Expired badge & date */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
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

                      {/* Prominent Event Expired Badge */}
                      {isExpired && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3.5,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "rgba(193, 39, 45, 0.10)",
                            border: "1px solid rgba(193, 39, 45, 0.28)",
                            color: "#c1272d",
                            fontSize: 10,
                            fontWeight: 750,
                            textTransform: "uppercase",
                            letterSpacing: "0.4px"
                          }}
                        >
                          <AlertCircle size={10} />
                          Event Expired
                        </span>
                      )}
                    </div>

                    <span
                      style={{
                        fontSize: 11,
                        color: isExpired ? "#c1272d" : "var(--text-muted, #8892a0)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        fontWeight: isExpired ? 600 : 400
                      }}
                      title={isExpired ? `Deadline was ${formatDateTime(item.expiresAt)}` : `Posted ${formatDateTime(item.createdAt)}`}
                    >
                      <Clock size={11} />
                      {isExpired ? `Expired ${formatDateTime(item.expiresAt)}` : formatDateTime(item.createdAt)}
                    </span>
                  </div>

                  {/* Title */}
                  <h4
                    style={{
                      margin: 0,
                      fontSize: 14,
                      fontWeight: 650,
                      color: isExpired ? "var(--text-secondary, #55606e)" : "var(--text-primary, #16181d)",
                      lineHeight: 1.3
                    }}
                  >
                    {item.title}
                  </h4>

                  {/* Message with autolinks */}
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "var(--text-secondary, #55606e)",
                      lineHeight: 1.5,
                      wordBreak: "break-word"
                    }}
                  >
                    {renderMessageWithLinks(item.message)}
                  </div>

                  {/* Action Bar */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      {item.linkUrl && (
                        <a
                          href={item.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 10px",
                            borderRadius: 6,
                            background: isExpired ? "var(--surface-2, #f2f4f7)" : "var(--accent, #14468f)",
                            border: isExpired ? "1px solid var(--border, #e3e6ea)" : "none",
                            color: isExpired ? "var(--text-secondary, #55606e)" : "#ffffff",
                            fontSize: 11.5,
                            fontWeight: 600,
                            textDecoration: "none",
                            boxShadow: isExpired ? "none" : "0 1px 3px rgba(20, 70, 143, 0.2)",
                            transition: "opacity 0.15s"
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                          onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                        >
                          {item.linkText || (isExpired ? "Archived Link" : "Open Link")}
                          <ExternalLink size={11} />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenPopupModal(item)}
                        title="View announcement as popup banner"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 8px",
                          borderRadius: 6,
                          background: "var(--surface-2, #f2f4f7)",
                          border: "1px solid var(--border, #e3e6ea)",
                          color: "var(--text-secondary, #55606e)",
                          fontSize: 11,
                          fontWeight: 550,
                          cursor: "pointer"
                        }}
                      >
                        <Eye size={11} />
                        View Banner
                      </button>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteInline(item);
                          }}
                          title="Delete Announcement (Admin)"
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--danger, #c1272d)",
                            cursor: "pointer",
                            padding: "3px 6px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                            fontSize: 11,
                            borderRadius: 4
                          }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      )}
                    </div>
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
            borderTop: "1px solid var(--border, #e3e6ea)",
            fontSize: 11,
            color: "var(--text-muted, #8892a0)",
            textAlign: "center",
            background: "var(--bg-elevated, #f7f8fa)"
          }}
        >
          Notices are preserved for 30 days past expiry
        </div>
      </div>

      {/* ========================================================
          MINIMAL FLOATING BELL BUTTON (CAMPUS CODE THEME)
          ======================================================== */}
      <button
        onClick={toggleOpen}
        aria-label="Open announcements"
        title="Campus Announcements & Contests"
        style={{
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: isOpen ? "var(--accent, #14468f)" : "#ffffff",
          border: isOpen
            ? "1px solid var(--accent, #14468f)"
            : "1px solid var(--border-strong, #cdd3da)",
          color: isOpen ? "#ffffff" : "var(--accent, #14468f)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          boxShadow: isOpen
            ? "0 6px 20px rgba(20, 70, 143, 0.35)"
            : "0 4px 14px rgba(20, 70, 143, 0.14), 0 1px 3px rgba(0, 0, 0, 0.06)",
          transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
          position: "relative",
          outline: "none"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.08) translateY(-2px)";
          if (!isOpen) e.currentTarget.style.borderColor = "var(--accent, #14468f)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1) translateY(0)";
          if (!isOpen) e.currentTarget.style.borderColor = "var(--border-strong, #cdd3da)";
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
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#c1272d",
              border: "2px solid #ffffff",
              boxShadow: "0 0 6px rgba(193, 39, 45, 0.6)"
            }}
          />
        )}
      </button>
    </div>
  );
}
