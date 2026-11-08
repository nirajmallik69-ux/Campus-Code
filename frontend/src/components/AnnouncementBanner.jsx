import { useState, useEffect } from "react";
import { Megaphone, Trophy, AlertCircle, Sparkles, X, ExternalLink } from "lucide-react";
import { announcementApi } from "../lib/api";
import { renderMessageWithLinks } from "../utils/linkUtils";

const CATEGORY_CONFIG = {
  contest: {
    icon: Trophy,
    bg: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.35)",
    text: "#f59e0b",
    label: "Contest"
  },
  important: {
    icon: AlertCircle,
    bg: "rgba(239, 68, 68, 0.12)",
    border: "rgba(239, 68, 68, 0.35)",
    text: "#ef4444",
    label: "Important"
  },
  celebration: {
    icon: Sparkles,
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.35)",
    text: "#10b981",
    label: "Celebration"
  },
  general: {
    icon: Megaphone,
    bg: "rgba(59, 130, 246, 0.12)",
    border: "rgba(59, 130, 246, 0.35)",
    text: "#3b82f6",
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
        // Non-critical, fails silently
      }
    }

    loadBanner();

    // Listen to refresh events (e.g. when an admin posts a new one)
    const handleRefresh = () => loadBanner();
    window.addEventListener("campuscode:announcements-updated", handleRefresh);

    return () => {
      isMounted = false;
      window.removeEventListener("campuscode:announcements-updated", handleRefresh);
    };
  }, []);

  if (!banner || dismissed) return null;

  const config = CATEGORY_CONFIG[banner.category] || CATEGORY_CONFIG.general;
  const Icon = config.icon;

  const handleDismiss = () => {
    setClosing(true);
    setTimeout(() => {
      localStorage.setItem(`dismissed_announcement_${banner._id}`, "true");
      setDismissed(true);
      setClosing(false);
    }, 250);
  };

  return (
    <aside
      aria-label="Campus announcement"
      style={{
        position: "relative",
        zIndex: 90,
        background: config.bg,
        borderBottom: `1px solid ${config.border}`,
        color: "var(--text-primary, #f1f5f9)",
        fontSize: "13.5px",
        padding: "8px 16px",
        transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
        opacity: closing ? 0 : 1,
        transform: closing ? "translateY(-100%)" : "translateY(0)",
        maxHeight: closing ? 0 : 120,
        overflow: "hidden"
      }}
    >
      <div
        className="container"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: 0
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "2px 8px",
              borderRadius: "999px",
              background: config.border,
              color: config.text,
              fontSize: "11px",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              flexShrink: 0
            }}
          >
            <Icon size={12} />
            {config.label}
          </span>

          <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
            {banner.title}
          </span>

          <span style={{ color: "var(--text-secondary)", wordBreak: "break-word" }}>
            {renderMessageWithLinks(banner.message)}
          </span>

          {banner.linkUrl && (
            <a
              href={banner.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "2px 10px",
                borderRadius: 6,
                background: config.text,
                color: "#000",
                fontSize: "11.5px",
                fontWeight: 600,
                textDecoration: "none",
                marginLeft: 4,
                flexShrink: 0
              }}
            >
              {banner.linkText || "Open"}
              <ExternalLink size={11} />
            </a>
          )}
        </div>

        <button
          onClick={handleDismiss}
          title="Dismiss banner (you can still read it from the bottom-right bell)"
          aria-label="Dismiss banner"
          style={{
            background: "transparent",
            border: "none",
            color: "var(--text-secondary)",
            cursor: "pointer",
            padding: 4,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 4,
            flexShrink: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-primary)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-secondary)")}
        >
          <X size={15} />
        </button>
      </div>
    </aside>
  );
}
