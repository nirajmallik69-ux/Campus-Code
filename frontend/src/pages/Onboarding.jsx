import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Check, CaretRight as ChevronRight, CaretLeft as ChevronLeft, Warning as AlertTriangle, Info } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Input from "../components/Input";
import LockedField from "../components/LockedField";
import Button from "../components/Button";
import Modal from "../components/Modal";
import { friendlyErrorMessage, validateIndianMobile } from "../lib/utils";
import { BRANCHES, DEFAULT_BRANCH } from "../lib/constants";
import { LeetCodeIcon, CodeforcesIcon, HackerRankIcon, CodeChefIcon, GeeksforGeeksIcon } from "../components/PlatformIcons";
import { extractCleanHandle } from "../utils/handleUtils";

const STEPS = ["Your Identity", "Your Coding Profile", "Finish"];

export default function Onboarding() {
  const { user, completeProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    sicId: "",
    year: "",
    branch: DEFAULT_BRANCH,
    whatsappNumber: "",
    leetcodeUsername: "",
    codeforcesUsername: "",
    hackerrankUsername: "",
    codechefUsername: "",
    geeksforgeeksUsername: ""
  });

  const capitalizeName = (str) => {
    return str.replace(/(?:^|\s)\S/g, (char) => char.toUpperCase());
  };

  const deriveYearFromSic = (sicId, branch) => {
    if (!sicId || typeof sicId !== "string") return null;
    const clean = sicId.trim().toUpperCase();
    const match = clean.match(/^(\d{2})([A-Z]+?)(\d+)$/);
    if (!match) return null;

    const admit = 2000 + parseInt(match[1], 10);
    const letters = match[2];
    const isImca = letters.includes("MIM") || branch === "IMCA";
    const isMca = !isImca && (letters.includes("MMA") || branch === "MCA");
    const isLateral = !isImca && !isMca && letters.endsWith("L");

    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
    const calYear = ist.getUTCFullYear();
    const month = ist.getUTCMonth();
    const day = ist.getUTCDate();
    const sessionStarted = month > 7 || (month === 7 && day >= 10);
    const activeSession = sessionStarted ? calYear : calYear - 1;

    const entry = isLateral ? 2 : 1;
    const maxYear = isImca ? 5 : (isMca ? 2 : 4);
    const calcYear = entry + Math.max(0, activeSession - admit);
    if (calcYear > maxYear) return null;
    return calcYear;
  };

  const cleanHandle = (val) => extractCleanHandle(val);

  const blockSpaceKey = (e) => {
    if (e.key === " " || e.key === "@") {
      e.preventDefault();
    }
  };

  const handlePasteNoSpace = (field) => (e) => {
    e.preventDefault();
    const rawPasted = e.clipboardData.getData("text") || "";
    const clean =
      field === "whatsappNumber" || field === "sicId"
        ? rawPasted.replace(/[@\s]/g, "")
        : extractCleanHandle(rawPasted) || rawPasted.replace(/[@\s]/g, "");
    update(field)({ target: { value: clean } });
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
    if (field === "sicId") {
      value = value.replace(/[@\s]/g, "").toUpperCase();
      const detected = deriveYearFromSic(value, form.branch);
      if (detected) {
        setForm((f) => ({ ...f, sicId: value, year: String(detected) }));
        setErrors((errs) => ({ ...errs, sicId: undefined, year: undefined }));
        return;
      }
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
    if (field === "branch") {
      const detected = deriveYearFromSic(form.sicId, value);
      if (detected) {
        setForm((f) => ({ ...f, branch: value, year: String(detected) }));
        return;
      }
      const max = value === "IMCA" ? 5 : value === "MCA" ? 2 : 4;
      if (Number(form.year) > max) {
        setForm((f) => ({ ...f, branch: value, year: "" }));
        return;
      }
    }
    setForm((f) => ({ ...f, [field]: value }));
  };

  const validateStep1 = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = "Name must be at least 2 characters long.";
    if (!form.sicId.trim()) next.sicId = "SIC ID is required.";
    if (!["1", "2", "3", "4", "5"].includes(String(form.year))) next.year = "Choose your year.";
    if (!BRANCHES.includes(form.branch)) next.branch = "Select your branch.";
    const phoneCheck = validateIndianMobile(form.whatsappNumber);
    if (!phoneCheck.valid) {
      next.whatsappNumber = phoneCheck.message;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateStep2 = () => {
    const next = {};
    const hasAny = Boolean(
      cleanHandle(form.leetcodeUsername) ||
      cleanHandle(form.codeforcesUsername) ||
      cleanHandle(form.hackerrankUsername) ||
      cleanHandle(form.codechefUsername) ||
      cleanHandle(form.geeksforgeeksUsername)
    );
    if (!hasAny) {
      next.leetcodeUsername = "Please provide at least one coding handle (LeetCode, Codeforces, HackerRank, CodeChef, or GeeksforGeeks).";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    setApiError("");
    if (step === 0 && !validateStep1()) return;
    if (step === 1 && !validateStep2()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const handleInitiateSubmit = () => {
    if (!termsAccepted) {
      setTermsError("You must agree to the Terms & Conditions to continue.");
      return;
    }
    setTermsError("");
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setConfirmOpen(false);
    setSubmitting(true);
    setApiError("");
    try {
      await completeProfile({
        name: capitalizeName(form.name).trim().replace(/\s+/g, " "),
        sicId: form.sicId.trim().toUpperCase(),
        year: Number(form.year),
        branch: form.branch || DEFAULT_BRANCH,
        whatsappNumber: validateIndianMobile(form.whatsappNumber).clean || form.whatsappNumber.trim(),
        leetcodeUsername: cleanHandle(form.leetcodeUsername),
        codeforcesUsername: cleanHandle(form.codeforcesUsername),
        hackerrankUsername: cleanHandle(form.hackerrankUsername),
        codechefUsername: cleanHandle(form.codechefUsername),
        geeksforgeeksUsername: cleanHandle(form.geeksforgeeksUsername),
        termsAccepted: true
      });
      toast.success("Profile created successfully");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setApiError(friendlyErrorMessage(err, "Unable to complete your profile right now."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page container">
      <div className="onboarding-shell">
        <div className="page-header" style={{ textAlign: "center" }}>
          <span className="eyebrow" style={{ justifyContent: "center" }}>
            Welcome to Campus Code
          </span>
          <h1>Let's set up your profile</h1>
        </div>

        <div className="steps-track">
          {STEPS.map((label, i) => (
            <div key={label} style={{ display: "contents" }}>
              <div className={`step-dot ${i < step ? "done" : ""} ${i === step ? "active" : ""}`}>
                {i < step ? <Check size={16} /> : i + 1}
              </div>
              {i < STEPS.length - 1 && <div className={`step-line ${i < step ? "done" : ""}`} />}
            </div>
          ))}
        </div>

        <div className="card card-padded">
          {apiError && <div className="alert alert-error">{apiError}</div>}

          <span className="step-label">Step {step + 1}</span>
          <h2 className="step-heading">{STEPS[step]}</h2>

          {step === 0 && (
            <>
              <Input
                label="Full name"
                placeholder="Your full name"
                value={form.name}
                onChange={update("name")}
                error={errors.name}
                autoCapitalize="words"
              />
              <Input
                label="SIC ID"
                placeholder="e.g. 23CSE045"
                value={form.sicId}
                onChange={update("sicId")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("sicId")}
                error={errors.sicId}
                hint="This cannot be changed after saving."
              />
              <div className="field">
                <label htmlFor="year">Year</label>
                <select id="year" className="input" value={form.year} onChange={update("year")}>
                  <option value="">Select year</option>
                  {Array.from({ length: (() => {
                    const clean = (form.sicId || "").trim().toUpperCase();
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
                  Auto-set from your SIC ID. You can change this if you have a year-back.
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
            </>
          )}

          {step === 1 && (
            <>
              <LockedField label="Email" value={user?.email} />
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "14px 16px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(20, 70, 143, 0.06)",
                  border: "1.5px solid rgba(20, 70, 143, 0.25)",
                  borderLeft: "4px solid var(--accent)",
                  marginBottom: 18,
                }}
              >
                <Info size={18} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 13.5, lineHeight: 1.5, color: "var(--text-primary)" }}>
                  <strong style={{ color: "var(--accent)" }}>
                    Only at least 1 coding handle is required
                  </strong>{" "}
                  — you do <em>not</em> need to fill all 5 platforms. Link whichever platform(s) you use (usernames only, without <code>@</code> or spaces).
                </div>
              </div>
              <Input
                label="LeetCode username"
                placeholder="e.g. aarav_codes"
                value={form.leetcodeUsername}
                onChange={update("leetcodeUsername")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("leetcodeUsername")}
                error={errors.leetcodeUsername}
                hint="Optional — syncs your solved problems and points (Easy 1, Medium 2, Hard 3)."
              />
              <Input
                label="Codeforces username"
                placeholder="e.g. tourist"
                value={form.codeforcesUsername}
                onChange={update("codeforcesUsername")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("codeforcesUsername")}
                error={errors.codeforcesUsername}
                hint="Optional — syncs rating and points (Easy 1, Medium 2, Hard 3)."
              />
              <Input
                label="HackerRank username"
                placeholder="e.g. coder_99"
                value={form.hackerrankUsername}
                onChange={update("hackerrankUsername")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("hackerrankUsername")}
                error={errors.hackerrankUsername}
                hint="Optional — syncs challenges solved and difficulty score."
              />
              <Input
                label="CodeChef username"
                placeholder="e.g. chef_coder"
                value={form.codechefUsername}
                onChange={update("codechefUsername")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("codechefUsername")}
                error={errors.codechefUsername}
                hint="Optional — syncs rating, stars, and points (Easy 1, Medium 2, Hard 3)."
              />
              <Input
                label="GeeksforGeeks username"
                placeholder="e.g. gfg_coder"
                value={form.geeksforgeeksUsername}
                onChange={update("geeksforgeeksUsername")}
                onKeyDown={blockSpaceKey}
                onPaste={handlePasteNoSpace("geeksforgeeksUsername")}
                error={errors.geeksforgeeksUsername}
                hint="Optional — syncs problems solved and points (Easy 1, Medium 2, Hard 3)."
              />
            </>
          )}

          {step === 2 && (
            <div>
              <div className="summary-row">
                <span>Name</span>
                <span>{form.name}</span>
              </div>
              <div className="summary-row">
                <span>Email</span>
                <span>{user?.email}</span>
              </div>
              <div className="summary-row">
                <span>SIC ID</span>
                <span>{form.sicId}</span>
              </div>
              <div className="summary-row">
                <span>Year</span>
                <span>{Number(form.year) === 5 ? "IMCA Final" : `Year ${form.year}`}</span>
              </div>
              <div className="summary-row">
                <span>Branch</span>
                <span>{form.branch}</span>
              </div>
              <div className="summary-row">
                <span>WhatsApp</span>
                <span>{form.whatsappNumber}</span>
              </div>
              <div className="summary-row">
                <span>LeetCode</span>
                <span>{cleanHandle(form.leetcodeUsername) || "—"}</span>
              </div>
              <div className="summary-row">
                <span>Codeforces</span>
                <span>{cleanHandle(form.codeforcesUsername) || "—"}</span>
              </div>
              <div className="summary-row">
                <span>HackerRank</span>
                <span>{cleanHandle(form.hackerrankUsername) || "—"}</span>
              </div>
              <div className="summary-row">
                <span>CodeChef</span>
                <span>{cleanHandle(form.codechefUsername) || "—"}</span>
              </div>
              <div className="summary-row">
                <span>GeeksforGeeks</span>
                <span>{cleanHandle(form.geeksforgeeksUsername) || "—"}</span>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  marginTop: 20,
                  fontSize: 13.5,
                  color: "var(--text-secondary)",
                  cursor: "pointer"
                }}
              >
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    if (e.target.checked) setTermsError("");
                  }}
                  style={{ marginTop: 2 }}
                />
                <span>
                  I agree to the{" "}
                  <Link to="/terms" target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 600 }}>
                    Terms & Conditions
                  </Link>
                  , including the public visibility of my leaderboard data and the automatic
                  removal of my account after graduation.
                </span>
              </label>
              {termsError && <span className="field-error">{termsError}</span>}
            </div>
          )}

          <div className="form-actions">
            {step > 0 ? (
              <Button variant="ghost" onClick={goBack} disabled={submitting}>
                <ChevronLeft size={16} /> Back
              </Button>
            ) : (
              <span />
            )}

            {step < STEPS.length - 1 ? (
              <Button variant="primary" onClick={goNext}>
                Continue <ChevronRight size={16} />
              </Button>
            ) : (
              <Button variant="primary" onClick={handleInitiateSubmit} loading={submitting}>
                Complete Profile
              </Button>
            )}
          </div>
        </div>
      </div>

      <Modal open={confirmOpen} onClose={() => !submitting && setConfirmOpen(false)}>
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
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>Please verify your handles carefully</p>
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
          ⚠️ <strong>Permanent Lock Warning:</strong> Once submitted, your coding usernames are <strong>permanently locked</strong> to your account. You will not be able to edit them yourself, and any changes will require contacting an administrator.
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", fontSize: 13.5, borderBottom: "1px solid var(--border-subtle)" }}>
            <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
              <LeetCodeIcon size={16} /> LeetCode
            </span>
            <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: cleanHandle(form.leetcodeUsername) ? "var(--text-primary)" : "var(--text-muted)" }}>
              {cleanHandle(form.leetcodeUsername) || "(None)"}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", fontSize: 13.5, borderBottom: "1px solid var(--border-subtle)" }}>
            <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
              <CodeforcesIcon size={16} /> Codeforces
            </span>
            <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: cleanHandle(form.codeforcesUsername) ? "var(--text-primary)" : "var(--text-muted)" }}>
              {cleanHandle(form.codeforcesUsername) || "(None)"}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", fontSize: 13.5, borderBottom: "1px solid var(--border-subtle)" }}>
            <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
              <HackerRankIcon size={16} /> HackerRank
            </span>
            <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: cleanHandle(form.hackerrankUsername) ? "var(--text-primary)" : "var(--text-muted)" }}>
              {cleanHandle(form.hackerrankUsername) || "(None)"}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", fontSize: 13.5, borderBottom: "1px solid var(--border-subtle)" }}>
            <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
              <CodeChefIcon size={16} /> CodeChef
            </span>
            <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: cleanHandle(form.codechefUsername) ? "var(--text-primary)" : "var(--text-muted)" }}>
              {cleanHandle(form.codechefUsername) || "(None)"}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", fontSize: 13.5 }}>
            <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 8 }}>
              <GeeksforGeeksIcon size={16} /> GeeksforGeeks
            </span>
            <span style={{ fontWeight: 600, fontFamily: "var(--font-mono)", color: cleanHandle(form.geeksforgeeksUsername) ? "var(--text-primary)" : "var(--text-muted)" }}>
              {cleanHandle(form.geeksforgeeksUsername) || "(None)"}
            </span>
          </div>
        </div>

        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={submitting}>
            Back to Edit
          </Button>
          <Button variant="primary" onClick={handleConfirmSubmit} loading={submitting}>
            Confirm & Submit
          </Button>
        </div>
      </Modal>
    </div>
  );
}
