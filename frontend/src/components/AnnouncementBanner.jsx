import { useState, useEffect } from "react";
import { Megaphone, Trophy, AlertCircle, Sparkles, X, ExternalLink } from "lucide-react";
import { announcementApi } from "../lib/api";
import { renderMessageWithLinks } from "../utils/linkUtils";

const CATEGORY_THEMES = {
  contest: {
    icon: Trophy,
    bg: "linear-gradient(90deg, rgba(224, 140, 31, 0.09) 0%, rgba(20, 70, 143, 0.05) 100%)",
    border: "rgba(224, 140, 31, 0.35)",
    badgeBg: "rgba(224, 140, 31, 0.15)",
    badgeColor: "#a35200",
    btnBg: "#c4740f",
    label: "Contest"
  },
  important: {
    icon: AlertCircle,
    bg: "linear-gradient(90deg, rgba(193, 39, 45, 0.08) 0%, rgba(247, 248, 250, 0.95) 100%)",
    border: "rgba(193, 39, 45, 0.3)",
    badgeBg: "rgba(193, 39, 45, 0.12)",
    badgeColor: "#9e1f24",
    btnBg: "#c1272d",
    label: "Important"
  },
  celebration: {
    icon: Sparkles,
    bg: "linear-gradient(90deg, rgba(16, 185, 129, 0.09) 0%, rgba(20, 70, 143, 0.04) 100%)",
    border: "rgba(16, 185, 129, 0.35)",
    badgeBg: "rgba(16, 185, 129, 0.15)",
    badgeColor: "#047857",
    btnBg: "#059669",
    label: "Celebration"
  },
  general: {
    icon: Megaphone,
    bg: "linear-gradient(90deg, rgba(20, 70, 143, 0.08) 0%, rgba(247, 248, 250, 0.95) 100%)",
    border: "rgba(20, 70, 143, 0.25)",
    badgeBg: "rgba(20, 70, 143, 0.12)",
    badgeColor: "var(--accent, #14468f)",
    btnBg: "var(--accent, #14468f)",
    label: "Announcement"
  }
};

export default function AnnouncementBanner() {
  const [banner, setBanner] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadBanner() {
      try {
        const res = await announcementApi.getAnnouncements();
        if (!isMounted || !res?.banner) return;

        const bannerId = res.banner._id;
        const isDismissed = localStorage.getItem(`dismissed_announcement_${bannerId}`);
        if (!isDismissed) {
          setBanner(res.banner);
        }
      } catch {
        // Non-critical
      }
    }

    loadBanner();

    const handleRefresh = () => loadBanner();
    window.addEventListener("campuscode:announcements-updated", handleRefresh);

    return () => {
      isMounted = false;
      window.removeEventListener("campuscode:announcements-updated", handleRefresh);
    };
  }, []);

  if (!banner || dismissed) return null;

  const theme = CATEGORY_THEMES[banner.category] || CATEGORY_THEMES.general;
  const Icon = theme.icon;

  const handleDismiss = () => {
    setClosing(true);
    setTimeout(() => {
      localStorage.setItem(`dismissed_announcement_${banner._id}`, "true");
      setDismissed(true);
      setClosing(false);
    }, 220);
  };

  return (
    <aside
      aria-label="Campus announcement"
      style={{
        position: "relative",
        zIndex: 101,
        background: theme.bg,
        borderBottom: `1px solid ${theme.border}`,
        color: "var(--text-primary, #16181d)",
        fontSize: "13.5px",
        padding: "9px 20px",
        transition: "all 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        opacity: closing ? 0 : 1,
        transform: closing ? "translateY(-100%)" : "translateY(0)",
        maxHeight: closing ? 0 : 120,
        overflow: "hidden",
        boxShadow: "0 1px 4px rgba(20, 70, 143, 0.05)"
      }}
    >
      <div
        className="container"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
          padding: 0,
          maxWidth: "var(--container-width, 1200px)",
          margin: "0 auto"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, flexWrap: "wrap" }}>
          {/* Category Pill */}
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "2px 9px",
              borderRadius: "999px",
              background: theme.badgeBg,
              color: theme.badgeColor,
              fontSize: "11px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.4px",
              flexShrink: 0
            }}
          >
            <Icon size={12} />
            {theme.label}
          </span>

          {/* Title */}
          <strong style={{ fontWeight: 650, color: "var(--text-primary, #16181d)" }}>
            {banner.title}
          </strong>

          {/* Divider */}
          <span style={{ color: "var(--border-strong, #cdd3da)" }}>•</span>

          {/* Message with autolinks */}
          <span style={{ color: "var(--text-secondary, #55606e)", wordBreak: "break-word" }}>
            {renderMessageWithLinks(banner.message)}
          </span>

          {/* Action Button */}
          {banner.linkUrl && (
            <a
              href={banner.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "3px 12px",
                borderRadius: 6,
                background: theme.btnBg,
                color: "#ffffff",
                fontSize: "11.5px",
                fontWeight: 600,
                textDecoration: "none",
                marginLeft: 4,
                flexShrink: 0,
                boxShadow: "0 1px 3px rgba(0,0,0,0.12)",
                transition: "opacity 0.15s ease"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              {banner.linkText || "Open Link"}
              <ExternalLink size={11} />
            </a>
          )}
        </div>

        {/* Dismiss Button */}
        <button
          onClick={handleDismiss}
          title="Dismiss banner (you can re-read anytime from the bottom-right bell)"
          aria-label="Dismiss banner"
          style={{
            background: "transparent",
            border: "none",
            color: "var(--text-muted, #8892a0)",
            cursor: "pointer",
            padding: 5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 6,
            flexShrink: 0,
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
    </aside>
  );
}
