import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowsClockwise as RefreshCw, Trophy, Envelope as Mail, Phone, Code as Code2, PencilSimple as Pencil, Trash as Trash2, X, FloppyDisk as Save, ShieldCheck, ArrowSquareOut as ExternalLink, Lightning as Zap, ListChecks, Stack as Layers, Globe as Globe2, Warning as AlertTriangle } from "@phosphor-icons/react";
import { adminApi } from "../lib/api";
import { useToast } from "../context/ToastContext";
import Avatar from "../components/Avatar";
import Button from "../components/Button";
import Input from "../components/Input";
import StatCard from "../components/StatCard";
import Modal, { ConfirmDialog } from "../components/Modal";
import CampusLoader from "../components/CampusLoader";
import { ProfileCardSkeleton } from "../components/LoadingSkeleton";
import { ErrorState } from "../components/EmptyState";
import { formatNumber, formatRelativeTime, friendlyErrorMessage, leetcodeProfileUrl, codeforcesProfileUrl, hackerrankProfileUrl, codechefProfileUrl, geeksforgeeksProfileUrl, validateIndianMobile } from "../lib/utils";
import { BRANCHES } from "../lib/constants";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";
import { extractCleanHandle } from "../utils/handleUtils";

export default function AdminStudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsModalData, setStatsModalData] = useState({
    platform: "codeforces",
    totalSolved: 0,
    easySolved: 0,
    mediumSolved: 0,
    hardSolved: 0,
    rating: 0
  });
  const [statsSaving, setStatsSaving] = useState(false);

  const openEditStats = (platform, currentStats) => {
    setStatsModalData({
      platform,
      totalSolved: currentStats?.totalSolved ?? 0,
      easySolved: currentStats?.easySolved ?? 0,
      mediumSolved: currentStats?.mediumSolved ?? 0,
      hardSolved: currentStats?.hardSolved ?? 0,
      rating: currentStats?.rating ?? 0
    });
    setStatsModalOpen(true);
  };

  const handleSaveStats = async (e) => {
    e?.preventDefault();
    setStatsSaving(true);
    try {
      await adminApi.updatePlatformStats(id, {
        platform: statsModalData.platform,
        totalSolved: Number(statsModalData.totalSolved) || 0,
        easySolved: Number(statsModalData.easySolved) || 0,
        mediumSolved: Number(statsModalData.mediumSolved) || 0,
        hardSolved: Number(statsModalData.hardSolved) || 0,
        rating: Number(statsModalData.rating) || 0
      });
      toast.success(`${statsModalData.platform.toUpperCase()} stats updated and campus rankings recalculated!`);
      setStatsModalOpen(false);
      load();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Failed to update platform stats."));
    } finally {
      setStatsSaving(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi.studentDetail(id);
      setData(result);
    } catch (err) {
      setError(friendlyErrorMessage(err, "Unable to load this student."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    setSyncing(true);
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
        const errorDetails = failed.map((p) => `${p.name}: ${p.res.error || "failed"}`).join(" | ");
        if (synced.length > 0) {
          toast.error(`Partial sync — some platforms failed: ${errorDetails}`);
        } else {
          toast.error(`Sync error: ${errorDetails}`);
        }
      } else if (synced.length > 0) {
        toast.success("Student synced successfully across all linked platforms!");
      } else {
        toast.info("All linked platforms are already up to date.");
      }
      load();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to sync this student right now."));
    } finally {
      setSyncing(false);
    }
  };

  const startEditing = () => {
    setForm({
      name: data.user.name || "",
      year: String(data.user.year || ""),
      branch: data.user.branch || "Computer Science and Engineering",
      whatsappNumber: data.user.whatsappNumber || "",
      leetcodeUsername: data.user.leetcodeUsername || "",
      codeforcesUsername: data.user.codeforcesUsername || "",
      hackerrankUsername: data.user.hackerrankUsername || "",
      codechefUsername: data.user.codechefUsername || "",
      geeksforgeeksUsername: data.user.geeksforgeeksUsername || ""
    });
    setErrors({});
    setEditing(true);
  };

  const blockSpaceKey = (e) => {
    if (e.key === " " || e.key === "@") {
      e.preventDefault();
    }
  };

  const handlePasteNoSpace = (field) => (e) => {
    e.preventDefault();
    const rawPasted = e.clipboardData.getData("text") || "";
    const clean = extractCleanHandle(rawPasted) || rawPasted.replace(/[@\s]/g, "");
    setForm((f) => ({ ...f, [field]: clean }));
  };

  const updateField = (field) => (e) => {
    let val = e.target.value;
    if (
      field === "leetcodeUsername" ||
      field === "codeforcesUsername" ||
      field === "hackerrankUsername" ||
      field === "codechefUsername" ||
      field === "geeksforgeeksUsername"
    ) {
      val = val.replace(/[@\s]/g, "");
    }
    if (field === "whatsappNumber") {
      val = val.replace(/[^0-9]/g, "");
      if (val.length > 10) {
        if (val.length === 12 && val.startsWith("91")) {
          val = val.slice(2);
        } else if (val.length === 11 && val.startsWith("0")) {
          val = val.slice(1);
        } else {
          val = val.slice(0, 10);
        }
      }
    }
    setForm((f) => ({ ...f, [field]: val }));
  };

  const cleanHandle = (str) => extractCleanHandle(str) || null;

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = "Name must be at least 2 characters long.";
    if (!["1", "2", "3", "4", "5"].includes(String(form.year))) next.year = "Choose a year between 1 and 5.";
    const phoneCheck = validateIndianMobile(form.whatsappNumber);
    if (!phoneCheck.valid) {
      next.whatsappNumber = phoneCheck.message;
    }
    if (form.hackerrankUsername && form.hackerrankUsername.trim().length > 0) {
      const cleanHr = cleanHandle(form.hackerrankUsername);
      if (!cleanHr) {
        next.hackerrankUsername = `"${form.hackerrankUsername}" is a placeholder or invalid URL. Leave blank if the student has no account.`;
      } else if (!/^[a-zA-Z0-9_-]+$/.test(cleanHr)) {
        next.hackerrankUsername = "HackerRank handle can only contain letters, numbers, hyphens, and underscores.";
      }
    }

    const hasPlatform =
      cleanHandle(form.leetcodeUsername) ||
      cleanHandle(form.codeforcesUsername) ||
      cleanHandle(form.hackerrankUsername) ||
      cleanHandle(form.codechefUsername) ||
      cleanHandle(form.geeksforgeeksUsername);
    if (!hasPlatform) {
      next.leetcodeUsername = "At least one platform username (LeetCode, Codeforces, HackerRank, CodeChef, or GeeksforGeeks) is required.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSaveEdit = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await adminApi.updateStudent(id, {
        name: form.name.trim(),
        year: Number(form.year),
        branch: form.branch,
        whatsappNumber: validateIndianMobile(form.whatsappNumber).clean || form.whatsappNumber.trim(),
        leetcodeUsername: cleanHandle(form.leetcodeUsername),
        codeforcesUsername: cleanHandle(form.codeforcesUsername),
        hackerrankUsername: cleanHandle(form.hackerrankUsername),
        codechefUsername: cleanHandle(form.codechefUsername),
        geeksforgeeksUsername: cleanHandle(form.geeksforgeeksUsername)
      });
      toast.success("Student updated");
      setEditing(false);
      load();
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to update this student right now."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await adminApi.deleteStudent(id);
      toast.success("Student account deleted");
      navigate("/admin");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to delete this account right now."));
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="page container" style={{ maxWidth: 760, paddingTop: 40 }}>
        <CampusLoader message="Loading student details..." minHeight={340} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page container">
        <ErrorState description={error} onRetry={load} />
      </div>
    );
  }

  const { user, stats: lcStats, cfStats, hrStats, ccStats, gfgStats } = data;

  const lastSynced = [lcStats?.lastUpdated, cfStats?.lastUpdated, hrStats?.lastUpdated, ccStats?.lastUpdated, gfgStats?.lastUpdated]
    .filter(Boolean)
    .sort((a, b) => new Date(b) - new Date(a))[0];

  const totalPoints =
    (lcStats?.leetcodePoints || 0) +
    (cfStats?.codeforcesPoints || 0) +
    (hrStats?.hackerrankPoints || 0) +
    (ccStats?.codechefPoints || 0) +
    (gfgStats?.geeksforgeeksPoints || 0);

  const totalSolved =
    (lcStats?.totalSolved || 0) +
    (cfStats?.totalSolved || 0) +
    (hrStats?.totalSolved || 0) +
    (ccStats?.totalSolved || 0) +
    (gfgStats?.totalSolved || 0);

  const totalEasy =
    (lcStats?.easySolved || 0) +
    (cfStats?.easySolved || 0) +
    (hrStats?.easySolved || 0) +
    (ccStats?.easySolved || 0) +
    (gfgStats?.easySolved || 0);

  const totalMedium =
    (lcStats?.mediumSolved || 0) +
    (cfStats?.mediumSolved || 0) +
    (hrStats?.mediumSolved || 0) +
    (ccStats?.mediumSolved || 0) +
    (gfgStats?.mediumSolved || 0);

  const totalHard =
    (lcStats?.hardSolved || 0) +
    (cfStats?.hardSolved || 0) +
    (hrStats?.hardSolved || 0) +
    (ccStats?.hardSolved || 0) +
    (gfgStats?.hardSolved || 0);

  const linkedPlatformsCount = [
    user.leetcodeUsername,
    user.codeforcesUsername,
    user.hackerrankUsername,
    user.codechefUsername,
    user.geeksforgeeksUsername
  ].filter(Boolean).length;

  return (
    <div className="page container" style={{ maxWidth: 760, margin: "0 auto" }}>
      <button className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }} onClick={() => navigate("/admin")}>
        <ArrowLeft size={15} /> Back to Admin
      </button>

      <div className="card card-padded">
        <div className="profile-header">
          <Avatar src={user.profilePicture} name={user.name} size={72} />
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 20 }}>{user.name}</h2>
            <p className="text-secondary" style={{ fontSize: 13.5 }}>
              {user.sicId || "No SIC"} · {user.year ? (Number(user.year) === 5 ? "IMCA Final" : `Year ${user.year}`) : "Onboarding Incomplete"} · {user.branch || "Computer Science and Engineering"} · {user.role}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {!editing && (
              <Button variant="secondary" loading={syncing} onClick={handleSync}>
                <RefreshCw size={15} /> Sync Now
              </Button>
            )}
            {!editing && (
              <Button variant="secondary" onClick={startEditing}>
                <Pencil size={15} /> Edit
              </Button>
            )}
          </div>
        </div>

        {editing ? (
          <div style={{ marginTop: 8 }}>
            <Input label="Full name" value={form.name} onChange={updateField("name")} error={errors.name} />
            <div className="field">
              <label htmlFor="edit-year">Year</label>
              <select id="edit-year" className="input" value={form.year} onChange={updateField("year")}>
                <option value="1">Year 1</option>
                <option value="2">Year 2</option>
                <option value="3">Year 3</option>
                <option value="4">Year 4</option>
                <option value="5">IMCA Final (Year 5)</option>
              </select>
              {errors.year && <span className="field-error">{errors.year}</span>}
            </div>
            <div className="field">
              <label htmlFor="edit-branch">Branch</label>
              <select id="edit-branch" className="input" value={form.branch} onChange={updateField("branch")}>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="WhatsApp number"
              placeholder="e.g. 9876543210"
              value={form.whatsappNumber}
              onChange={updateField("whatsappNumber")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("whatsappNumber")}
              error={errors.whatsappNumber}
              maxLength={10}
              hint="10-digit Indian WhatsApp number starting with 6, 7, 8, or 9."
            />
            <Input
              label="LeetCode username"
              value={form.leetcodeUsername}
              onChange={updateField("leetcodeUsername")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("leetcodeUsername")}
              error={errors.leetcodeUsername}
              placeholder="e.g. neetcode"
              hint="Changing this resets this student's cached LeetCode stats until the next sync."
            />
            <Input
              label="Codeforces username"
              value={form.codeforcesUsername}
              onChange={updateField("codeforcesUsername")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("codeforcesUsername")}
              error={errors.codeforcesUsername}
              placeholder="e.g. tourist"
              hint="Changing this resets this student's cached Codeforces stats until the next sync."
            />
            <Input
              label="HackerRank username"
              value={form.hackerrankUsername}
              onChange={updateField("hackerrankUsername")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("hackerrankUsername")}
              error={errors.hackerrankUsername}
              placeholder="e.g. coder_99"
              hint="Changing this resets this student's cached HackerRank stats until the next sync."
            />
            <Input
              label="CodeChef username"
              value={form.codechefUsername}
              onChange={updateField("codechefUsername")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("codechefUsername")}
              error={errors.codechefUsername}
              placeholder="e.g. chef_coder"
              hint="Changing this resets this student's cached CodeChef stats until the next sync."
            />
            <Input
              label="GeeksforGeeks username"
              value={form.geeksforgeeksUsername}
              onChange={updateField("geeksforgeeksUsername")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("geeksforgeeksUsername")}
              error={errors.geeksforgeeksUsername}
              placeholder="e.g. gfg_coder"
              hint="Changing this resets this student's cached GeeksforGeeks stats until the next sync."
            />
            <div className="form-actions">
              <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                <X size={15} /> Cancel
              </Button>
              <Button variant="primary" onClick={handleSaveEdit} loading={saving}>
                <Save size={15} /> Save changes
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="summary-row">
              <span>
                <Mail size={13} style={{ marginRight: 6 }} /> Email
              </span>
              <span>{user.email}</span>
            </div>
            <div className="summary-row">
              <span>Branch</span>
              <span>{user.branch || "Computer Science and Engineering"}</span>
            </div>
            <div className="summary-row">
              <span>
                <Phone size={13} style={{ marginRight: 6 }} /> WhatsApp
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span>{user.whatsappNumber || "—"}</span>
                {user.whatsappNumber && !validateIndianMobile(user.whatsappNumber).valid && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 4,
                      backgroundColor: "rgba(239, 68, 68, 0.12)",
                      color: "#ef4444",
                      border: "1px solid rgba(239, 68, 68, 0.3)"
                    }}
                    title="Student registered with an absurd or invalid phone number"
                  >
                    Invalid / Absurd Number
                  </span>
                )}
                {user.whatsappNumber && validateIndianMobile(user.whatsappNumber).valid && (
                  <a
                    href={`https://wa.me/91${validateIndianMobile(user.whatsappNumber).clean}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 11.5,
                      color: "#10b981",
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 3,
                      fontWeight: 500
                    }}
                  >
                    Chat <ExternalLink size={11} />
                  </a>
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Code2 size={13} style={{ marginRight: 6 }} /> LeetCode Username
              </span>
              <span>
                {user.leetcodeUsername ? (
                  <a
                    href={leetcodeProfileUrl(user.leetcodeUsername)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    @{user.leetcodeUsername} <ExternalLink size={12} />
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Code2 size={13} style={{ marginRight: 6 }} /> Codeforces Username
              </span>
              <span>
                {user.codeforcesUsername ? (
                  <a
                    href={codeforcesProfileUrl(user.codeforcesUsername)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    @{user.codeforcesUsername} <ExternalLink size={12} />
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Code2 size={13} style={{ marginRight: 6 }} /> HackerRank Username
              </span>
              <span>
                {user.hackerrankUsername ? (
                  <a
                    href={hackerrankProfileUrl(user.hackerrankUsername)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    @{user.hackerrankUsername} <ExternalLink size={12} />
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Code2 size={13} style={{ marginRight: 6 }} /> CodeChef Username
              </span>
              <span>
                {user.codechefUsername ? (
                  <a
                    href={codechefProfileUrl(user.codechefUsername)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    @{user.codechefUsername} <ExternalLink size={12} />
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Code2 size={13} style={{ marginRight: 6 }} /> GeeksforGeeks Username
              </span>
              <span>
                {user.geeksforgeeksUsername ? (
                  <a
                    href={geeksforgeeksProfileUrl(user.geeksforgeeksUsername)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    @{user.geeksforgeeksUsername} <ExternalLink size={12} />
                  </a>
                ) : (
                  "—"
                )}
              </span>
            </div>
            <div className="summary-row">
              <span>
                <Trophy size={13} style={{ marginRight: 6 }} /> Last Synced
              </span>
              <span>{formatRelativeTime(lastSynced)}</span>
            </div>
            <div className="summary-row">
              <span>
                <ShieldCheck size={13} style={{ marginRight: 6 }} /> Terms Accepted
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span className="badge badge-success" style={{ padding: "2px 8px", fontSize: 11 }}>Accepted</span>
                <span>
                  {new Date(user.termsAcceptedAt || user.createdAt || Date.now()).toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short"
                  })}
                </span>
              </span>
            </div>
          </>
        )}
      </div>

      {
        // OVERALL CAMPUS PERFORMANCE
      }
      <div style={{ marginTop: 24 }}>
        <h3 style={{ fontSize: 16, marginBottom: 12, color: "var(--text-secondary)" }}>
          Overall Campus Performance
        </h3>
        <div className="stat-grid">
          <StatCard icon={Zap} label="Total Points" value={formatNumber(totalPoints)} accent="var(--gold)" />
          <StatCard icon={ListChecks} label="Total Solved" value={formatNumber(totalSolved)} accent="var(--accent)" />
          <StatCard icon={Layers} label="Easy / Med / Hard" value={`${totalEasy} / ${totalMedium} / ${totalHard}`} accent="var(--success)" />
          <StatCard
            icon={Globe2}
            label="Linked Platforms"
            value={linkedPlatformsCount ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {user.leetcodeUsername && <LeetCodeIcon size={16} />}
                {user.codeforcesUsername && <CodeforcesIcon size={16} />}
                {user.hackerrankUsername && <HackerRankIcon size={16} />}
                {user.codechefUsername && <CodeChefIcon size={16} />}
                {user.geeksforgeeksUsername && <GeeksforGeeksIcon size={16} />}
              </span>
            ) : "None"}
            accent="var(--violet)"
          />
        </div>
      </div>

      {
        // PLATFORM BREAKDOWN CARDS
      }
      <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        {
          // 1. LEETCODE CARD
        }
        <div className="card card-padded" style={{ borderLeft: "4px solid #FFA116" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <LeetCodeIcon size={24} />
              <div>
                <h4 style={{ fontSize: 16, margin: 0 }}>LeetCode</h4>
                {user.leetcodeUsername ? (
                  <span className="text-secondary" style={{ fontSize: 13 }}>
                    @{user.leetcodeUsername} {lcStats?.leetcodeRank ? `· Global #${formatNumber(lcStats.leetcodeRank)}` : ""}
                  </span>
                ) : (
                  <span className="text-secondary" style={{ fontSize: 13 }}>Not linked</span>
                )}
              </div>
            </div>
            {user.leetcodeUsername && leetcodeProfileUrl(user.leetcodeUsername) && (
              <a
                href={leetcodeProfileUrl(user.leetcodeUsername)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
              >
                Profile <ExternalLink size={13} />
              </a>
            )}
          </div>

          {user.leetcodeUsername ? (
            lcStats ? (
              <>
                {lcStats.lastSyncStatus === "failed" && (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                      borderRadius: 8,
                      padding: "8px 12px",
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: "var(--danger)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>Sync failed: {lcStats.lastSyncError || "Profile does not exist or handle is invalid."}</span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Total Solved</div>
                    <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>{formatNumber(lcStats.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Easy (1 pt)</div>
                    <strong style={{ fontSize: 16, color: "var(--success)" }}>{formatNumber(lcStats.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Med (2 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--warning)" }}>{formatNumber(lcStats.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Hard (3 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--danger, #ef4444)" }}>{formatNumber(lcStats.hardSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Points</div>
                    <strong style={{ fontSize: 16, color: "var(--gold)" }}>{formatNumber(lcStats.leetcodePoints)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
                Profile linked but waiting for first sync. Click "Sync Now" to fetch stats.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
              This student has not linked a LeetCode profile.
            </p>
          )}
        </div>

        {
          // 2. CODEFORCES CARD
        }
        <div className="card card-padded" style={{ borderLeft: "4px solid #318CE7" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <CodeforcesIcon size={24} />
              <div>
                <h4 style={{ fontSize: 16, margin: 0 }}>Codeforces</h4>
                {user.codeforcesUsername ? (
                  <span className="text-secondary" style={{ fontSize: 13 }}>
                    @{user.codeforcesUsername} {cfStats?.rating ? `· Rating ${cfStats.rating} (${cfStats.rank || "unrated"})` : ""}
                  </span>
                ) : (
                  <span className="text-secondary" style={{ fontSize: 13 }}>Not linked</span>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {user.codeforcesUsername && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditStats("codeforces", cfStats)}
                  style={{ fontSize: 12, padding: "4px 8px" }}
                >
                  <Pencil size={12} /> Edit Stats
                </button>
              )}
              {user.codeforcesUsername && codeforcesProfileUrl(user.codeforcesUsername) && (
                <a
                  href={codeforcesProfileUrl(user.codeforcesUsername)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>

          {user.codeforcesUsername ? (
            cfStats ? (
              <>
                {cfStats.lastSyncStatus === "failed" && (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                      borderRadius: 8,
                      padding: "8px 12px",
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: "var(--danger)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>Sync failed: {cfStats.lastSyncError || "Profile does not exist or handle is invalid."}</span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Total Solved</div>
                    <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>{formatNumber(cfStats.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Easy (≤ 1200)</div>
                    <strong style={{ fontSize: 16, color: "var(--success)" }}>{formatNumber(cfStats.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Med (1201–1699)</div>
                    <strong style={{ fontSize: 16, color: "var(--warning)" }}>{formatNumber(cfStats.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Hard (≥ 1700)</div>
                    <strong style={{ fontSize: 16, color: "var(--danger, #ef4444)" }}>{formatNumber(cfStats.hardSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Points</div>
                    <strong style={{ fontSize: 16, color: "var(--gold)" }}>{formatNumber(cfStats.codeforcesPoints)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
                Profile linked but waiting for first sync. Click "Sync Now" to fetch stats.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
              This student has not linked a Codeforces profile.
            </p>
          )}
        </div>

        {
          // 3. HACKERRANK CARD
        }
        <div className="card card-padded" style={{ borderLeft: "4px solid #2EC866" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <HackerRankIcon size={24} />
              <div>
                <h4 style={{ fontSize: 16, margin: 0 }}>HackerRank</h4>
                {user.hackerrankUsername ? (
                  <span className="text-secondary" style={{ fontSize: 13 }}>
                    @{user.hackerrankUsername} {hrStats?.ranking ? `· Global #${formatNumber(hrStats.ranking)}` : ""}
                  </span>
                ) : (
                  <span className="text-secondary" style={{ fontSize: 13 }}>Not linked</span>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {user.hackerrankUsername && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditStats("hackerrank", hrStats)}
                  style={{ fontSize: 12, padding: "4px 8px" }}
                >
                  <Pencil size={12} /> Edit Stats
                </button>
              )}
              {user.hackerrankUsername && hackerrankProfileUrl(user.hackerrankUsername) && (
                <a
                  href={hackerrankProfileUrl(user.hackerrankUsername)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  Profile <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>

          {user.hackerrankUsername ? (
            hrStats ? (
              <>
                {hrStats.lastSyncStatus === "failed" && (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                      borderRadius: 8,
                      padding: "8px 12px",
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: "var(--danger)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>Sync failed: {hrStats.lastSyncError || "Profile does not exist or handle is invalid."}</span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Total Solved</div>
                    <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>{formatNumber(hrStats.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Easy (1 pt)</div>
                    <strong style={{ fontSize: 16, color: "var(--success)" }}>{formatNumber(hrStats.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Med (2 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--warning)" }}>{formatNumber(hrStats.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Hard (3 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--danger, #ef4444)" }}>{formatNumber(hrStats.hardSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Points</div>
                    <strong style={{ fontSize: 16, color: "var(--gold)" }}>{formatNumber(hrStats.hackerrankPoints)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
                Profile linked but waiting for first sync. Click "Sync Now" to fetch stats.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
              This student has not linked a HackerRank profile.
            </p>
          )}
        </div>

        {
          // 4. CODECHEF CARD
        }
        <div className="card card-padded" style={{ borderLeft: "4px solid #5B4638" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <CodeChefIcon size={24} />
              <div>
                <h4 style={{ fontSize: 16, margin: 0 }}>CodeChef</h4>
                {user.codechefUsername ? (
                  <span className="text-secondary" style={{ fontSize: 13 }}>
                    @{user.codechefUsername} {ccStats?.stars ? `· ${ccStats.stars}` : ""} {ccStats?.rating ? `· Rating ${ccStats.rating}` : ""} {ccStats?.globalRank ? `· Global #${formatNumber(ccStats.globalRank)}` : ""}
                  </span>
                ) : (
                  <span className="text-secondary" style={{ fontSize: 13 }}>Not linked</span>
                )}
              </div>
            </div>
            {user.codechefUsername && codechefProfileUrl(user.codechefUsername) && (
              <a
                href={codechefProfileUrl(user.codechefUsername)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
              >
                Profile <ExternalLink size={13} />
              </a>
            )}
          </div>

          {user.codechefUsername ? (
            ccStats ? (
              <>
                {ccStats.lastSyncStatus === "failed" && (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                      borderRadius: 8,
                      padding: "8px 12px",
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: "var(--danger)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>Sync failed: {ccStats.lastSyncError || "Profile does not exist or handle is invalid."}</span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Total Solved</div>
                    <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>{formatNumber(ccStats.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Easy (1 pt)</div>
                    <strong style={{ fontSize: 16, color: "var(--success)" }}>{formatNumber(ccStats.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Med (2 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--warning)" }}>{formatNumber(ccStats.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Points</div>
                    <strong style={{ fontSize: 16, color: "var(--gold)" }}>{formatNumber(ccStats.codechefPoints)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
                Profile linked but waiting for first sync. Click "Sync Now" to fetch stats.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
              This student has not linked a CodeChef profile.
            </p>
          )}
        </div>

        {
          // 5. GEEKSFORGEEKS CARD
        }
        <div className="card card-padded" style={{ borderLeft: "4px solid #2F8D46" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <GeeksforGeeksIcon size={24} />
              <div>
                <h4 style={{ fontSize: 16, margin: 0 }}>GeeksforGeeks</h4>
                {user.geeksforgeeksUsername ? (
                  <span className="text-secondary" style={{ fontSize: 13 }}>
                    @{user.geeksforgeeksUsername} {gfgStats?.codingScore != null ? `· Score ${gfgStats.codingScore}` : ""} {gfgStats?.instituteRank ? `· College Rank #${formatNumber(gfgStats.instituteRank)}` : ""}
                  </span>
                ) : (
                  <span className="text-secondary" style={{ fontSize: 13 }}>Not linked</span>
                )}
              </div>
            </div>
            {user.geeksforgeeksUsername && geeksforgeeksProfileUrl(user.geeksforgeeksUsername) && (
              <a
                href={geeksforgeeksProfileUrl(user.geeksforgeeksUsername)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
              >
                Profile <ExternalLink size={13} />
              </a>
            )}
          </div>

          {user.geeksforgeeksUsername ? (
            gfgStats ? (
              <>
                {gfgStats.lastSyncStatus === "failed" && (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                      borderRadius: 8,
                      padding: "8px 12px",
                      marginBottom: 12,
                      fontSize: 12.5,
                      color: "var(--danger)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>Sync failed: {gfgStats.lastSyncError || "Profile does not exist or handle is invalid."}</span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Total Solved</div>
                    <strong style={{ fontSize: 16, color: "var(--text-primary)" }}>{formatNumber(gfgStats.totalSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Easy (1 pt)</div>
                    <strong style={{ fontSize: 16, color: "var(--success)" }}>{formatNumber(gfgStats.easySolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Med (2 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--warning)" }}>{formatNumber(gfgStats.mediumSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Hard (3 pts)</div>
                    <strong style={{ fontSize: 16, color: "var(--danger, #ef4444)" }}>{formatNumber(gfgStats.hardSolved)}</strong>
                  </div>
                  <div className="card" style={{ padding: "10px 12px", background: "var(--surface-muted)" }}>
                    <div className="text-secondary" style={{ fontSize: 11.5 }}>Points</div>
                    <strong style={{ fontSize: 16, color: "var(--gold)" }}>{formatNumber(gfgStats.geeksforgeeksPoints)}</strong>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
                Profile linked but waiting for first sync. Click "Sync Now" to fetch stats.
              </p>
            )
          ) : (
            <p className="text-secondary" style={{ fontSize: 13, margin: 0 }}>
              This student has not linked a GeeksforGeeks profile.
            </p>
          )}
        </div>
      </div>

      <div className="card card-padded mt-lg" style={{ borderColor: "rgba(248, 113, 113, 0.3)" }}>
        <div className="flex-between" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <strong style={{ fontSize: 15 }}>Danger zone</strong>
            <p className="text-secondary" style={{ fontSize: 13.5, marginTop: 4 }}>
              Permanently deletes this student's account, cached stats, and active sessions.
              This cannot be undone.
            </p>
          </div>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} /> Delete Account
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this student's account?"
        description={`This permanently removes ${user.name}'s account, profile picture, cached platform stats, and active login sessions. This cannot be undone.`}
        confirmLabel="Delete Account"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteOpen(false)}
      />

      <Modal open={statsModalOpen} onClose={() => !statsSaving && setStatsModalOpen(false)}>
        <form onSubmit={handleSaveStats} style={{ maxWidth: 460, width: "100%", padding: "4px" }}>
          <h3 style={{ margin: "0 0 10px 0", fontSize: 18, textTransform: "capitalize" }}>
            Edit {statsModalData.platform} Stats
          </h3>
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 16px 0" }}>
            Adjust verified stats for students whose submissions were completed in university group mashups, private contests, or offline.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Input
              label="Total Solved Problems"
              type="number"
              min="0"
              value={statsModalData.totalSolved}
              onChange={(e) => setStatsModalData({ ...statsModalData, totalSolved: e.target.value })}
              required
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              <Input
                label="Easy"
                type="number"
                min="0"
                value={statsModalData.easySolved}
                onChange={(e) => setStatsModalData({ ...statsModalData, easySolved: e.target.value })}
              />
              <Input
                label="Medium"
                type="number"
                min="0"
                value={statsModalData.mediumSolved}
                onChange={(e) => setStatsModalData({ ...statsModalData, mediumSolved: e.target.value })}
              />
              <Input
                label="Hard"
                type="number"
                min="0"
                value={statsModalData.hardSolved}
                onChange={(e) => setStatsModalData({ ...statsModalData, hardSolved: e.target.value })}
              />
            </div>
            {statsModalData.platform === "codeforces" && (
              <Input
                label="Contest Rating"
                type="number"
                min="0"
                value={statsModalData.rating}
                onChange={(e) => setStatsModalData({ ...statsModalData, rating: e.target.value })}
              />
            )}
          </div>

          <div className="modal-actions" style={{ marginTop: 22, display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button variant="secondary" type="button" onClick={() => setStatsModalOpen(false)} disabled={statsSaving}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={statsSaving}>
              Save Stats
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
