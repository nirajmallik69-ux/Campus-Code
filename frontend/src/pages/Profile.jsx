import { useEffect, useRef, useState } from "react";
import { Camera, FloppyDisk as Save, Warning as AlertTriangle } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { studentApi } from "../lib/api";
import Avatar from "../components/Avatar";
import Input from "../components/Input";
import LockedField from "../components/LockedField";
import Button from "../components/Button";
import Modal from "../components/Modal";
import { friendlyErrorMessage, validateProfilePicture, validateIndianMobile } from "../lib/utils";
import { BRANCHES, DEFAULT_BRANCH } from "../lib/constants";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";
import { extractCleanHandle } from "../utils/handleUtils";

const CONTACT_ADMIN_MESSAGE =
  "This can't be changed here. Please contact an admin via the Dashboard page to make this change.";

export default function Profile() {
  const { user, updateProfile, refreshUser } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    name: user?.name || "",
    year: user?.year ? String(user.year) : "",
    branch: user?.branch || DEFAULT_BRANCH,
    whatsappNumber: user?.whatsappNumber || "",
    leetcodeUsername: user?.leetcodeUsername || "",
    codeforcesUsername: user?.codeforcesUsername || "",
    hackerrankUsername: user?.hackerrankUsername || "",
    codechefUsername: user?.codechefUsername || "",
    geeksforgeeksUsername: user?.geeksforgeeksUsername || ""
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingHandles, setPendingHandles] = useState([]);
  const syncedUserId = useRef(null);

  useEffect(() => {
    if (user && syncedUserId.current !== (user.id || user._id || user.sicId)) {
      syncedUserId.current = user.id || user._id || user.sicId;
      setForm({
        name: user.name || "",
        year: user.year ? String(user.year) : "",
        branch: user.branch || DEFAULT_BRANCH,
        whatsappNumber: user.whatsappNumber || "",
        leetcodeUsername: user.leetcodeUsername || "",
        codeforcesUsername: user.codeforcesUsername || "",
        hackerrankUsername: user.hackerrankUsername || "",
        codechefUsername: user.codechefUsername || "",
        geeksforgeeksUsername: user.geeksforgeeksUsername || ""
      });
    }
  }, [user]);

  const capitalizeName = (str) => {
    return str.replace(/(?:^|\s)\S/g, (char) => char.toUpperCase());
  };

  const blockSpaceKey = (e) => {
    if (e.key === " " || e.key === "@") {
      e.preventDefault();
    }
  };

  const handlePasteNoSpace = (field) => (e) => {
    e.preventDefault();
    const rawPasted = e.clipboardData.getData("text") || "";
    const clean =
      field === "whatsappNumber"
        ? rawPasted.replace(/[^0-9]/g, "")
        : extractCleanHandle(rawPasted) || rawPasted.replace(/[@\s]/g, "");
    setForm((f) => ({ ...f, [field]: clean }));
  };

  const update = (field) => (e) => {
    let value = e.target.value;
    if (field === "name") {
      value = capitalizeName(value);
    }
    if (
      field === "leetcodeUsername" ||
      field === "codeforcesUsername" ||
      field === "hackerrankUsername" ||
      field === "codechefUsername" ||
      field === "geeksforgeeksUsername"
    ) {
      value = value.replace(/[@\s]/g, "");
    }
    if (field === "whatsappNumber") {
      value = value.replace(/[^0-9]/g, "");
      if (value.length > 10) {
        if (value.length === 12 && value.startsWith("91")) {
          value = value.slice(2);
        } else if (value.length === 11 && value.startsWith("0")) {
          value = value.slice(1);
        } else {
          value = value.slice(0, 10);
        }
      }
    }
    setForm((f) => ({ ...f, [field]: value }));
  };

  const dirty =
    form.name !== (user?.name || "") ||
    form.year !== (user?.year ? String(user.year) : "") ||
    form.branch !== (user?.branch || DEFAULT_BRANCH) ||
    form.whatsappNumber !== (user?.whatsappNumber || "") ||
    (!user?.leetcodeUsername && form.leetcodeUsername !== (user?.leetcodeUsername || "")) ||
    (!user?.codeforcesUsername && form.codeforcesUsername !== (user?.codeforcesUsername || "")) ||
    (!user?.hackerrankUsername && form.hackerrankUsername !== (user?.hackerrankUsername || "")) ||
    (!user?.codechefUsername && form.codechefUsername !== (user?.codechefUsername || "")) ||
    (!user?.geeksforgeeksUsername && form.geeksforgeeksUsername !== (user?.geeksforgeeksUsername || ""));

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = "Name must be at least 2 characters long.";
    const maxYear = form.branch === "IMCA" || /MIM/.test(user?.sicId || "") ? 5 : form.branch === "MCA" ? 2 : 4;
    const y = Number(form.year);
    if (!Number.isInteger(y) || y < 1 || y > maxYear) next.year = "Choose your year.";
    if (!BRANCHES.includes(form.branch)) next.branch = "Select your branch.";
    const phoneCheck = validateIndianMobile(form.whatsappNumber);
    if (!phoneCheck.valid) {
      next.whatsappNumber = phoneCheck.message;
    }
    if (!user?.hackerrankUsername && form.hackerrankUsername && form.hackerrankUsername.trim().length > 0) {
      const cleanHr = extractCleanHandle(form.hackerrankUsername);
      if (!cleanHr) {
        next.hackerrankUsername = `"${form.hackerrankUsername}" is a placeholder or invalid URL.`;
      } else if (!/^[a-zA-Z0-9_-]+$/.test(cleanHr)) {
        next.hackerrankUsername = "HackerRank handle can only contain letters, numbers, hyphens, and underscores.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const performSave = async () => {
    setSaving(true);
    try {
      const payload = {
        name: capitalizeName(form.name).trim().replace(/\s+/g, " "),
        year: Number(form.year),
        branch: form.branch || DEFAULT_BRANCH,
        whatsappNumber: validateIndianMobile(form.whatsappNumber).clean || form.whatsappNumber.trim()
      };
      const cleanHandle = (str) => extractCleanHandle(str) || "";
      if (!user?.leetcodeUsername && cleanHandle(form.leetcodeUsername)) {
        payload.leetcodeUsername = cleanHandle(form.leetcodeUsername);
      }
      if (!user?.codeforcesUsername && cleanHandle(form.codeforcesUsername)) {
        payload.codeforcesUsername = cleanHandle(form.codeforcesUsername);
      }
      if (!user?.hackerrankUsername && cleanHandle(form.hackerrankUsername)) {
        payload.hackerrankUsername = cleanHandle(form.hackerrankUsername);
      }
      if (!user?.codechefUsername && cleanHandle(form.codechefUsername)) {
        payload.codechefUsername = cleanHandle(form.codechefUsername);
      }
      if (!user?.geeksforgeeksUsername && cleanHandle(form.geeksforgeeksUsername)) {
        payload.geeksforgeeksUsername = cleanHandle(form.geeksforgeeksUsername);
      }

      await updateProfile(payload);
      await refreshUser();
      toast.success("Profile updated");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to update your profile right now."));
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const newHandles = [];
    const cleanLc = extractCleanHandle(form.leetcodeUsername);
    if (!user?.leetcodeUsername && cleanLc) {
      newHandles.push({ platform: "LeetCode", icon: <LeetCodeIcon size={16} />, username: cleanLc });
    }
    const cleanCf = extractCleanHandle(form.codeforcesUsername);
    if (!user?.codeforcesUsername && cleanCf) {
      newHandles.push({ platform: "Codeforces", icon: <CodeforcesIcon size={16} />, username: cleanCf });
    }
    const cleanHr = extractCleanHandle(form.hackerrankUsername);
    if (!user?.hackerrankUsername && cleanHr) {
      newHandles.push({ platform: "HackerRank", icon: <HackerRankIcon size={16} />, username: cleanHr });
    }
    const cleanCc = extractCleanHandle(form.codechefUsername);
    if (!user?.codechefUsername && cleanCc) {
      newHandles.push({ platform: "CodeChef", icon: <CodeChefIcon size={16} />, username: cleanCc });
    }
    const cleanGfg = extractCleanHandle(form.geeksforgeeksUsername);
    if (!user?.geeksforgeeksUsername && cleanGfg) {
      newHandles.push({ platform: "GeeksforGeeks", icon: <GeeksforGeeksIcon size={16} />, username: cleanGfg });
    }

    if (newHandles.length > 0) {
      setPendingHandles(newHandles);
      setConfirmOpen(true);
      return;
    }

    performSave();
  };

  const handlePickFile = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validateProfilePicture(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    setUploading(true);

    try {
      await studentApi.uploadProfilePicture(user.sicId, file);
      await refreshUser();
      toast.success("Profile picture updated");
    } catch (err) {
      toast.error(friendlyErrorMessage(err, "Unable to upload your profile picture right now."));
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
      setPreviewUrl(null);
    }
  };

  const handleLockedFieldClick = () => toast.info(CONTACT_ADMIN_MESSAGE);

  return (
    <div className="page container" style={{ maxWidth: 720, margin: "0 auto" }}>
      <div className="page-header">
        <span className="eyebrow">My Profile</span>
        <h1>Account settings</h1>
      </div>

      <div className="card card-padded">
        <div className="profile-header">
          <div className="profile-avatar-wrap">
            <Avatar src={previewUrl || user?.profilePicture} name={user?.name} size={84} />
            <button
              className="avatar-upload-btn"
              onClick={handlePickFile}
              disabled={uploading}
              aria-label="Change profile picture"
              type="button"
            >
              {uploading ? <span className="spinner" /> : <Camera size={14} />}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handleFileChange}
            />
          </div>
          <div>
            <h2 style={{ fontSize: 20 }}>{user?.name}</h2>
            <p className="text-secondary" style={{ fontSize: 13.5 }}>
              JPG, PNG or WebP · up to 500 KB
            </p>
          </div>
        </div>

        <form onSubmit={handleSave}>
          <div className="profile-fields">
            <div className="field full">
              <LockedField label="Email" value={user?.email} onClick={handleLockedFieldClick} />
            </div>
            <div className="field full">
              <LockedField label="SIC ID" value={user?.sicId} onClick={handleLockedFieldClick} />
            </div>
            <div className="field full">
              {user?.leetcodeUsername ? (
                <LockedField
                  label="LeetCode username"
                  value={user.leetcodeUsername}
                  onClick={handleLockedFieldClick}
                />
              ) : (
                <Input
                  label="LeetCode username"
                  placeholder="e.g. neetcode"
                  value={form.leetcodeUsername}
                  onChange={update("leetcodeUsername")}
                  onKeyDown={blockSpaceKey}
                  onPaste={handlePasteNoSpace("leetcodeUsername")}
                  hint="Once saved, this field locks. Contact an admin if you need to change it."
                />
              )}
            </div>

            <div className="field full">
              {user?.codeforcesUsername ? (
                <LockedField
                  label="Codeforces username"
                  value={user.codeforcesUsername}
                  onClick={handleLockedFieldClick}
                />
              ) : (
                <Input
                  label="Codeforces username"
                  placeholder="e.g. tourist"
                  value={form.codeforcesUsername}
                  onChange={update("codeforcesUsername")}
                  onKeyDown={blockSpaceKey}
                  onPaste={handlePasteNoSpace("codeforcesUsername")}
                  hint="Once saved, this field locks. Contact an admin if you need to change it."
                />
              )}
            </div>

            <div className="field full">
              {user?.hackerrankUsername ? (
                <LockedField
                  label="HackerRank username"
                  value={user.hackerrankUsername}
                  onClick={handleLockedFieldClick}
                />
              ) : (
                <Input
                  label="HackerRank username"
                  placeholder="e.g. coder_99"
                  value={form.hackerrankUsername}
                  onChange={update("hackerrankUsername")}
                  onKeyDown={blockSpaceKey}
                  onPaste={handlePasteNoSpace("hackerrankUsername")}
                  hint="Once saved, this field locks. Contact an admin if you need to change it."
                />
              )}
            </div>

            <div className="field full">
              {user?.codechefUsername ? (
                <LockedField
                  label="CodeChef username"
                  value={user.codechefUsername}
                  onClick={handleLockedFieldClick}
                />
              ) : (
                <Input
                  label="CodeChef username"
                  placeholder="e.g. chef_coder"
                  value={form.codechefUsername}
                  onChange={update("codechefUsername")}
                  onKeyDown={blockSpaceKey}
                  onPaste={handlePasteNoSpace("codechefUsername")}
                  hint="Once saved, this field locks. Contact an admin if you need to change it."
                />
              )}
            </div>

            <div className="field full">
              {user?.geeksforgeeksUsername ? (
                <LockedField
                  label="GeeksforGeeks username"
                  value={user.geeksforgeeksUsername}
                  onClick={handleLockedFieldClick}
                />
              ) : (
                <Input
                  label="GeeksforGeeks username"
                  placeholder="e.g. gfg_coder"
                  value={form.geeksforgeeksUsername}
                  onChange={update("geeksforgeeksUsername")}
                  onKeyDown={blockSpaceKey}
                  onPaste={handlePasteNoSpace("geeksforgeeksUsername")}
                  hint="Once saved, this field locks. Contact an admin if you need to change it."
                />
              )}
            </div>

            <Input
              label="Full name"
              value={form.name}
              onChange={update("name")}
              error={errors.name}
              autoCapitalize="words"
            />

            <div className="field">
              <label htmlFor="year">Year</label>
              <select id="year" className="input" value={form.year} onChange={update("year")}>
                {Array.from({ length: (() => {
                  const clean = (user?.sicId || "").trim().toUpperCase();
                  const match = clean.match(/^(\d{2})([A-Z]+?)(\d+)$/);
                  const letters = match ? match[2] : "";
                  if (letters.includes("MIM") || form.branch === "IMCA") return 5;
                  if (letters.includes("MMA") || form.branch === "MCA") return 2;
                  return 4;
                })() }, (_, i) => i + 1).map((y) => (
                  <option key={y} value={String(y)}>
                    {y === 5 ? "IMCA Final (Year 5)" : `Year ${y}`}
                  </option>
                ))}
              </select>
              <span className="field-hint" style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4, display: "block" }}>
                You can adjust your academic year here if you have a year-back.
              </span>
              {errors.year && <span className="field-error">{errors.year}</span>}
            </div>

            <div className="field">
              <label htmlFor="branch">Branch</label>
              <select id="branch" className="input" value={form.branch} onChange={update("branch")}>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {errors.branch && <span className="field-error">{errors.branch}</span>}
            </div>

            <Input
              label="WhatsApp number"
              placeholder="e.g. 9876543210"
              value={form.whatsappNumber}
              onChange={update("whatsappNumber")}
              onKeyDown={blockSpaceKey}
              onPaste={handlePasteNoSpace("whatsappNumber")}
              error={errors.whatsappNumber}
              maxLength={10}
              hint="10-digit Indian WhatsApp number starting with 6, 7, 8, or 9."
            />
          </div>

          <Button type="submit" variant="primary" loading={saving} disabled={!dirty} style={{ marginTop: 8 }}>
            <Save size={16} /> Save changes
          </Button>
        </form>
      </div>

      <Modal open={confirmOpen} onClose={() => !saving && setConfirmOpen(false)}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "rgba(234, 179, 8, 0.15)",
              color: "#eab308",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}
          >
            <AlertTriangle size={24} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Confirm Coding Usernames</h3>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>Permanent lock confirmation</p>
          </div>
        </div>

        <div
          style={{
            background: "rgba(234, 179, 8, 0.08)",
            border: "1px solid rgba(234, 179, 8, 0.25)",
            borderRadius: "var(--radius-md)",
            padding: "12px 14px",
            marginBottom: 16,
            fontSize: 13,
            color: "var(--text-primary)",
            lineHeight: 1.55
          }}
        >
          ⚠️ <strong>Permanent Lock Warning:</strong> Once saved, these newly entered username(s) will be <strong>permanently locked</strong> to your account. You will not be able to edit them yourself, and any changes will require contacting an administrator.
        </div>

        <div
          style={{
            background: "var(--surface-3)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            padding: "12px 16px",
            marginBottom: 20
          }}
        >
          {pendingHandles.map((h, idx) => (
            <div
              key={h.platform}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "8px 0",
                fontSize: 13.5,
                borderBottom: idx < pendingHandles.length - 1 ? "1px solid var(--border-subtle)" : "none"
              }}
            >
              <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ display: "inline-flex", alignItems: "center" }}>{h.icon}</span> {h.platform}
              </span>
              <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                {h.username}
              </span>
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={performSave} loading={saving}>
            Confirm & Save
          </Button>
        </div>
      </Modal>
    </div>
  );
}
