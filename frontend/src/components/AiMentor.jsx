import React, { useState, useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";

// Lightweight markdown renderer supporting code blocks, inline code, bold, lists, and linebreaks
function renderFormattedMessage(text) {
  if (!text) return null;

  // Auto-close any unclosed code block so formatting and syntax highlighting never break
  let normalizedText = text;
  const backtickCount = (normalizedText.match(/```/g) || []).length;
  if (backtickCount % 2 !== 0) {
    normalizedText += "\n```";
  }

  // Split by code blocks ```lang ... ```
  const parts = normalizedText.split(/(```[\s\S]*?```)/g);

  return parts.map((part, index) => {
    if (part.startsWith("```") && part.endsWith("```")) {
      const firstLineBreak = part.indexOf("\n");
      let lang = "code";
      let code = part.slice(3, -3);

      if (firstLineBreak !== -1) {
        lang = part.slice(3, firstLineBreak).trim() || "code";
        code = part.slice(firstLineBreak + 1, -3);
      }

      return <CodeBlock key={index} code={code.trim()} language={lang} />;
    }

    // Process inline markdown: bold, inline code, bullet points
    const lines = part.split("\n");
    return (
      <div key={index} style={{ margin: "4px 0" }}>
        {lines.map((line, lIdx) => {
          if (!line.trim()) return <div key={lIdx} style={{ height: "6px" }} />;

          const isBullet = line.trim().startsWith("- ") || line.trim().startsWith("* ");
          const lineContent = isBullet ? line.trim().slice(2) : line;

          return (
            <div
              key={lIdx}
              style={{
                margin: "3px 0",
                paddingLeft: isBullet ? "14px" : "0",
                position: "relative",
                lineHeight: "1.55"
              }}
            >
              {isBullet && (
                <span style={{ position: "absolute", left: 0, top: "2px", color: "#38bdf8" }}>
                  •
                </span>
              )}
              {parseInlineMarkdown(lineContent)}
            </div>
          );
        })}
      </div>
    );
  });
}

function parseInlineMarkdown(text) {
  if (!text) return null;

  // Bold **text**
  const boldParts = text.split(/(\*\*.*?\*\*)/g);

  return boldParts.map((bPart, bIdx) => {
    if (bPart.startsWith("**") && bPart.endsWith("**")) {
      return (
        <strong key={bIdx} style={{ color: "#ffffff", fontWeight: 600 }}>
          {bPart.slice(2, -2)}
        </strong>
      );
    }

    // Inline `code` (strictly non-empty content)
    const codeParts = bPart.split(/(`[^`\n]+`)/g);
    return codeParts.map((cPart, cIdx) => {
      if (cPart.startsWith("`") && cPart.endsWith("`") && cPart.length > 2 && cPart.slice(1, -1).trim()) {
        return (
          <code
            key={cIdx}
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              color: "#38bdf8",
              padding: "1px 6px",
              borderRadius: "4px",
              fontSize: "12px",
              fontFamily: "ui-monospace, monospace"
            }}
          >
            {cPart.slice(1, -1)}
          </code>
        );
      }
      return cPart;
    });
  });
}

function CodeBlock({ code, language }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{
        margin: "10px 0",
        borderRadius: "8px",
        overflow: "hidden",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        backgroundColor: "#0b0e1b",
        fontSize: "12px"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "6px 12px",
          backgroundColor: "rgba(255, 255, 255, 0.03)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
          color: "#64748b",
          fontFamily: "ui-monospace, monospace",
          fontSize: "11px",
          textTransform: "lowercase"
        }}
      >
        <span>{language}</span>
        <button
          onClick={handleCopy}
          type="button"
          style={{
            background: "none",
            border: "none",
            color: copied ? "#38bdf8" : "#94a3b8",
            cursor: "pointer",
            fontSize: "11px",
            padding: "2px 6px",
            borderRadius: "4px",
            fontFamily: "inherit"
          }}
        >
          {copied ? "copied" : "copy"}
        </button>
      </div>
      <pre
        style={{
          padding: "12px",
          margin: 0,
          overflowX: "auto",
          color: "#e2e8f0",
          fontFamily: "ui-monospace, Consolas, Monaco, monospace",
          lineHeight: "1.5"
        }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function SnakeCanvas({ hasMessages }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId;

    let w = 0;
    let h = 0;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      w = parent.clientWidth;
      h = parent.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Simple, identical electric blue lines moving calmly and slowly
    const snakes = [
      {
        x: w * 0.25 || 100,
        y: h * 0.3 || 140,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 1.1,
        length: 95,
        seed: 0,
        history: [],
        turnCounter: 0
      },
      {
        x: w * 0.75 || 300,
        y: h * 0.65 || 340,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 1.3,
        length: 22,
        seed: 100,
        history: [],
        turnCounter: 15
      },
      {
        x: w * 0.5 || 200,
        y: h * 0.2 || 90,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 1.0,
        length: 80,
        seed: 200,
        history: [],
        turnCounter: 8
      },
      {
        x: w * 0.8 || 320,
        y: h * 0.25 || 120,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 1.2,
        length: 28,
        seed: 300,
        history: [],
        turnCounter: 22
      },
      {
        x: w * 0.2 || 80,
        y: h * 0.8 || 420,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 1.35,
        length: 18,
        seed: 400,
        history: [],
        turnCounter: 5
      },
      {
        x: w * 0.6 || 240,
        y: h * 0.85 || 450,
        angle: Math.random() * Math.PI * 2,
        targetAngle: Math.random() * Math.PI * 2,
        speed: 0.85,
        length: 110,
        seed: 500,
        history: [],
        turnCounter: 18
      }
    ];

    const render = () => {
      if (w === 0 || h === 0) {
        handleResize();
      }

      ctx.clearRect(0, 0, w, h);

      snakes.forEach((snake) => {
        // Natural wander steering
        snake.turnCounter++;
        if (snake.turnCounter > 30) {
          snake.targetAngle += (Math.random() - 0.5) * 1.2;
          snake.turnCounter = 0;
        }

        // Steer away smoothly from walls
        const margin = 35;
        if (snake.x < margin) snake.targetAngle = 0 + (Math.random() - 0.5) * 0.5;
        if (snake.x > w - margin) snake.targetAngle = Math.PI + (Math.random() - 0.5) * 0.5;
        if (snake.y < margin) snake.targetAngle = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
        if (snake.y > h - margin) snake.targetAngle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;

        // Angle interpolation
        let diff = snake.targetAngle - snake.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;

        // Gentle, slow wave wiggle
        const wiggle = Math.sin(Date.now() * 0.0035 + snake.seed) * 0.05;
        snake.angle += diff * 0.045 + wiggle;

        snake.x += Math.cos(snake.angle) * snake.speed;
        snake.y += Math.sin(snake.angle) * snake.speed;

        // Keep inside bounds
        snake.x = Math.max(8, Math.min(w - 8, snake.x));
        snake.y = Math.max(8, Math.min(h - 8, snake.y));

        // Add to trail history
        snake.history.unshift({ x: snake.x, y: snake.y });
        if (snake.history.length > snake.length) {
          snake.history.pop();
        }

        if (snake.history.length < 2) return;

        // Draw simple, identical electric blue lines
        ctx.beginPath();
        ctx.moveTo(snake.history[0].x, snake.history[0].y);
        for (let i = 1; i < snake.history.length; i++) {
          ctx.lineTo(snake.history[i].x, snake.history[i].y);
        }
        ctx.strokeStyle = "#2f80ed";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      });

      animId = requestAnimationFrame(render);
    };

    const updateAnimation = () => {
      cancelAnimationFrame(animId);
      if (!document.hidden) animId = requestAnimationFrame(render);
    };
    document.addEventListener("visibilitychange", updateAnimation);
    updateAnimation();

    return () => {
      document.removeEventListener("visibilitychange", updateAnimation);
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
        transition: "opacity 0.6s ease",
        opacity: hasMessages ? 0.2 : 0.9
      }}
    />
  );
}

function AppleHello({ hasMessages, animKey }) {
  return (
    <div
      style={{
        display: "inline-block",
        position: "relative",
        userSelect: "none"
      }}
    >
      <svg
        key={animKey}
        className="apple-hello-svg"
        viewBox="-109.06069946289062 -9 2504.0606994628906 746.156005859375"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          width: hasMessages ? "86px" : "195px",
          height: "auto",
          overflow: "visible",
          display: "block",
          transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
          transformOrigin: "left center"
        }}
        aria-label="Hello"
        role="img"
      >
        <defs>
          <linearGradient id="appleHelloGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#e0f2fe" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <g transform="scale(1, -1) translate(0, -728.156005859375)">
          <path
            className="apple-hello-p1"
            pathLength="1000"
            d="M-109.06069946289062,95.92639923095703 C1.9544999599456787,157.6403045654297 103.11389923095703,236.9969940185547 217.881103515625,372.07550048828125 C296,464.2846984863281 337.9999084472656,569.5725708007812 340,642.1939697265625 C341,696.1920166015625 314.6702880859375,737.156005859375 266,737.156005859375 C212,737.156005859375 178,696.1920166015625 157,602.1610107421875 C134,498.82000732421875 117,380.239990234375 74,0"
            fill="none"
            stroke="url(#appleHelloGradient)"
            strokeWidth={hasMessages ? "86" : "70"}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="apple-hello-p2"
            pathLength="1000"
            d="M78.21453094482422,37.160953521728516 C100.22924041748047,230.68260192871094 184,372 291,372 C355,372 395.6745910644531,321 384.1253967285156,248 C377.6238098144531,205 370.0873107910156,161 361.3063049316406,110 C351.0714111328125,46 380.3254089355469,-4 468.96173095703125,-4 C598.2246704101562,-4 739.2435302734375,67.83381652832031 811.4124145507812,179.0941619873047 C836,217 846,251 847,284 C848,344 814,389 754,389 C678,389 620,303 620,193 C620,75 684,-8 819.9180908203125,-8 C1004.7244873046875,-8 1209.4246826171875,213.84754943847656 1303.4808349609375,461.42327880859375 C1330.037353515625,531.3258056640625 1340,596.2349243164062 1340,641.593994140625 C1340,695.3764038085938 1323,736.673583984375 1275,736.673583984375 C1228,736.673583984375 1197,700.1784057617188 1169,642.5543823242188 C1136.1939697265625,575.7216186523438 1111.927734375,479.32598876953125 1102,370.3599853515625 C1077,96.94000244140625 1133,-4 1266.152099609375,-4 C1427.6083984375,-4 1607.1151123046875,220.92921447753906 1698.771728515625,462.18878173828125 C1725.037353515625,531.3258056640625 1735,596.2349243164062 1735,641.593994140625 C1735,695.3764038085938 1718,736.673583984375 1670,736.673583984375 C1623,736.673583984375 1592,700.1784057617188 1564,642.5543823242188 C1531.1939697265625,575.7216186523438 1506.927734375,479.32598876953125 1497,370.3599853515625 C1472,96.94000244140625 1528,-4 1646.906005859375,-4 C1765.623779296875,-4 1830.114990234375,99.48485565185547 1868.77880859375,209.3712158203125 C1907,318 1954,385 2052,385 C2133,385 2197,325 2197,212 C2197,87 2115.90087890625,-7 2013.41845703125,-8 C1923.234130859375,-9 1864,64 1870,174 C1877,296 1951,385 2048,385 C2104,385 2151.03564453125,360.1071472167969 2188,333 C2288.21435546875,259.8928527832031 2365.4287109375,305.0714416503906 2395,377.3571472167969"
            fill="none"
            stroke="url(#appleHelloGradient)"
            strokeWidth={hasMessages ? "86" : "70"}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

function CampusActions({ message, viewer, onClose, ask, loading }) {
  if (!Array.isArray(message.actions)) return null;
  const target = message.target;
  const links = {
    leaderboard: ["Leaderboard", "/#leaderboard"],
    dashboard: ["Dashboard", "/dashboard"],
    profile: target && ["View profile", "/student/" + encodeURIComponent(target)],
    compare: viewer && target && viewer !== target && [
      "Compare students", "/compare?" + new URLSearchParams({ left: viewer, right: target })
    ]
  };
  return (
    <div className="mentor-shortcuts">
      {message.actions.map(action => {
        if (action === "sync") return (
          <button type="button" key={action} disabled={loading} onClick={() => ask("When did my stats last sync?")}>
            Sync status
          </button>
        );
        if (!Object.hasOwn(links, action) || !links[action]) return null;
        const [label, path] = links[action];
        return <NavLink key={action} to={path} onClick={onClose}>{label}</NavLink>;
      })}
    </div>
  );
}

export default function AiMentor(props) {
  const { isAuthenticated, user } = useAuth();
  const id = isAuthenticated && (user?.id || user?._id || user?.sicId);
  const storageKey = id ? `campuscode_ai_messages:${id}` : null;
  return <MentorSession key={storageKey || "guest"} storageKey={storageKey} {...props} />;
}

function MentorSession({ isOpen, setIsOpen, storageKey }) {
  const location = useLocation();
  const { isAuthenticated, isProfileComplete, user } = useAuth();
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 860px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 860px)");
    const resize = () => setCompact(query.matches);
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  const [messages, setMessages] = useState(() => {
    try {
      sessionStorage.removeItem("campuscode_ai_messages");
      if (!storageKey) return [];
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(saved) || saved.length % 2 || !saved.every((m, i) =>
        m?.role === (i % 2 ? "model" : "user") && typeof m.text === "string")) return [];
      return saved.slice(-40);
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const loading = Boolean(pending);
  const active = useRef(null);
  const creditRequest = useRef(null);
  const [credits, setCredits] = useState({ remainingCredits: 10, dailyLimit: 10 });
  const [errorMsg, setErrorMsg] = useState("");
  const [helloAnimKey, setHelloAnimKey] = useState(0);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) setHelloAnimKey(prev => prev + 1);
  }, [isOpen]);

  useEffect(() => {
    if (!isAuthenticated || !isOpen || active.current) return;
    const controller = new AbortController();
    creditRequest.current = controller;
    aiApi.getCredits(controller.signal).then(res => {
      if (res && !controller.signal.aborted && !active.current) setCredits(res);
    }).catch(() => {});
    return () => controller.abort();
  }, [isAuthenticated, isOpen]);

  useEffect(() => {
    if (!isOpen || !credits.resetsAt || credits.isAdmin) return;
    const delay = Date.parse(credits.resetsAt) - Date.now();
    if (!Number.isFinite(delay)) return;
    const timer = setTimeout(() => {
      setCredits(prev => ({ ...prev, remainingCredits: prev.dailyLimit, resetsAt: null }));
    }, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [isOpen, credits.resetsAt, credits.isAdmin]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      if (messages.length) sessionStorage.setItem(storageKey, JSON.stringify(messages));
      else sessionStorage.removeItem(storageKey);
    } catch {}
  }, [messages, storageKey]);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, isOpen, errorMsg]);

  const handleSend = async (prompt = input) => {
    const query = prompt.trim();
    if (!isAuthenticated || !query || active.current) return;
    const controller = new AbortController();
    creditRequest.current?.abort();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);
    setErrorMsg("");
    setInput("");
    setPending(query);

    try {
      const history = messages.slice(-8).map(({ role, text, target, local }) => ({
        role, target, local, text: text.slice(0, role === "model" ? 2400 : 1500)
      }));
      const res = await aiApi.chat({ message: query, history, signal: controller.signal });
      if (active.current !== controller) return;
      if (!res?.reply) throw new Error("No reply received. Please try again.");
      const { reply, local, target, actions } = res;
      setMessages([...messages, { role: "user", text: query }, { role: "model", text: reply, local, target, actions }].slice(-40));
      if (typeof res.remainingCredits === "number") {
        const { dailyLimit, remainingCredits, isAdmin, resetsAt } = res;
        setCredits({ dailyLimit, remainingCredits, isAdmin, resetsAt });
      }
    } catch (err) {
      if (active.current !== controller) return;
      setInput(query);
      if (err.data?.code === "DAILY_LIMIT") {
        setCredits(err.data);
      } else {
        setErrorMsg(controller.signal.aborted ? "The request timed out." :
          err.message || "Couldn't reach Campus Bot.");
      }
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setPending("");
      }
    }
  };

  const stop = () => {
    active.current?.abort();
    active.current = null;
    setInput(pending);
    setPending("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearHistory = () => {
    stop();
    setInput("");
    setErrorMsg("");
    setMessages([]);
    setHelloAnimKey(prev => prev + 1);
  };

  const displayed = pending ? [...messages, { role: "user", text: pending }] : messages;
  const hasMessages = displayed.length > 0;

  // Never show Campus Bot on sign-in (/auth), registration (/onboarding), or while profile setup is incomplete
  const currentPath = (location.pathname || "").toLowerCase();
  const isAuthOrOnboarding =
    currentPath.startsWith("/auth") ||
    currentPath.startsWith("/onboarding") ||
    currentPath.startsWith("/login") ||
    currentPath.startsWith("/register") ||
    (isAuthenticated && !isProfileComplete);

  useEffect(() => {
    if (isAuthOrOnboarding && isOpen) {
      setIsOpen(false);
    }
  }, [isAuthOrOnboarding, isOpen]);

  const robot = useRef(null);
  useEffect(() => {
    const video = robot.current;
    if (!video) return;
    const updateVideo = () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", updateVideo);
    updateVideo();
    return () => document.removeEventListener("visibilitychange", updateVideo);
  }, [isOpen, isAuthOrOnboarding, compact]);

  if (isAuthOrOnboarding) {
    return null;
  }

  return (
    <>
      <style>{`
        @keyframes campusAiSlideIn {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .campus-ai-robot-launcher {
          width: 210px;
          height: 210px;
        }

        @media (max-width: 640px) {
          .campus-ai-robot-launcher {
            width: 140px;
            height: 140px;
          }
        }

        .mentor-shortcuts {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 9px;
        }
        .mentor-shortcuts > :is(a,button) {
          border: 1px solid #354566;
          border-radius: 8px;
          padding: 6px 9px;
          font: inherit;
          font-size: 12px;
          color: #bfdbfe;
          background: #152139;
          cursor: pointer;
          text-decoration: none;
        }
        .mentor-shortcuts > :is(a,button):hover { background: #203761; }
        .mentor-action {
          cursor: pointer;
          color: #93c5fd;
          border: 0;
          background: transparent;
          padding: 6px 8px;
          font-weight: 600;
        }
        .mentor-action:hover { text-decoration: underline; }
        .campus-ai-pulse-dot {
          display: inline-block;
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background-color: #64748b;
          animation: campusAiPulse 1.4s infinite ease-in-out both;
        }
        .campus-ai-pulse-dot:nth-child(1) { animation-delay: -0.32s; }
        .campus-ai-pulse-dot:nth-child(2) { animation-delay: -0.16s; }

        @keyframes campusAiPulse {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40% { transform: scale(1.1); opacity: 1; }
        }

        @keyframes appleHelloDraw1 {
          0% { stroke-dashoffset: 1000; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes appleHelloDraw2 {
          0% { stroke-dashoffset: 1000; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes appleHelloGlowFade {
          0% {
            filter: drop-shadow(0 0 2px rgba(56, 189, 248, 0.2));
          }
          55% {
            filter: drop-shadow(0 0 16px rgba(56, 189, 248, 0.75)) drop-shadow(0 0 30px rgba(14, 165, 233, 0.4));
          }
          100% {
            filter: drop-shadow(0 0 10px rgba(56, 189, 248, 0.45));
          }
        }

        .apple-hello-svg {
          animation: appleHelloGlowFade 2.2s ease-out forwards;
        }

        .apple-hello-p1 {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: appleHelloDraw1 0.52s cubic-bezier(0.4, 0, 0.2, 1) 0.12s forwards;
        }

        .apple-hello-p2 {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: appleHelloDraw2 1.35s cubic-bezier(0.35, 0, 0.15, 1) 0.42s forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .apple-hello-p1, .apple-hello-p2 {
            stroke-dashoffset: 0 !important;
            animation: none !important;
          }
          .apple-hello-svg {
            animation: none !important;
            filter: drop-shadow(0 0 8px rgba(56, 189, 248, 0.45));
          }
        }
      `}</style>

      {
        // Floating Robot Launcher Button
      }
      {!isOpen && !compact && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Mentor"
          className={currentPath === "/compare" ? "duel-mentor" : undefined}
          title="Open AI Mentor"
          type="button"
          style={{
            position: "fixed",
            bottom: "8px",
            right: "8px",
            zIndex: 9999,
            background: "none",
            border: "none",
            padding: 0,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            outline: "none",
            transition: "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.08) translateY(-4px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1) translateY(0)";
          }}
        >
          <div
            className="campus-ai-robot-launcher"
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <video
              src="/robot.webm"
              ref={robot}
              loop
              muted
              playsInline
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                filter: "drop-shadow(0 12px 32px rgba(47, 128, 237, 0.55))",
                pointerEvents: "none"
              }}
            />
          </div>
        </button>
      )}

      {
        // Chat Window
      }
      {isOpen && (
        <div
          role="dialog"
          aria-label="Campus Bot"
          style={{
            position: "fixed",
            bottom: compact ? "12px" : "20px",
            right: compact ? "16px" : "20px",
            width: "410px",
            maxWidth: "calc(100vw - 32px)",
            height: "640px",
            maxHeight: "calc(100dvh - 32px)",
            backgroundColor: "#0e111f",
            borderRadius: "20px",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            boxShadow: "0 20px 50px -10px rgba(0, 0, 0, 0.75)",
            zIndex: 10000,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          }}
        >
          {
            // Minimalist Header
          }
          <div
            style={{
              padding: "14px 18px",
              background: "#111526",
              borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 3
            }}
          >
            <div>
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#f8fafc", letterSpacing: "-0.01em" }}>
                Campus Bot
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {
                // Minimal Credits Text
              }
              <span
                style={{
                  fontSize: "11px",
                  color: "#64748b",
                  fontFamily: "ui-monospace, monospace"
                }}
              >
                {!isAuthenticated
                  ? "AI Mentor"
                  : credits.dailyLimit >= 9999 || credits.isAdmin
                  ? "Admin Access"
                  : credits.remainingCredits ? `${credits.remainingCredits}/${credits.dailyLimit} left` : "Free stats only"}
              </span>

              {isAuthenticated && hasMessages && (
                <button
                  onClick={handleClearHistory}
                  title="Clear conversation"
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    fontSize: "12px",
                    cursor: "pointer",
                    padding: "2px 4px",
                    fontFamily: "inherit",
                    transition: "color 0.15s ease"
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "#cbd5e1"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "#64748b"; }}
                >
                  Clear
                </button>
              )}

              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "19px",
                  lineHeight: 1,
                  padding: "0 2px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "color 0.15s ease"
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = "#ffffff"; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = "#94a3b8"; }}
              >
                ×
              </button>
            </div>
          </div>

          {
            // Messages Container
          }
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              position: "relative"
            }}
          >
            <SnakeCanvas hasMessages={hasMessages} />

            {
              // Clean Hello Hero
            }
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: hasMessages ? "4px" : "80px",
                paddingBottom: hasMessages ? "4px" : "24px",
                transition: "all 0.55s cubic-bezier(0.16, 1, 0.3, 1)",
                borderBottom: hasMessages ? "1px solid rgba(255, 255, 255, 0.05)" : "none",
                marginBottom: hasMessages ? "6px" : "0"
              }}
            >
              <div style={{ position: "relative", zIndex: 1, maxWidth: "300px" }}>
                <AppleHello hasMessages={hasMessages} animKey={helloAnimKey} />
                <p
                  style={{
                    margin: hasMessages ? "4px 0 0 0" : "12px 0 0 0",
                    fontSize: hasMessages ? "11px" : "12.5px",
                    color: hasMessages ? "#64748b" : "#8e98ac",
                    lineHeight: 1.5,
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  {isAuthenticated ? (
                    <>
                      Welcome, <strong style={{ color: hasMessages ? "#94a3b8" : "#ffffff", fontWeight: 600 }}>{user?.name ? user.name.split(" ")[0] : "Student"}</strong>. Ask for problem hints, time complexity analysis, or leaderboard guidance.
                    </>
                  ) : (
                    "Silicon University's official AI coding & competitive programming mentor."
                  )}
                </p>
              </div>
            </div>

            {!isAuthenticated ? (
              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  padding: "16px 12px 24px",
                  margin: "6px 0 10px"
                }}
              >
                <h3 style={{ margin: "4px 0 8px 0", fontSize: "16px", fontWeight: 700, color: "#ffffff" }}>
                  Campus Code AI Mentor
                </h3>
                <p style={{ margin: "0 0 18px 0", fontSize: "12.5px", color: "#94a3b8", lineHeight: 1.55, maxWidth: "290px" }}>
                  Get step-by-step DSA hints, time & space complexity breakdowns, debugging intuition, and live campus leaderboard stats.
                </p>
                <NavLink
                  to="/auth"
                  onClick={() => setIsOpen(false)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "9px 20px",
                    borderRadius: "10px",
                    background: "#2563eb",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    textDecoration: "none",
                    boxShadow: "0 4px 14px rgba(37, 99, 235, 0.35)",
                    transition: "all 0.2s ease"
                  }}
                >
                  <span>Student Login</span>
                  <ArrowRight size={14} />
                </NavLink>
                <span style={{ marginTop: "12px", fontSize: "11px", color: "#64748b" }}>
                  Free daily AI credits with your @silicon.ac.in email
                </span>
              </div>
            ) : (
              <>
                {!hasMessages && (
                  <div className="mentor-shortcuts" style={{ justifyContent: "center" }}>
                    {["My branch rank", "Who is above me?", "My progress this week", "Which platform should I focus on?"].map(q => (
                      <button key={q} type="button" onClick={() => handleSend(q)}>{q}</button>
                    ))}
                  </div>
                )}
                {displayed.map((m, idx) => {
                  const isUser = m.role === "user";
                  return (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        flexDirection: isUser ? "row-reverse" : "row",
                        alignItems: "flex-start",
                        animation: "campusAiSlideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both"
                      }}
                    >
                      <div
                        style={{
                          maxWidth: "85%",
                          padding: "9px 13px",
                          borderRadius: "12px",
                          backgroundColor: isUser ? "#2563eb" : "#141829",
                          color: isUser ? "#ffffff" : "#f1f5f9",
                          fontSize: "13px",
                          lineHeight: "1.5",
                          border: isUser ? "none" : "1px solid rgba(255, 255, 255, 0.06)",
                          wordBreak: "break-word"
                        }}
                      >
                        {isUser ? m.text : renderFormattedMessage(m.text)}
                        {!isUser && <CampusActions message={m} viewer={user?.sicId} ask={handleSend}
                          loading={loading} onClose={() => setIsOpen(false)} />}
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      animation: "campusAiSlideIn 0.3s ease both"
                    }}
                  >
                    <div
                      style={{
                        padding: "8px 12px",
                        borderRadius: "10px",
                        backgroundColor: "#141829",
                        border: "1px solid rgba(255, 255, 255, 0.06)",
                        display: "flex",
                        alignItems: "center",
                        gap: "5px"
                      }}
                    >
                      <button type="button" className="mentor-action" onClick={stop}>Stop</button>
                      <span className="campus-ai-pulse-dot" />
                      <span className="campus-ai-pulse-dot" />
                      <span className="campus-ai-pulse-dot" />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: "8px",
                      backgroundColor: "rgba(239, 68, 68, 0.1)",
                      border: "1px solid rgba(239, 68, 68, 0.2)",
                      color: "#fca5a5",
                      fontSize: "12px"
                    }}
                  >
                    <span role="alert">{errorMsg}</span>{" "}
                    <button type="button" className="mentor-action" onClick={() => handleSend()}>Retry</button>
                  </div>
                )}
              </>
            )}

            {isAuthenticated && credits.remainingCredits === 0 && (
              <div role="status" style={{ color: "#bfdbfe", fontSize: 12, padding: "8px 0" }}>
                AI credits reset at midnight IST. Ranks, comparisons and progress are still free.
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {
            // Minimalist Input Area
          }
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "#111526",
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              zIndex: 3
            }}
          >
            {!isAuthenticated ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px"
                }}
              >
                <span style={{ fontSize: "12px", color: "#64748b" }}>
                  Sign in to ask questions & get code hints
                </span>
                <NavLink
                  to="/auth"
                  onClick={() => setIsOpen(false)}
                  style={{
                    fontSize: "12px",
                    color: "#38bdf8",
                    fontWeight: 600,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <span>Log in</span>
                  <ArrowRight size={12} />
                </NavLink>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  backgroundColor: "#0a0d1a",
                  borderRadius: "10px",
                  padding: "4px 6px 4px 12px",
                  border: "1px solid rgba(255, 255, 255, 0.08)"
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder={credits.remainingCredits ? "Ask a question..." : "Ask about ranks or progress..."}
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setErrorMsg(""); }}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  maxLength={1500}
                  style={{
                    flex: 1,
                    backgroundColor: "transparent",
                    border: "none",
                    color: "#ffffff",
                    fontSize: "13px",
                    outline: "none",
                    fontFamily: "inherit"
                  }}
                />
                <button
                  onClick={() => handleSend()}
                  disabled={loading || !input.trim()}
                  type="button"
                  aria-label="Send"
                  style={{
                    backgroundColor: input.trim() && !loading ? "#2563eb" : "transparent",
                    color: input.trim() && !loading ? "#ffffff" : "#475569",
                    border: "none",
                    borderRadius: "6px",
                    width: "30px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: input.trim() && !loading ? "pointer" : "default",
                    fontSize: "15px",
                    lineHeight: 1,
                    fontFamily: "inherit",
                    transition: "all 0.15s ease"
                  }}
                >
                  ↑
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
