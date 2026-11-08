import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Megaphone, Trophy, AlertCircle, Sparkles, X, ExternalLink, Clock, Layers } from "lucide-react";
import { announcementApi } from "../lib/api";
import { formatDateTime } from "../lib/utils";
import { renderMessageWithLinks } from "../utils/linkUtils";

const CATEGORY_THEMES = {
  contest: {
    icon: Trophy,
    bannerBadge: "Contest Alert",
    color: "#a35200",
    headerBg: "linear-gradient(135deg, rgba(224, 140, 31, 0.16) 0%, rgba(20, 70, 143, 0.08) 100%)",
    iconBg: "rgba(224, 140, 31, 0.20)",
    btnBg: "#c4740f",
    btnHover: "#a35200",
    badgeBg: "rgba(224, 140, 31, 0.14)",
    badgeColor: "#8a4500",
    borderColor: "rgba(224, 140, 31, 0.3)"
  },
  important: {
    icon: AlertCircle,
    bannerBadge: "Important Notice",
    color: "#9e1f24",
    headerBg: "linear-gradient(135deg, rgba(193, 39, 45, 0.14) 0%, rgba(20, 70, 143, 0.06) 100%)",
    iconBg: "rgba(193, 39, 45, 0.18)",
    btnBg: "#c1272d",
    btnHover: "#9e1f24",
    badgeBg: "rgba(193, 39, 45, 0.12)",
    badgeColor: "#9e1f24",
    borderColor: "rgba(193, 39, 45, 0.3)"
  },
  celebration: {
    icon: Sparkles,
    bannerBadge: "Special Announcement",
    color: "#047857",
    headerBg: "linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(20, 70, 143, 0.06) 100%)",
    iconBg: "rgba(16, 185, 129, 0.20)",
    btnBg: "#059669",
    btnHover: "#047857",
    badgeBg: "rgba(16, 185, 129, 0.14)",
    badgeColor: "#047857",
    borderColor: "rgba(16, 185, 129, 0.3)"
  },
  general: {
    icon: Megaphone,
    bannerBadge: "Campus Broadcast",
    color: "var(--accent, #14468f)",
    headerBg: "linear-gradient(135deg, rgba(20, 70, 143, 0.12) 0%, rgba(247, 248, 250, 0.95) 100%)",
    iconBg: "rgba(20, 70, 143, 0.16)",
    btnBg: "var(--accent, #14468f)",
    btnHover: "#0e346d",
    badgeBg: "rgba(20, 70, 143, 0.12)",
    badgeColor: "var(--accent, #14468f)",
    borderColor: "rgba(20, 70, 143, 0.25)"
  }
};

