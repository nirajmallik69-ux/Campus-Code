import React, { useState, useEffect, useRef } from "react";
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
        <strong key={bIdx} style={{ color: "#ffffff", fontWeight: 600 }}>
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
        opacity: hasMessages ? 0.2 : 0.9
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
              dailyLimit: res.dailyLimit ?? 10,
              isAdmin: Boolean(res.isAdmin)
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

    if (credits.dailyLimit < 9999 && !credits.isAdmin && credits.remainingCredits <= 0) {
      setErrorMsg(`Daily limit of ${credits.dailyLimit || 10} credits reached. Resets at midnight IST.`);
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

      const aiReply = res?.reply || "Unable to answer right now. Please try again in a moment.";
      setMessages([...nextMessages, { role: "model", text: aiReply }]);

      if (typeof res?.remainingCredits === "number") {
        setCredits((prev) => ({
          ...prev,
          remainingCredits: res.remainingCredits,
          dailyLimit: res.dailyLimit ?? prev.dailyLimit,
          isAdmin: res.isAdmin ?? prev.isAdmin
        }));
      }
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Failed to reach mentor. Please try again.";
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
      `}</style>

      {/* Floating Robot Launcher Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Mentor"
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
              autoPlay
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

      {/* Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Campus Bot"
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            width: "410px",
            maxWidth: "calc(100vw - 32px)",
            height: "640px",
            maxHeight: "calc(100vh - 40px)",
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
          {/* Minimalist Header */}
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
              {/* Minimal Credits Text */}
              <span
                style={{
                  fontSize: "11px",
                  color: "#64748b",
                  fontFamily: "ui-monospace, monospace"
                }}
              >
                {credits.dailyLimit >= 9999 || credits.isAdmin ? "Admin Access" : `${credits.remainingCredits}/${credits.dailyLimit} left`}
              </span>

              {hasMessages && (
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

          {/* Messages Container */}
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

            {/* Clean Hello Hero */}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: hasMessages ? "4px" : "110px",
                paddingBottom: hasMessages ? "4px" : "36px",
                transition: "all 0.55s cubic-bezier(0.16, 1, 0.3, 1)",
                borderBottom: hasMessages ? "1px solid rgba(255, 255, 255, 0.05)" : "none",
                marginBottom: hasMessages ? "6px" : "0"
              }}
            >
              <div style={{ position: "relative", zIndex: 1, maxWidth: "300px" }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: hasMessages ? "22px" : "44px",
                    fontWeight: 700,
                    color: "#ffffff",
                    letterSpacing: "-0.03em",
                    lineHeight: 1,
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  Hello!
                </h1>
                <p
                  style={{
                    margin: hasMessages ? "4px 0 0 0" : "10px 0 0 0",
                    fontSize: hasMessages ? "11px" : "12.5px",
                    color: hasMessages ? "#64748b" : "#8e98ac",
                    lineHeight: 1.5,
                    transition: "all 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  Welcome, <strong style={{ color: hasMessages ? "#94a3b8" : "#ffffff", fontWeight: 600 }}>{user?.name ? user.name.split(" ")[0] : "Student"}</strong>. Ask for problem hints, time complexity analysis, or leaderboard guidance.
                </p>
              </div>
            </div>

            {/* Conversation Messages */}
            {messages.map((m, idx) => {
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
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Minimalist Input Area */}
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "#111526",
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              zIndex: 3
            }}
          >
            {credits.dailyLimit < 9999 && !credits.isAdmin && credits.remainingCredits <= 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "8px",
                  fontSize: "12px",
                  color: "#94a3b8"
                }}
              >
                Daily limit reached ({credits.dailyLimit} questions). Resets at midnight IST.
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
                  placeholder="Ask a question..."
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
