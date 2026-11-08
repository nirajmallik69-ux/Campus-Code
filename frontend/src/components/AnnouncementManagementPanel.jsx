import { useState, useEffect, useCallback } from "react";
import {
  Megaphone,
  Plus,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  Clock,
  ExternalLink,
  Trophy,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  X
} from "lucide-react";
import { announcementApi } from "../lib/api";
import { formatDateTime, friendlyErrorMessage } from "../lib/utils";
import { useToast } from "../context/ToastContext";
import Modal, { ConfirmDialog } from "./Modal";
import Button from "./Button";

const CATEGORY_MAP = {
  contest: { icon: Trophy, color: "#a35200", bg: "rgba(224, 140, 31, 0.12)", label: "Contest" },
  important: { icon: AlertCircle, color: "#9e1f24", bg: "rgba(193, 39, 45, 0.12)", label: "Important" },
  celebration: { icon: Sparkles, color: "#047857", bg: "rgba(16, 185, 129, 0.12)", label: "Celebration" },
  general: { icon: Megaphone, color: "var(--accent, #14468f)", bg: "rgba(20, 70, 143, 0.10)", label: "General" }
};

// Formats a Date object to YYYY-MM-DDTHH:MM for datetime-local inputs
function toDateTimeLocalString(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AnnouncementManagementPanel() {
  const toast = useToast();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [form, setForm] = useState({
    title: "",
    message: "",
    category: "contest",
    linkUrl: "",
    linkText: "",
    isPinnedBanner: true,
    expiresAt: toDateTimeLocalString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  });

  const loadAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      const res = await announcementApi.getAdminAnnouncements();
      setAnnouncements(res?.announcements || []);
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to load announcements."));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm({
      title: "",
      message: "",
      category: "contest",
      linkUrl: "",
      linkText: "",
      isPinnedBanner: true,
      expiresAt: toDateTimeLocalString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item._id);
    const existingExpiry = item.expiresAt ? new Date(item.expiresAt) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    // If the existing announcement was already expired, default the edit date to +7 days from now
    const targetDate = existingExpiry.getTime() <= Date.now()
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      : existingExpiry;

    setForm({
      title: item.title,
      message: item.message,
      category: item.category || "general",
      linkUrl: item.linkUrl || "",
      linkText: item.linkText || "",
      isPinnedBanner: Boolean(item.isPinnedBanner),
      expiresAt: toDateTimeLocalString(targetDate)
    });
    setModalOpen(true);
  };

  const setExpiryPresetDays = (days) => {
    const future = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    setForm((prev) => ({ ...prev, expiresAt: toDateTimeLocalString(future) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Please enter an announcement title.");
      return;
    }
    if (!form.message.trim()) {
      toast.error("Please enter an announcement message.");
      return;
    }

    const expiryMs = new Date(form.expiresAt).getTime();
    if (Number.isNaN(expiryMs) || expiryMs <= Date.now()) {
      toast.error("Announcement expiry date and time must be set in the future.");
      return;
    }

    try {
      setSubmitting(true);
      if (editingId) {
        await announcementApi.updateAnnouncement(editingId, form);
        toast.success("Announcement updated successfully.");
      } else {
        await announcementApi.createAnnouncement(form);
        toast.success("New announcement posted successfully.");
      }

      setModalOpen(false);
      await loadAnnouncements();
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to save announcement."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (item) => {
    try {
      const res = await announcementApi.toggleAnnouncement(item._id);
      const nextActive = res?.isActive ?? !item.isActive;
      toast.success(`Announcement ${nextActive ? "activated" : "deactivated"}.`);
      setAnnouncements((prev) =>
        prev.map((a) => (a._id === item._id ? { ...a, isActive: nextActive } : a))
      );
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to update announcement state."));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;
    try {
      await announcementApi.deleteAnnouncement(targetId);
      toast.success("Announcement deleted permanently.");
      setDeleteTarget(null);
      setAnnouncements((prev) => prev.filter((a) => a._id !== targetId));
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to delete announcement."));
    }
  };

  const minExpiryString = toDateTimeLocalString(new Date(Date.now() + 60 * 1000)); // At least 1 minute in the future

  return (
    <div className="card card-padded" style={{ marginTop: 24, marginBottom: 24 }}>
      {/* Header with Mobile Responsive Alignment */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16
        }}
      >
        <div style={{ flex: "1 1 280px" }}>
          <strong style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, color: "var(--text-primary)" }}>
            <Megaphone size={18} style={{ color: "var(--accent, #14468f)" }} />
            Campus Broadcasts &amp; Announcements
            {announcements.length > 0 && (
              <span className="text-secondary" style={{ fontSize: 13, fontWeight: "normal" }}>
                ({announcements.length} total)
              </span>
            )}
          </strong>
          <p className="text-secondary" style={{ fontSize: 12.5, margin: "4px 0 0 0", lineHeight: 1.45 }}>
            Broadcast contest alerts, deadlines, and news. Pinned notices show as a top banner and stay accessible in the floating alert bell for 30 days.
          </p>
        </div>

        <div style={{ flexShrink: 0, width: "auto" }}>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreate}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              whiteSpace: "nowrap"
            }}
          >
            <Plus size={15} />
            New Announcement
          </Button>
        </div>
      </div>

      {/* Announcements Table */}
      {loading && announcements.length === 0 ? (
        <div style={{ textAlign: "center", padding: "24px 0", color: "var(--text-secondary)", fontSize: 13 }}>
          Loading announcements...
        </div>
      ) : announcements.length === 0 ? (
        <div style={{ textAlign: "center", padding: "30px 16px", color: "var(--text-secondary)", fontSize: 13 }}>
          No announcements broadcasted yet. Click <strong>New Announcement</strong> above to post a contest or notification!
        </div>
      ) : (
        <div className="table-container" style={{ overflowX: "auto" }}>
          <table className="table" style={{ width: "100%", fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", width: "110px" }}>Category</th>
                <th style={{ textAlign: "left" }}>Title &amp; Message</th>
                <th style={{ textAlign: "left", width: "110px" }}>Banner</th>
                <th style={{ textAlign: "left", width: "170px" }}>Expiry / Purge</th>
                <th style={{ textAlign: "right", width: "130px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {announcements.map((item) => {
                const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.general;
                const CatIcon = cat.icon;
                return (
                  <tr key={item._id} style={{ opacity: !item.isActive ? 0.5 : 1 }}>
                    <td>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: cat.bg,
                          color: cat.color,
                          fontSize: 11,
                          fontWeight: 650,
                          textTransform: "uppercase"
                        }}
                      >
                        <CatIcon size={12} />
                        {cat.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 650, color: "var(--text-primary)", marginBottom: 3 }}>
                        {item.title}
                        {item.isExpired && (
                          <span className="badge" style={{ marginLeft: 8, fontSize: 10, background: "rgba(239, 68, 68, 0.12)", color: "#c1272d" }}>
                            Expired
                          </span>
                        )}
                        {!item.isActive && (
                          <span className="badge" style={{ marginLeft: 6, fontSize: 10, background: "rgba(0, 0, 0, 0.06)", color: "var(--text-secondary)" }}>
                            Inactive
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", maxWidth: 420, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.message}
                      </div>
                      {item.linkUrl && (
                        <a
                          href={item.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                            fontSize: 11.5,
                            color: "var(--accent, #14468f)",
                            textDecoration: "underline",
                            marginTop: 2
                          }}
                        >
                          {item.linkText || item.linkUrl}
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </td>
                    <td>
                      {item.isPinnedBanner ? (
                        <span style={{ color: "#047857", fontSize: 12, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <CheckCircle2 size={13} /> Active Top
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted)", fontSize: 12 }}>Bell only</span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: 11.5, color: "var(--text-primary)" }}>
                        <Clock size={11} style={{ display: "inline", marginRight: 4, color: "var(--text-muted)" }} />
                        {formatDateTime(item.expiresAt)}
                      </div>
                      <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 2 }}>
                        Hard-delete: {formatDateTime(item.hardDeleteAt)}
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <button
                          onClick={() => handleToggle(item)}
                          title={item.isActive ? "Deactivate" : "Activate"}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: item.isActive ? "var(--amber, #e08c1f)" : "var(--text-muted)",
                            cursor: "pointer",
                            padding: 5,
                            borderRadius: 4
                          }}
                        >
                          {item.isActive ? <Eye size={15} /> : <EyeOff size={15} />}
                        </button>
                        <button
                          onClick={() => handleOpenEdit(item)}
                          title="Edit Announcement"
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--accent, #14468f)",
                            cursor: "pointer",
                            padding: 5,
                            borderRadius: 4
                          }}
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          title="Delete Permanently"
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--danger, #c1272d)",
                            cursor: "pointer",
                            padding: 5,
                            borderRadius: 4
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ========================================================
          CREATE / EDIT MODAL
          ======================================================== */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
      >
        <div style={{ padding: "4px", width: "100%", maxWidth: "560px" }}>
          {/* Modal Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              borderBottom: "1px solid var(--border, #e3e6ea)",
              paddingBottom: 12
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 17, color: "var(--text-primary, #16181d)" }}>
                {editingId ? "Edit Announcement" : "Create Broadcast Announcement"}
              </h3>
              <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--text-secondary, #55606e)" }}>
                Post contest alerts, workshops, and news across Campus Code.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close dialog"
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-muted, #8892a0)",
                cursor: "pointer",
                padding: 4,
                borderRadius: 4,
                display: "flex",
                alignItems: "center"
              }}
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                Title <span style={{ color: "var(--danger)" }}>*</span>
              </label>
              <input
                className="input"
                type="text"
                placeholder="e.g. Silicon CodeChef Contest #4 starts Saturday!"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={150}
                required
              />
            </div>

            {/* Responsive Grid for Category & Expiry */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Category
                </label>
                <select
                  className="input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="contest">Contest / Hackathon</option>
                  <option value="important">Important / Deadline</option>
                  <option value="general">General Notice</option>
                  <option value="celebration">Celebration / Winner</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Expires At <span style={{ color: "var(--danger)" }}>*</span>
                </label>
                <input
                  className="input"
                  type="datetime-local"
                  min={minExpiryString}
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  required
                />
                {/* Fast Presets */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Presets:</span>
                  <button
                    type="button"
                    onClick={() => setExpiryPresetDays(3)}
                    style={{
                      background: "var(--surface-2, #f2f4f7)",
                      border: "1px solid var(--border, #e3e6ea)",
                      borderRadius: 4,
                      padding: "2px 6px",
                      fontSize: 11,
                      cursor: "pointer",
                      color: "var(--text-secondary)"
                    }}
                  >
                    +3d
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryPresetDays(7)}
                    style={{
                      background: "var(--surface-2, #f2f4f7)",
                      border: "1px solid var(--border, #e3e6ea)",
                      borderRadius: 4,
                      padding: "2px 6px",
                      fontSize: 11,
                      cursor: "pointer",
                      color: "var(--text-secondary)"
                    }}
                  >
                    +7d (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryPresetDays(14)}
                    style={{
                      background: "var(--surface-2, #f2f4f7)",
                      border: "1px solid var(--border, #e3e6ea)",
                      borderRadius: 4,
                      padding: "2px 6px",
                      fontSize: 11,
                      cursor: "pointer",
                      color: "var(--text-secondary)"
                    }}
                  >
                    +14d
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryPresetDays(30)}
                    style={{
                      background: "var(--surface-2, #f2f4f7)",
                      border: "1px solid var(--border, #e3e6ea)",
                      borderRadius: 4,
                      padding: "2px 6px",
                      fontSize: 11,
                      cursor: "pointer",
                      color: "var(--text-secondary)"
                    }}
                  >
                    +30d
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                Message <span style={{ color: "var(--danger)" }}>*</span>
              </label>
              <textarea
                className="input"
                rows={4}
                placeholder="Write your announcement message. Any links (https://...) will automatically be rendered as clickable."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                maxLength={1500}
                required
                style={{ resize: "vertical" }}
              />
            </div>

            {/* Responsive Grid for Action Link */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Optional Action Link (URL)
                </label>
                <input
                  className="input"
                  type="url"
                  placeholder="https://codechef.com/..."
                  value={form.linkUrl}
                  onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Button Label
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="e.g. Register Now"
                  value={form.linkText}
                  onChange={(e) => setForm({ ...form, linkText: e.target.value })}
                />
              </div>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer", marginTop: 2 }}>
              <input
                type="checkbox"
                checked={form.isPinnedBanner}
                onChange={(e) => setForm({ ...form, isPinnedBanner: e.target.checked })}
              />
              Show as prominent dismissible banner at top of the screen
            </label>

            <div
              style={{
                fontSize: 11.5,
                color: "var(--text-secondary, #55606e)",
                background: "rgba(20, 70, 143, 0.06)",
                border: "1px solid rgba(20, 70, 143, 0.16)",
                borderRadius: 8,
                padding: "8px 12px",
                lineHeight: 1.45
              }}
            >
              <strong>30-Day Auto Purge:</strong> When the expiry time passes, the top banner vanishes immediately. The notice stays accessible in the student's alert bell for 30 days before being automatically hard-deleted by MongoDB to maintain your free tier.
            </div>

            {/* Action Buttons Responsive */}
            <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 10, marginTop: 6 }}>
              <Button variant="secondary" onClick={() => setModalOpen(false)} type="button" style={{ flex: "0 1 auto" }}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={submitting} style={{ flex: "0 1 auto" }}>
                {submitting ? "Saving..." : editingId ? "Update Announcement" : "Post Announcement"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete Permanently"
        danger={true}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