export default function AnnouncementBanner() {
  const [banner, setBanner] = useState(null);
  const [queuedBanners, setQueuedBanners] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const location = useLocation();
  const queuedRef = useRef([]);

  const loadBannerQueue = useCallback(async () => {
    try {
      const res = await announcementApi.getAnnouncements();
      const allActiveBanners = res?.banners || (res?.banner ? [res.banner] : []);

      // Filter only banners not yet dismissed in localStorage
      const unreadList = allActiveBanners.filter(
        (b) => !localStorage.getItem(`dismissed_announcement_${b._id}`)
      );

      queuedRef.current = unreadList;
      setQueuedBanners(unreadList);

      if (unreadList.length === 0) {
        setBanner(null);
        setIsOpen(false);
      } else {
        setBanner(unreadList[0]);
        setIsOpen(true);
      }
    } catch {
      // Non-critical
    }
  }, []);

  useEffect(() => {
    loadBannerQueue();

    const handleRefresh = () => loadBannerQueue();
    const handleExplicitOpen = (e) => {
      if (e.detail) {
        setBanner(e.detail);
        setIsOpen(true);
        setClosing(false);
      }
    };

    window.addEventListener("campuscode:announcements-updated", handleRefresh);
    window.addEventListener("campuscode:open-announcement-popup", handleExplicitOpen);
    window.addEventListener("storage", handleRefresh);

    return () => {
      window.removeEventListener("campuscode:announcements-updated", handleRefresh);
      window.removeEventListener("campuscode:open-announcement-popup", handleExplicitOpen);
      window.removeEventListener("storage", handleRefresh);
    };
  }, [loadBannerQueue, location.pathname]);

  // Handle escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && isOpen) {
        handleDismissCurrent();
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (!banner || !isOpen) return null;

  const theme = CATEGORY_THEMES[banner.category] || CATEGORY_THEMES.general;
  const Icon = theme.icon;
  const isExpired = Boolean(banner.isExpired) || new Date(banner.expiresAt).getTime() <= Date.now();

  const handleDismissCurrent = () => {
    setClosing(true);
    setTimeout(() => {
      localStorage.setItem(`dismissed_announcement_${banner._id}`, "true");

      // Check for remaining queued banners
      const remaining = queuedRef.current.filter((b) => b._id !== banner._id);
      queuedRef.current = remaining;
      setQueuedBanners(remaining);

      if (remaining.length > 0) {
        // Sequentially display the next active banner in the queue
        setBanner(remaining[0]);
        setClosing(false);
      } else {
        setIsOpen(false);
        setBanner(null);
        setClosing(false);
      }

      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    }, 200);
  };

  const handleDismissAll = () => {
    setClosing(true);
    setTimeout(() => {
      queuedRef.current.forEach((b) => {
        localStorage.setItem(`dismissed_announcement_${b._id}`, "true");
      });
      queuedRef.current = [];
      setQueuedBanners([]);
      setIsOpen(false);
      setBanner(null);
      setClosing(false);
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    }, 200);
  };

  const hasMultipleInQueue = queuedBanners.length > 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="banner-popup-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        background: "rgba(16, 20, 28, 0.48)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        opacity: closing ? 0 : 1,
        transition: "opacity 0.2s ease"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismissCurrent();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          maxHeight: "min(640px, calc(100vh - 40px))",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          borderRadius: 20,
          border: isExpired ? "1px solid rgba(193, 39, 45, 0.35)" : `1px solid ${theme.borderColor}`,
          boxShadow: "0 24px 60px rgba(20, 70, 143, 0.20), 0 4px 16px rgba(0, 0, 0, 0.08)",
          overflow: "hidden",
          transform: closing ? "scale(0.92) translateY(12px)" : "scale(1) translateY(0)",
          transition: "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)"
        }}
      >
        {/* Banner Popup Header */}
        <div
          style={{
            position: "relative",
            padding: "20px 24px 16px",
            background: isExpired
              ? "linear-gradient(135deg, rgba(193, 39, 45, 0.12) 0%, rgba(247, 248, 250, 0.95) 100%)"
              : theme.headerBg,
            borderBottom: "1px solid var(--border, #e3e6ea)"
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: isExpired ? "rgba(193, 39, 45, 0.18)" : theme.iconBg,
                  color: isExpired ? "#c1272d" : theme.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.06)"
                }}
              >
                <Icon size={20} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "2px 9px",
                      borderRadius: 999,
                      background: theme.badgeBg,
                      color: theme.badgeColor,
                      fontSize: "11px",
                      fontWeight: 750,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px"
                    }}
                  >
                    {theme.bannerBadge}
                  </span>

                  {/* Sequential Queue Badge */}
                  {hasMultipleInQueue && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3.5,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "var(--surface-2, #f2f4f7)",
                        border: "1px solid var(--border-strong, #cdd3da)",
                        color: "var(--text-secondary, #55606e)",
                        fontSize: "10.5px",
                        fontWeight: 700
                      }}
                      title={`${queuedBanners.length} unread notices in queue`}
                    >
                      <Layers size={10} />
                      1 of {queuedBanners.length}
                    </span>
                  )}

                  {isExpired && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3.5,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "rgba(193, 39, 45, 0.14)",
                        border: "1px solid rgba(193, 39, 45, 0.3)",
                        color: "#c1272d",
                        fontSize: "10.5px",
                        fontWeight: 750,
                        textTransform: "uppercase",
                        letterSpacing: "0.4px"
                      }}
                    >
                      <AlertCircle size={11} />
                      Event Expired
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 4,
                    fontSize: "11.5px",
                    color: isExpired ? "#c1272d" : "var(--text-muted, #8892a0)",
                    fontWeight: isExpired ? 600 : 400
                  }}
                >
                  <Clock size={11} />
                  <span>
                    {isExpired
                      ? `Deadline passed on ${formatDateTime(banner.expiresAt)}`
                      : `Valid until ${formatDateTime(banner.expiresAt)}`}
                  </span>
                </div>
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={handleDismissCurrent}
              aria-label="Dismiss banner"
              title={hasMultipleInQueue ? "Dismiss this notice (next in queue will appear)" : "Dismiss banner"}
              style={{
                background: "rgba(255, 255, 255, 0.8)",
                border: "1px solid var(--border, #e3e6ea)",
                color: "var(--text-muted, #8892a0)",
                cursor: "pointer",
                padding: "6px",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.15s ease",
                flexShrink: 0
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--text-primary, #16181d)";
                e.currentTarget.style.background = "#ffffff";
                e.currentTarget.style.borderColor = "var(--border-strong, #cdd3da)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-muted, #8892a0)";
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.8)";
                e.currentTarget.style.borderColor = "var(--border, #e3e6ea)";
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Banner Popup Body */}
        <div
          style={{
            padding: "22px 24px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 12
          }}
        >
          <h2
            id="banner-popup-title"
            style={{
              margin: 0,
              fontSize: "18px",
              fontWeight: 700,
              color: isExpired ? "var(--text-secondary, #55606e)" : "var(--text-primary, #16181d)",
              lineHeight: 1.35
            }}
          >
            {banner.title}
          </h2>

          <div
            style={{
              fontSize: "13.5px",
              color: "var(--text-secondary, #55606e)",
              lineHeight: 1.6,
              wordBreak: "break-word"
            }}
          >
            {renderMessageWithLinks(banner.message)}
          </div>
        </div>

        {/* Banner Popup Footer */}
        <div
          style={{
            padding: "14px 24px 18px",
            borderTop: "1px solid var(--border, #e3e6ea)",
            background: "var(--bg-elevated, #f7f8fa)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: "11px", color: "var(--text-muted, #8892a0)" }}>
              Archived in the bottom-right bell for 30 days
            </span>
            {hasMultipleInQueue && (
              <button
                type="button"
                onClick={handleDismissAll}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--accent, #14468f)",
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                  textDecoration: "underline",
                  padding: 0
                }}
              >
                Dismiss All ({queuedBanners.length})
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginLeft: "auto" }}>
            <button
              onClick={handleDismissCurrent}
              type="button"
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                background: "transparent",
                border: "1px solid var(--border-strong, #cdd3da)",
                color: "var(--text-secondary, #55606e)",
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
                transition: "background 0.15s, color 0.15s"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#ffffff";
                e.currentTarget.style.color = "var(--text-primary, #16181d)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = "var(--text-secondary, #55606e)";
              }}
            >
              {hasMultipleInQueue ? "Next Notice" : "Dismiss"}
            </button>

            {banner.linkUrl && (
              <a
                href={banner.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleDismissCurrent}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 18px",
                  borderRadius: 8,
                  background: isExpired ? "var(--surface-2, #f2f4f7)" : theme.btnBg,
                  border: isExpired ? "1px solid var(--border, #e3e6ea)" : "none",
                  color: isExpired ? "var(--text-secondary, #55606e)" : "#ffffff",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  textDecoration: "none",
                  boxShadow: isExpired ? "none" : "0 2px 8px rgba(20, 70, 143, 0.25)",
                  transition: "background 0.15s"
                }}
                onMouseEnter={(e) => {
                  if (!isExpired) e.currentTarget.style.background = theme.btnHover;
                }}
                onMouseLeave={(e) => {
                  if (!isExpired) e.currentTarget.style.background = theme.btnBg;
                }}
              >
                <span>{banner.linkText || (isExpired ? "Archived Link" : "View Details")}</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
