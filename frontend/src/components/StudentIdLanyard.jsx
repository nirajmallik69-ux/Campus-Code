import { lazy, Suspense, useEffect, useState } from "react";

const Lanyard = lazy(() => import("./ui/Lanyard"));

const DESKTOP_QUERY = "(min-width: 1120px) and (pointer: fine)";

function drawPersonPlaceholder(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#e2e8f0";
  ctx.fill();
  ctx.clip();

  // Subtle radial backdrop
  const grad = ctx.createRadialGradient(cx, cy - r * 0.25, r * 0.1, cx, cy, r);
  grad.addColorStop(0, "#f1f5f9");
  grad.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Person silhouette (head + shoulders)
  ctx.fillStyle = "#64748b";
  // Head
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.18, r * 0.27, 0, Math.PI * 2);
  ctx.fill();
  // Shoulders
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.68, r * 0.56, Math.PI, 0);
  ctx.fill();

  ctx.restore();
}

function drawCoverImage(ctx, img, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const size = r * 2;
  const imgRatio = img.width / img.height;
  let drawW = size;
  let drawH = size;
  if (imgRatio > 1) {
    drawW = size * imgRatio;
  } else {
    drawH = size / imgRatio;
  }
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();
}

function buildFrontCardCanvas({ name, sicId, year, branch, profilePicture }, loadedImg) {
  const w = 1024;
  const h = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // White card base
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Subtle top-to-bottom tint
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#f8fafc");
  bgGrad.addColorStop(1, "#f1f5f9");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Top institutional navy header
  const headerH = 290;
  const headerGrad = ctx.createLinearGradient(0, 0, w, headerH);
  headerGrad.addColorStop(0, "#0d3568");
  headerGrad.addColorStop(1, "#14468f");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, w, headerH);

  // Amber accent bar under header
  ctx.fillStyle = "#e08c1f";
  ctx.fillRect(0, headerH, w, 12);

  // Header text (placed below the lanyard hole punch area)
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "800 54px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("CAMPUS CODE", w / 2, 195);

  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font = "600 28px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("SILICON UNIVERSITY", w / 2, 245);

  // Profile photo / placeholder centered
  const photoCx = w / 2;
  const photoCy = 665;
  const photoR = 235;

  // Outer shadow ring
  ctx.save();
  ctx.shadowColor = "rgba(20, 70, 143, 0.18)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.arc(photoCx, photoCy, photoR + 12, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Navy border ring
  ctx.beginPath();
  ctx.arc(photoCx, photoCy, photoR + 8, 0, Math.PI * 2);
  ctx.strokeStyle = "#14468f";
  ctx.lineWidth = 10;
  ctx.stroke();

  if (loadedImg) {
    drawCoverImage(ctx, loadedImg, photoCx, photoCy, photoR);
  } else {
    drawPersonPlaceholder(ctx, photoCx, photoCy, photoR);
  }

  // Subtle divider line above name
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(140, 1015, w - 280, 3);

  // Student Name at the bottom of the ID card
  const displayName = (name || "Student").trim();
  let fontSize = 68;
  ctx.font = `800 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  while (ctx.measureText(displayName).width > w - 120 && fontSize > 36) {
    fontSize -= 3;
    ctx.font = `800 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  }
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.fillText(displayName, w / 2, 1135);

  // SIC ID & Year subtitle below name
  const yearLabel = Number(year) === 5 ? "IMCA Final" : year ? `Year ${year}` : "";
  const subText = [sicId, yearLabel].filter(Boolean).join("  ·  ");
  if (subText) {
    ctx.fillStyle = "#14468f";
    ctx.font = "700 32px 'JetBrains Mono', monospace";
    ctx.fillText(subText, w / 2, 1210);
  }

  if (branch) {
    ctx.fillStyle = "#64748b";
    ctx.font = "600 26px Inter, system-ui, -apple-system, sans-serif";
    const shortBranch =
      branch.length > 34 ? branch.replace("Computer Science and Engineering", "CSE").replace("Electronics and Communication Engineering", "ECE").replace("Electrical and Electronics Engineering", "EEE") : branch;
    ctx.fillText(shortBranch, w / 2, 1270);
  }

  // Bottom bar
  ctx.fillStyle = "#14468f";
  ctx.fillRect(0, h - 42, w, 42);

  return canvas.toDataURL("image/png");
}

