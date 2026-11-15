import React, { useState, useEffect, useRef } from "react";
import { Sparkles, X, Send, Bot, User as UserIcon, Copy, Check, RotateCcw, Zap } from "lucide-react";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";

// Lightweight markdown renderer supporting code blocks, inline code, bold, lists, and linebreaks
function renderFormattedMessage(text) {
  if (!text) return null;

  // Split by code blocks ```lang ... ```
  const parts = text.split(/(```[\s\S]*?```)/g);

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
        <strong key={bIdx} style={{ color: "#ffffff", fontWeight: 700 }}>
          {bPart.slice(2, -2)}
        </strong>
      );
    }

    // Inline `code`
    const codeParts = bPart.split(/(`.*?`)/g);
    return codeParts.map((cPart, cIdx) => {
      if (cPart.startsWith("`") && cPart.endsWith("`")) {
        return (
          <code
            key={cIdx}
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.1)",
              color: "#38bdf8",
              padding: "1px 6px",
              borderRadius: "4px",
              fontSize: "12px",
              fontFamily: "monospace"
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
        borderRadius: "10px",
        overflow: "hidden",
        border: "1px solid rgba(255, 255, 255, 0.1)",
        backgroundColor: "#0a0d1a",
        fontSize: "12px"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "6px 12px",
          backgroundColor: "rgba(255, 255, 255, 0.04)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
          color: "#8e98ac",
          fontFamily: "monospace",
          fontSize: "11px",
          textTransform: "uppercase"
        }}
      >
        <span>{language}</span>
        <button
          onClick={handleCopy}
          type="button"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            background: "none",
            border: "none",
            color: copied ? "#00f076" : "#8e98ac",
            cursor: "pointer",
            fontSize: "11px",
            padding: "2px 6px",
            borderRadius: "4px"
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre
        style={{
          padding: "12px",
          margin: 0,
          overflowX: "auto",
          color: "#e2e8f0",
          fontFamily: "Consolas, Monaco, monospace",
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
        speed: 1.1, // Calm, gentle speed
        length: 95, // Longer line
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
        length: 22, // Shorter line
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
        length: 80, // Longer line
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
        length: 28, // Shorter line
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
        length: 18, // Shorter line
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
        length: 110, // Longer line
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
        // Natural wander steering (slower intervals for smoother curves)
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

        // Draw simple, identical electric blue lines (no head, no tail, uniform width)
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

    animId = requestAnimationFrame(render);

    return () => {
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
        opacity: hasMessages ? 0.25 : 0.95
      }}
    />
  );
}

