import React, { useState, useEffect, useRef } from "react";
import { Sparkles, X, Send, Bot, User as UserIcon, Copy, Check, RotateCcw, ChevronDown, Zap } from "lucide-react";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const STARTER_PROMPTS = [
  { icon: "💡", label: "LeetCode Hint", text: "Can you give me a gentle intuition hint for Two Sum on LeetCode without writing out the full code?" },
  { icon: "⏱️", label: "Explain Big-O", text: "Explain time and space complexity of Merge Sort vs Quick Sort in simple terms." },
  { icon: "🏆", label: "Leaderboard Points", text: "How are points and rankings calculated on Campus Code?" },
  { icon: "🚀", label: "Easy to Medium", text: "How should I transition from solving LeetCode Easy problems to Medium problems?" }
];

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
                <span style={{ position: "absolute", left: 0, top: "2px", color: "var(--primary-400, #60a5fa)" }}>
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
  // Regex to match inline code `code` and bold **bold**
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);

  return tokens.map((token, idx) => {
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={idx}
          style={{
            backgroundColor: "rgba(30, 41, 59, 0.8)",
            color: "#38bdf8",
            padding: "2px 6px",
            borderRadius: "4px",
            fontSize: "12px",
            fontFamily: "Consolas, Monaco, monospace",
            border: "1px solid rgba(56, 189, 248, 0.2)"
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={idx} style={{ color: "#f8fafc", fontWeight: 700 }}>
          {token.slice(2, -2)}
        </strong>
      );
    }
    return token;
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
        border: "1px solid rgba(255, 255, 255, 0.1)",
        backgroundColor: "#030712",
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
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          color: "#94a3b8",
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
            color: copied ? "#4ade80" : "#94a3b8",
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

  // Fetch student daily credits when opened
  useEffect(() => {
    if (isAuthenticated && isOpen) {
      aiApi
        .getCredits()
        .then((res) => {
          if (res) {
            setCredits({
              remainingCredits: res.remainingCredits ?? 5,
              dailyLimit: res.dailyLimit ?? 5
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

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open Campus Code AI Mentor"
          type="button"
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 9999,
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "12px 18px",
            borderRadius: "9999px",
            backgroundColor: "#2563eb",
            background: "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)",
            color: "#ffffff",
            fontWeight: 700,
            fontSize: "14px",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            boxShadow: "0 10px 25px -5px rgba(37, 99, 235, 0.5), 0 0 15px rgba(59, 130, 246, 0.3)",
            cursor: "pointer",
            transition: "all 0.2s ease"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.05)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
          }}
        >
          <Sparkles size={17} style={{ animation: "pulse 2s infinite" }} />
          <span>AI Mentor</span>
          {credits.remainingCredits > 0 && (
            <span
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.2)",
                padding: "2px 7px",
                borderRadius: "9999px",
                fontSize: "11px",
                fontWeight: 800
              }}
            >
              {credits.remainingCredits}
            </span>
          )}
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
            width: "420px",
            maxWidth: "calc(100vw - 32px)",
            height: "600px",
            maxHeight: "calc(100vh - 40px)",
            backgroundColor: "#0f172a",
            borderRadius: "16px",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 30px rgba(37, 99, 235, 0.2)",
            zIndex: 10000,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden"
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "14px 18px",
              background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff"
                }}
              >
                <Bot size={18} />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#f8fafc", display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>AI Code Mentor</span>
                  <span
                    style={{
                      fontSize: "10px",
                      backgroundColor: "rgba(56, 189, 248, 0.15)",
                      color: "#38bdf8",
                      padding: "1px 6px",
                      borderRadius: "4px",
                      fontWeight: 700
                    }}
                  >
                    GEMINI
                  </span>
                </div>
                <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                  DSA & Competitive Programming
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
                  fontWeight: 700,
                  padding: "4px 8px",
                  borderRadius: "6px",
                  backgroundColor: credits.remainingCredits > 0 ? "rgba(34, 197, 94, 0.15)" : "rgba(239, 68, 68, 0.15)",
                  color: credits.remainingCredits > 0 ? "#4ade80" : "#f87171",
                  border: `1px solid ${credits.remainingCredits > 0 ? "rgba(74, 222, 128, 0.2)" : "rgba(248, 113, 113, 0.2)"}`
                }}
              >
                <Zap size={11} />
                <span>{credits.remainingCredits}/{credits.dailyLimit} left</span>
              </div>

              {messages.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  title="Clear chat history"
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: "4px",
                    display: "flex"
                  }}
                >
                  <RotateCcw size={15} />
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
                  padding: "4px",
                  display: "flex"
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages Container */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "14px"
            }}
          >
            {messages.length === 0 && (
              <div style={{ textAlign: "center", padding: "16px 8px" }}>
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "12px",
                    background: "rgba(59, 130, 246, 0.1)",
                    border: "1px solid rgba(59, 130, 246, 0.2)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#60a5fa",
                    marginBottom: "12px"
                  }}
                >
                  <Sparkles size={24} />
                </div>
                <h4 style={{ margin: "0 0 6px 0", fontSize: "15px", color: "#f1f5f9", fontWeight: 700 }}>
                  Hey {user?.name ? user.name.split(" ")[0] : "there"}! 👋
                </h4>
                <p style={{ margin: 0, fontSize: "12px", color: "#94a3b8", lineHeight: "1.5" }}>
                  I'm your Campus Code AI Mentor. Ask me for hints on problems, time complexity breakdowns, or contest strategies!
                </p>

                {/* Quick Starters */}
                <div style={{ marginTop: "18px", display: "flex", flexDirection: "column", gap: "8px", textAlign: "left" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    Suggested Questions
                  </div>
                  {STARTER_PROMPTS.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(p.text)}
                      type="button"
                      style={{
                        padding: "9px 12px",
                        backgroundColor: "rgba(30, 41, 59, 0.6)",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "8px",
                        color: "#cbd5e1",
                        fontSize: "12px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        textAlign: "left",
                        transition: "all 0.15s ease"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "rgba(59, 130, 246, 0.15)";
                        e.currentTarget.style.borderColor = "rgba(59, 130, 246, 0.3)";
                        e.currentTarget.style.color = "#93c5fd";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "rgba(30, 41, 59, 0.6)";
                        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.08)";
                        e.currentTarget.style.color = "#cbd5e1";
                      }}
                    >
                      <span style={{ fontSize: "14px" }}>{p.icon}</span>
                      <span style={{ flex: 1 }}>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    gap: "8px",
                    flexDirection: isUser ? "row-reverse" : "row",
                    alignItems: "flex-start"
                  }}
                >
                  <div
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      backgroundColor: isUser ? "#2563eb" : "#334155",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: "2px"
                    }}
                  >
                    {isUser ? <UserIcon size={14} /> : <Bot size={14} />}
                  </div>

                  <div
                    style={{
                      maxWidth: "85%",
                      padding: "10px 14px",
                      borderRadius: "12px",
                      borderBottomRightRadius: isUser ? "2px" : "12px",
                      borderBottomLeftRadius: isUser ? "12px" : "2px",
                      backgroundColor: isUser ? "#1d4ed8" : "#1e293b",
                      color: isUser ? "#ffffff" : "#f1f5f9",
                      fontSize: "13px",
                      wordBreak: "break-word",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.2)"
                    }}
                  >
                    {isUser ? m.text : renderFormattedMessage(m.text)}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <div
                  style={{
                    width: "26px",
                    height: "26px",
                    borderRadius: "6px",
                    backgroundColor: "#334155",
                    color: "#60a5fa",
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
                    borderRadius: "12px",
                    backgroundColor: "#1e293b",
                    color: "#94a3b8",
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px"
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
                  borderRadius: "8px",
                  backgroundColor: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  color: "#fca5a5",
                  fontSize: "12px"
                }}
              >
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input */}
          <div
            style={{
              padding: "12px 14px",
              backgroundColor: "#0b1329",
              borderTop: "1px solid rgba(255, 255, 255, 0.08)"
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
                  borderRadius: "8px",
                  fontWeight: 600
                }}
              >
                ⚡ Daily limit reached (0/5 credits left). Resets at midnight IST!
              </div>
            ) : (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Ask a coding question or for a hint..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  maxLength={1000}
                  style={{
                    flex: 1,
                    backgroundColor: "#1e293b",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    borderRadius: "8px",
                    padding: "10px 14px",
                    color: "#f8fafc",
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
                    backgroundColor: input.trim() && !loading ? "#2563eb" : "#334155",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "8px",
                    width: "38px",
                    height: "38px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: input.trim() && !loading ? "pointer" : "not-allowed",
                    transition: "all 0.15s ease"
                  }}
                >
                  <Send size={16} />
                </button>
              </div>
            )}
            <div style={{ textAlign: "center", marginTop: "6px", fontSize: "10px", color: "#64748b" }}>
              Campus Code AI Coach • 5 free questions/day
            </div>
          </div>
        </div>
      )}
    </>
  );
}