function buildBackCardCanvas({ name, sicId, campusRank, totalPoints, totalSolved }) {
  const w = 1024;
  const h = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#09172e");
  grad.addColorStop(1, "#14468f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative border
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, w - 96, h - 96);

  ctx.textAlign = "center";
  ctx.fillStyle = "#e08c1f";
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  ctx.fillText("VERIFIED CODER", w / 2, 270);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 56px Inter, system-ui, sans-serif";
  ctx.fillText("CAMPUS CODE", w / 2, 345);

  const stats = [
    ["CAMPUS RANK", campusRank ? `#${campusRank}` : "—"],
    ["TOTAL POINTS", String(totalPoints ?? 0)],
    ["PROBLEMS SOLVED", String(totalSolved ?? 0)],
  ];

  stats.forEach(([label, val], idx) => {
    const y = 540 + idx * 210;
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.beginPath();
    ctx.roundRect(140, y - 80, w - 280, 155, 20);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText(label, w / 2, y - 22);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 60px 'JetBrains Mono', monospace";
    ctx.fillText(val, w / 2, y + 48);
  });

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = "600 28px Inter, system-ui, sans-serif";
  ctx.fillText(name || "", w / 2, 1260);
  if (sicId) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.font = "600 24px 'JetBrains Mono', monospace";
    ctx.fillText(sicId, w / 2, 1308);
  }

  return canvas.toDataURL("image/png");
}

export default function StudentIdLanyard({
  name,
  sicId,
  year,
  branch,
  profilePicture,
  campusRank,
  totalPoints,
  totalSolved,
}) {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(DESKTOP_QUERY).matches : false,
  );
  const [frontImage, setFrontImage] = useState(null);
  const [backImage, setBackImage] = useState(null);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    let cancelled = false;

    const backUrl = buildBackCardCanvas({ name, sicId, campusRank, totalPoints, totalSolved });
    setBackImage(backUrl);

    if (!profilePicture) {
      setFrontImage(buildFrontCardCanvas({ name, sicId, year, branch, profilePicture }, null));
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!cancelled) {
        setFrontImage(buildFrontCardCanvas({ name, sicId, year, branch, profilePicture }, img));
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setFrontImage(buildFrontCardCanvas({ name, sicId, year, branch, profilePicture }, null));
      }
    };
    img.src = profilePicture;

    return () => {
      cancelled = true;
    };
  }, [isDesktop, name, sicId, year, branch, profilePicture, campusRank, totalPoints, totalSolved]);

  // Strictly computers (desktop with fine pointer & >= 1120px width)
  if (!isDesktop || !frontImage) {
    return null;
  }

  return (
    <aside
      aria-label="Interactive 3D Student ID Badge"
      style={{
        position: "fixed",
        top: "var(--nav-height)",
        right: 4,
        width: "clamp(240px, calc((100vw - 860px) / 2 + 28px), 340px)",
        height: "min(560px, calc(100vh - var(--nav-height) - 16px))",
        zIndex: 25,
        pointerEvents: "none",
      }}
    >
      <div style={{ width: "100%", height: "100%", pointerEvents: "auto" }}>
        <Suspense fallback={null}>
          <Lanyard
            frontImage={frontImage}
            backImage={backImage}
            orientation="portrait"
            finish="glossy"
            cornerRadius={0.32}
            size={0.58}
            strapLength={0.38}
            strapColor="#14468f"
            metal="silver"
            interactive={true}
            intro={true}
          />
        </Suspense>
      </div>
    </aside>
  );
}