export default function AiMentor() {
  const { isAuthenticated, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem("campuscode_ai_messages");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [credits, setCredits] = useState({ remainingCredits: 10, dailyLimit: 10 });
  const [errorMsg, setErrorMsg] = useState("");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Fetch student daily credits when opened
  useEffect(() => {
    if (isAuthenticated && isOpen) {
      aiApi
        .getCredits()
        .then((res) => {
          if (res) {
            setCredits({
              remainingCredits: res.remainingCredits ?? 10,
              dailyLimit: res.dailyLimit ?? 10
            });
          }
        })
        .catch(() => {});
    }
  }, [isAuthenticated, isOpen]);

  // Persist session messages
  useEffect(() => {
    try {
      sessionStorage.setItem("campuscode_ai_messages", JSON.stringify(messages));
    } catch {}
  }, [messages]);

  // Scroll to latest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, isOpen]);

  if (!isAuthenticated) return null;

  const handleSend = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    if (credits.remainingCredits <= 0) {
      setErrorMsg(`You have used all ${credits.dailyLimit || 10} of your daily AI credits. Resets tonight at midnight IST!`);
      return;
    }

    setErrorMsg("");
    setInput("");

    const userMessage = { role: "user", text: query };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const historyPayload = messages.slice(-4).map((m) => ({
        role: m.role === "user" ? "user" : "model",
        text: m.text
      }));

      const res = await aiApi.chat({
        message: query,
        history: historyPayload
      });

      const aiReply = res?.reply || "I am currently unable to answer. Please try again in a moment.";
      setMessages([...nextMessages, { role: "model", text: aiReply }]);

      if (typeof res?.remainingCredits === "number") {
        setCredits((prev) => ({
          ...prev,
          remainingCredits: res.remainingCredits
        }));
      }
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Failed to reach AI Mentor. Please try again.";
      setErrorMsg(msg);
      if (err?.status === 429) {
        setCredits((prev) => ({ ...prev, remainingCredits: 0 }));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearHistory = () => {
    setMessages([]);
    sessionStorage.removeItem("campuscode_ai_messages");
  };

  const hasMessages = messages.length > 0;

  return (
    <>
      <style>{`
        @keyframes campusAiSlideIn {
          from {
            opacity: 0;
            transform: translateY(18px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      {/* Floating Robot Launcher Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open Campus Code AI Mentor"
          title="Open AI Mentor"
          type="button"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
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
            e.currentTarget.style.transform = "scale(1.12) translateY(-4px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1) translateY(0)";
          }}
        >
          <div
            style={{
              position: "relative",
              width: "74px",
              height: "74px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            {/* Animated Robot Video / GIF */}
            <video
              src="/robot.webm"
              autoPlay
              loop
              muted
              playsInline
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                filter: "drop-shadow(0 8px 24px rgba(47, 128, 237, 0.55))",
                pointerEvents: "none"
              }}
            />

            {/* Daily Credits Badge on top-right of Robot */}
            {credits.remainingCredits > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "2px",
                  right: "2px",
                  backgroundColor: "#00f076",
                  color: "#0a0d1a",
                  padding: "2px 7px",
                  borderRadius: "9999px",
                  fontSize: "11px",
                  fontWeight: 900,
                  boxShadow: "0 2px 10px rgba(0, 240, 118, 0.6)",
                  border: "2px solid #111424",
                  lineHeight: 1
                }}
              >
                {credits.remainingCredits}
              </span>
            )}
          </div>
        </button>
      )}

      {/* Slide-over Drawer / Chat Popup */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Campus Code AI Mentor"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            width: "410px",
            maxWidth: "calc(100vw - 32px)",
            height: "640px",
            maxHeight: "calc(100vh - 40px)",
            backgroundColor: "#111424",
            borderRadius: "28px",
            border: "1.5px solid rgba(255, 255, 255, 0.1)",
            boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 40px rgba(47, 128, 237, 0.18)",
            zIndex: 10000,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "16px 20px",
              background: "#15182e",
              borderBottom: "1px solid rgba(255, 255, 255, 0.07)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 3
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  backgroundColor: "#111424",
                  border: "1.5px solid rgba(47, 128, 237, 0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  boxShadow: "0 4px 12px rgba(47, 128, 237, 0.4)"
                }}
              >
                <video
                  src="/robot.webm"
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{ width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }}
                />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 800, color: "#ffffff", display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>AI Mentor</span>
                  <span
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "50%",
                      backgroundColor: "#00f076",
                      display: "inline-block",
                      boxShadow: "0 0 8px #00f076"
                    }}
                  />
                </div>
                <div style={{ fontSize: "11px", color: "#8e98ac", fontWeight: 500 }}>
                  Silicon University
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {/* Daily Credits Badge */}
              <div
                title="Credits reset every midnight IST"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "11px",
                  fontWeight: 800,
                  padding: "5px 10px",
                  borderRadius: "9999px",
                  backgroundColor: credits.remainingCredits > 0 ? "rgba(0, 240, 118, 0.12)" : "rgba(239, 68, 68, 0.15)",
                  color: credits.remainingCredits > 0 ? "#00f076" : "#f87171",
                  border: `1.5px solid ${credits.remainingCredits > 0 ? "rgba(0, 240, 118, 0.3)" : "rgba(248, 113, 113, 0.3)"}`
                }}
              >
                <Zap size={11} fill={credits.remainingCredits > 0 ? "#00f076" : "#f87171"} />
                <span>{credits.remainingCredits}/{credits.dailyLimit} left</span>
              </div>

              {hasMessages && (
                <button
                  onClick={handleClearHistory}
                  title="Clear chat and return to home"
                  type="button"
                  style={{
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "none",
                    borderRadius: "50%",
                    color: "#8e98ac",
                    cursor: "pointer",
                    width: "30px",
                    height: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.15s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = "#ffffff";
                    e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = "#8e98ac";
                    e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.05)";
                  }}
                >
                  <RotateCcw size={14} />
                </button>
              )}

              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                type="button"
                style={{
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "none",
                  borderRadius: "50%",
                  color: "#8e98ac",
                  cursor: "pointer",
                  width: "30px",
                  height: "30px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.15s ease"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = "#ffffff";
                  e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.1)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = "#8e98ac";
                  e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.05)";
                }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages Container with Smooth Animated Hero Glide */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              position: "relative"
            }}
          >
            {/* Dynamic Roaming Neon Snakes (Move freely throughout the whole chat window) */}
            <SnakeCanvas hasMessages={hasMessages} />

            {/* ============================================================== */}
            {/* CLEAN "Hello!" HERO (Smoothly glides upward when chatting)     */}
            {/* ============================================================== */}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: hasMessages ? "6px" : "110px",
                paddingBottom: hasMessages ? "6px" : "40px",
                transition: "all 0.55s cubic-bezier(0.16, 1, 0.3, 1)",
                borderBottom: hasMessages ? "1px solid rgba(255, 255, 255, 0.06)" : "none",
                marginBottom: hasMessages ? "8px" : "0"
              }}
            >
              {/* Clean Typography */}
              <div style={{ position: "relative", zIndex: 1, maxWidth: "320px" }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: hasMessages ? "24px" : "48px",
                    fontWeight: 900,
                    color: "#ffffff",
                    letterSpacing: "-0.04em",
                    lineHeight: 1,
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  Hello!
                </h1>
                <p
                  style={{
                    margin: hasMessages ? "6px 0 0 0" : "12px 0 0 0",
                    fontSize: hasMessages ? "11.5px" : "13px",
                    color: hasMessages ? "#64748b" : "#8e98ac",
                    lineHeight: 1.55,
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  Welcome, <strong style={{ color: hasMessages ? "#94a3b8" : "#ffffff" }}>{user?.name ? user.name.split(" ")[0] : "Student"}</strong>. I'm your Campus Code AI Mentor for DSA, problem hints, and leaderboard guidance.
                </p>
              </div>
            </div>

            {/* ============================================================== */}
            {/* CONVERSATION MESSAGES (Animate in smoothly from below)          */}
            {/* ============================================================== */}
            {messages.map((m, idx) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    gap: "8px",
                    flexDirection: isUser ? "row-reverse" : "row",
                    alignItems: "flex-start",
                    animation: "campusAiSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) both"
                  }}
                >
                  <div
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      backgroundColor: isUser ? "#2f80ed" : "#1a1f38",
                      border: isUser ? "none" : "1.5px solid rgba(255, 255, 255, 0.1)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: "2px"
                    }}
                  >
                    {isUser ? <UserIcon size={14} /> : <Bot size={15} color="#00f076" />}
                  </div>

                  <div
                    style={{
                      maxWidth: "85%",
                      padding: "10px 14px",
                      borderRadius: "16px",
                      borderBottomRightRadius: isUser ? "4px" : "16px",
                      borderBottomLeftRadius: isUser ? "16px" : "4px",
                      backgroundColor: isUser ? "#2f80ed" : "#161b33",
                      color: isUser ? "#ffffff" : "#f1f5f9",
                      fontSize: "13px",
                      lineHeight: "1.55",
                      border: isUser ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                      boxShadow: isUser
                        ? "0 4px 15px rgba(47, 128, 237, 0.3)"
                        : "0 4px 15px rgba(0, 0, 0, 0.2)",
                      wordBreak: "break-word"
                    }}
                  >
                    {isUser ? m.text : renderFormattedMessage(m.text)}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  animation: "campusAiSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) both"
                }}
              >
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "50%",
                    backgroundColor: "#1a1f38",
                    color: "#00f076",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Sparkles size={14} />
                </div>
                <div
                  style={{
                    padding: "8px 14px",
                    borderRadius: "14px",
                    backgroundColor: "#161b33",
                    color: "#8e98ac",
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    border: "1px solid rgba(255, 255, 255, 0.08)"
                  }}
                >
                  <span className="spinner" style={{ width: "12px", height: "12px" }} />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: "10px",
                  backgroundColor: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  color: "#fca5a5",
                  fontSize: "12px",
                  animation: "campusAiSlideIn 0.35s ease both"
                }}
              >
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input Area */}
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "#15182e",
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
              zIndex: 3
            }}
          >
            {credits.remainingCredits <= 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "10px",
                  fontSize: "12px",
                  color: "#f87171",
                  backgroundColor: "rgba(239, 68, 68, 0.1)",
                  borderRadius: "12px",
                  fontWeight: 600
                }}
              >
                ⚡ Daily limit reached (0/{credits.dailyLimit} credits left). Resets at midnight IST!
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  backgroundColor: "#101322",
                  borderRadius: "9999px",
                  padding: "4px 4px 4px 14px",
                  border: "1px solid rgba(255, 255, 255, 0.1)"
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Ask a coding question or for a hint..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  maxLength={1000}
                  style={{
                    flex: 1,
                    backgroundColor: "transparent",
                    border: "none",
                    color: "#ffffff",
                    fontSize: "13px",
                    outline: "none"
                  }}
                />
                <button
                  onClick={() => handleSend()}
                  disabled={loading || !input.trim()}
                  type="button"
                  aria-label="Send message"
                  style={{
                    backgroundColor: input.trim() && !loading ? "#2f80ed" : "#222744",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "50%",
                    width: "36px",
                    height: "36px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: input.trim() && !loading ? "pointer" : "not-allowed",
                    boxShadow: input.trim() && !loading ? "0 4px 12px rgba(47, 128, 237, 0.5)" : "none",
                    transition: "all 0.15s ease",
                    flexShrink: 0
                  }}
                >
                  <Send size={15} />
                </button>
              </div>
            )}
            <div style={{ textAlign: "center", marginTop: "6px", fontSize: "10px", color: "#5e6a82" }}>
              Campus Code AI Mentor • {credits.dailyLimit} questions/day
            </div>
          </div>
        </div>
      )}
    </>
  );
}
