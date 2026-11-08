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
  Calendar
} from "lucide-react";
import { announcementApi } from "../lib/api";
import { formatDateTime, friendlyErrorMessage } from "../lib/utils";
import { useToast } from "../context/ToastContext";
import Modal, { ConfirmDialog } from "./Modal";
import Button from "./Button";

const CATEGORY_MAP = {
  contest: { icon: Trophy, color: "#f59e0b", label: "Contest" },
  important: { icon: AlertCircle, color: "#ef4444", label: "Important" },
  celebration: { icon: Sparkles, color: "#10b981", label: "Celebration" },
  general: { icon: Megaphone, color: "#3b82f6", label: "General" }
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
      toast.show(friendlyErrorMessage(err, "Failed to load announcements."), "error");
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
    setForm({
      title: item.title,
      message: item.message,
      category: item.category || "general",
      linkUrl: item.linkUrl || "",
      linkText: item.linkText || "",
      isPinnedBanner: Boolean(item.isPinnedBanner),
      expiresAt: toDateTimeLocalString(item.expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.show("Please enter an announcement title.", "error");
      return;
    }
    if (!form.message.trim()) {
      toast.show("Please enter an announcement message.", "error");
      return;
    }

    try {
      setSubmitting(true);
      if (editingId) {
        await announcementApi.updateAnnouncement(editingId, form);
        toast.show("Announcement updated successfully.", "success");
      } else {
        await announcementApi.createAnnouncement(form);
        toast.show("New announcement posted successfully.", "success");
      }

      setModalOpen(false);
      loadAnnouncements();
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.show(friendlyErrorMessage(err, "Failed to save announcement."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (item) => {
    try {
      await announcementApi.toggleAnnouncement(item._id);
      toast.show(`Announcement ${item.isActive ? "deactivated" : "activated"}.`, "success");
      loadAnnouncements();
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.show(friendlyErrorMessage(err, "Failed to update announcement state."), "error");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await announcementApi.deleteAnnouncement(deleteTarget._id);
      toast.show("Announcement deleted permanently.", "success");
      setDeleteTarget(null);
      loadAnnouncements();
      window.dispatchEvent(new Event("campuscode:announcements-updated"));
    } catch (err) {
      toast.show(friendlyErrorMessage(err, "Failed to delete announcement."), "error");
    }
  };

  return (
    <div className="card card-padded" style={{ marginTop: 24, marginBottom: 24 }}>
      {/* Header */}
      <div className="flex-between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
        <div>
          <strong style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
            <Megaphone size={18} style={{ color: "var(--primary)" }} />
            Campus Broadcasts &amp; Announcements
            {announcements.length > 0 && (
              <span className="text-secondary" style={{ fontSize: 13, fontWeight: "normal" }}>
                ({announcements.length} total)
              </span>
            )}
          </strong>
          <p className="text-secondary" style={{ fontSize: 12.5, margin: "4px 0 0 0" }}>
            Broadcast contest alerts, deadlines, and news. Pinned notices show as a top banner and stay accessible in the floating alert bell for 30 days.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={handleOpenCreate} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Plus size={15} />
          New Announcement
        </Button>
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
                          background: `${cat.color}22`,
                          color: cat.color,
                          fontSize: 11,
                          fontWeight: 600,
                          textTransform: "uppercase"
                        }}
                      >
                        <CatIcon size={12} />
                        {cat.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: 3 }}>
                        {item.title}
                        {item.isExpired && (
                          <span className="badge" style={{ marginLeft: 8, fontSize: 10, background: "rgba(239, 68, 68, 0.15)", color: "#ef4444" }}>
                            Expired
                          </span>
                        )}
                        {!item.isActive && (
                          <span className="badge" style={{ marginLeft: 6, fontSize: 10, background: "rgba(255, 255, 255, 0.08)", color: "var(--text-secondary)" }}>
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
                            color: "var(--accent)",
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
                        <span style={{ color: "#10b981", fontSize: 12, fontWeight: 500, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <CheckCircle2 size={13} /> Active Top
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>Bell only</span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: 11.5, color: "var(--text-primary)" }}>
                        <Clock size={11} style={{ display: "inline", marginRight: 4 }} />
                        {formatDateTime(item.expiresAt)}
                      </div>
                      <div style={{ fontSize: 10.5, color: "var(--text-secondary)", marginTop: 2 }}>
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
                            color: item.isActive ? "var(--warning)" : "var(--text-secondary)",
                            cursor: "pointer",
                            padding: 4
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
                            color: "var(--primary)",
                            cursor: "pointer",
                            padding: 4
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
                            color: "var(--danger)",
                            cursor: "pointer",
                            padding: 4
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
      {modalOpen && (
        <Modal
          title={editingId ? "Edit Announcement" : "Create Broadcast Announcement"}
          onClose={() => setModalOpen(false)}
        >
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

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Category
                </label>
                <select
                  className="input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="contest">🏆 Contest / Hackathon</option>
                  <option value="important">⚠️ Important / Deadline</option>
                  <option value="general">📢 General Notice</option>
                  <option value="celebration">🎉 Celebration / Winner</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                  Expires At <span style={{ color: "var(--danger)" }}>*</span>
                </label>
                <input
                  className="input"
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  required
                />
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

            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 12 }}>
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

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer", marginTop: 4 }}>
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
                color: "var(--text-secondary)",
                background: "rgba(59, 130, 246, 0.08)",
                border: "1px solid rgba(59, 130, 246, 0.2)",
                borderRadius: 8,
                padding: "8px 12px"
              }}
            >
              🔒 <strong>30-Day Auto Purge:</strong> When the expiry time passes, the top banner vanishes immediately. The notice stays accessible in the student's alert bell for 30 days before being automatically hard-deleted by MongoDB to maintain your free tier.
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
              <Button variant="secondary" onClick={() => setModalOpen(false)} type="button">
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={submitting}>
                {submitting ? "Saving..." : editingId ? "Update Announcement" : "Post Announcement"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete Announcement"
          message={`Are you sure you want to permanently delete "${deleteTarget.title}"? This cannot be undone.`}
          confirmLabel="Delete Permanently"
          variant="danger"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
