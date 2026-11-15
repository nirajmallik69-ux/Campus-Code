import React, { useState, useEffect, useRef } from "react";
import { Sparkles, X, Send, Bot, User as UserIcon, Copy, Check, RotateCcw, ArrowLeft, Zap, Code2, Trophy, HelpCircle } from "lucide-react";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const CATEGORIES = [
  { id: "all", label: "All Topics", color: "#00f076" },
  { id: "dsa", label: "DSA & Hints", color: "#2f80ed" },
  { id: "rank", label: "Points & Rank", color: "#00f076" },
  { id: "interview", label: "Big-O & Prep", color: "#ffb703" }
];

const PROMPTS_BY_CATEGORY = {
  all: [
    { category: "dsa", dotColor: "#2f80ed", label: "LeetCode Two Sum Hint", text: "Can you give me a gentle intuition hint for Two Sum on LeetCode without writing out the full code?" },
    { category: "rank", dotColor: "#00f076", label: "Campus Points & Ranks", text: "How are points and rankings calculated across platforms on Campus Code?" },
    { category: "interview", dotColor: "#ffb703", label: "Merge vs Quick Sort", text: "Explain time and space complexity of Merge Sort vs Quick Sort in simple terms." },
    { category: "dsa", dotColor: "#2f80ed", label: "Easy to Medium Transition", text: "How should I transition from solving LeetCode Easy problems to Medium problems?" }
  ],
  dsa: [
    { category: "dsa", dotColor: "#2f80ed", label: "Two Pointers Pattern", text: "When should I use the Two Pointers pattern in array problems? Give simple examples." },
    { category: "dsa", dotColor: "#2f80ed", label: "Binary Search On Answer", text: "Explain the 'Binary Search on Answer' technique with an intuitive problem example." },
    { category: "dsa", dotColor: "#2f80ed", label: "Dynamic Programming Steps", text: "What is the step-by-step framework to convert a recursive solution into memoized DP?" }
  ],
  rank: [
    { category: "rank", dotColor: "#00f076", label: "How to Improve My Standing", text: "How can I improve my campus ranking and what problems give the most points?" },
    { category: "rank", dotColor: "#00f076", label: "Platform Sync Rules", text: "How often does my coding score sync, and why is my username locked?" },
    { category: "rank", dotColor: "#00f076", label: "CodeChef & GfG Scoring", text: "Explain the exact scoring rules for CodeChef ratings and GeeksforGeeks problems." }
  ],
  interview: [
    { category: "interview", dotColor: "#ffb703", label: "Big-O Complexity Cheat Sheet", text: "Give me a quick intuition cheat sheet for Big-O time and space complexities." },
    { category: "interview", dotColor: "#ffb703", label: "Top 5 Must-Do Blind 75", text: "Which 5 fundamental problems from Blind 75 should every college student master first?" },
    { category: "interview", dotColor: "#ffb703", label: "Interview Communication Tips", text: "How should I communicate my thought process to an interviewer before writing code?" }
  ]
};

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

export default function AiMentor() {
  const { isAuthenticated, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");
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

  const currentPrompts = PROMPTS_BY_CATEGORY[activeCategory] || PROMPTS_BY_CATEGORY.all;

  return (
    <>
      {/* Floating Action Button with modern glowing aura */}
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
            gap: "9px",
            padding: "12px 20px",
            borderRadius: "9999px",
            backgroundColor: "#15182e",
            color: "#ffffff",
            fontWeight: 700,
            fontSize: "13.5px",
            border: "1.5px solid #2f80ed",
            boxShadow: "0 10px 30px -5px rgba(47, 128, 237, 0.4), 0 0 15px rgba(47, 128, 237, 0.2)",
            cursor: "pointer",
            transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.05)";
            e.currentTarget.style.boxShadow = "0 12px 35px -5px rgba(47, 128, 237, 0.6), 0 0 20px rgba(47, 128, 237, 0.4)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow = "0 10px 30px -5px rgba(47, 128, 237, 0.4), 0 0 15px rgba(47, 128, 237, 0.2)";
          }}
        >
          <Sparkles size={16} color="#2f80ed" style={{ animation: "pulse 2s infinite" }} />
          <span>AI Mentor</span>
          {credits.remainingCredits > 0 && (
            <span
              style={{
                backgroundColor: "#00f076",
                color: "#0a0d1a",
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

      {/* Slide-over Drawer / Chat Popup styled as the reference screen */}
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
              zIndex: 2
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: "#2f80ed",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  boxShadow: "0 4px 12px rgba(47, 128, 237, 0.4)"
                }}
              >
                <Bot size={18} />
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
              {/* Daily Credits Badge styled with neon green accent */}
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

              {messages.length > 0 && (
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

          {/* Messages & Home Screen Container */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: messages.length === 0 ? "0" : "16px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              position: "relative"
            }}
          >
            {/* ============================================================== */}
            {/* HOME WELCOME SCREEN (Directly matching the "Hello!" reference)  */}
            {/* ============================================================== */}
            {messages.length === 0 && (
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  minHeight: "100%",
                  padding: "24px 22px",
                  boxSizing: "border-box",
                  overflow: "hidden"
                }}
              >
                {/* Background Electric Blue Swirling Doodles (matching reference image) */}
                <svg
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    pointerEvents: "none",
                    zIndex: 0
                  }}
                  viewBox="0 0 400 500"
                  fill="none"
                >
                  {/* Top loop ribbon */}
                  <path
                    d="M -30 110 C 30 120, 60 50, 85 25 C 115 -5, 140 45, 115 85 C 90 125, 75 60, 115 35 C 150 15, 180 50, 210 100"
                    stroke="#2f80ed"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.9"
                  />
                  {/* Top right circular arc */}
                  <path
                    d="M 330 60 C 380 90, 390 160, 340 190 C 310 210, 300 160, 330 120"
                    stroke="#2f80ed"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  {/* Bottom left curve */}
                  <path
                    d="M -20 280 C 45 300, 60 380, 15 420 C -20 450, -30 400, -10 350"
                    stroke="#2f80ed"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                </svg>

                {/* Content Overlay */}
                <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: 1 }}>
                  {/* Big Bold Typography */}
                  <div style={{ marginTop: "32px", marginBottom: "14px" }}>
                    <h1
                      style={{
                        margin: 0,
                        fontSize: "46px",
                        fontWeight: 900,
                        color: "#ffffff",
                        letterSpacing: "-0.04em",
                        lineHeight: 1
                      }}
                    >
                      Hello!
                    </h1>
                    <p
                      style={{
                        margin: "12px 0 0 0",
                        fontSize: "12.5px",
                        color: "#8e98ac",
                        lineHeight: 1.55,
                        maxWidth: "290px"
                      }}
                    >
                      Welcome, <strong style={{ color: "#ffffff" }}>{user?.name ? user.name.split(" ")[0] : "Student"}</strong>. I'm your Campus Code AI Mentor for DSA, problem hints, and leaderboard guidance.
                    </p>
                  </div>

                  {/* Dual Action Pill Buttons (matching [Login] & [Sign Up] in the photo) */}
                  <div style={{ display: "flex", gap: "10px", marginTop: "16px", marginBottom: "22px" }}>
                    {/* Outline Pill Button */}
                    <button
                      onClick={() => handleSend("Can you give me a gentle intuition hint for Two Sum on LeetCode without full code?")}
                      type="button"
                      style={{
                        flex: 1,
                        padding: "12px 14px",
                        borderRadius: "9999px",
                        backgroundColor: "rgba(255, 255, 255, 0.03)",
                        border: "1.5px solid rgba(255, 255, 255, 0.22)",
                        color: "#ffffff",
                        fontWeight: 700,
                        fontSize: "13px",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        textAlign: "center"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = "#2f80ed";
                        e.currentTarget.style.backgroundColor = "rgba(47, 128, 237, 0.08)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.22)";
                        e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.03)";
                      }}
                    >
                      LeetCode Hint
                    </button>

                    {/* Solid Electric Blue Pill Button */}
                    <button
                      onClick={() => {
                        inputRef.current?.focus();
                      }}
                      type="button"
                      style={{
                        flex: 1,
                        padding: "12px 14px",
                        borderRadius: "9999px",
                        backgroundColor: "#2f80ed",
                        border: "none",
                        color: "#ffffff",
                        fontWeight: 700,
                        fontSize: "13px",
                        cursor: "pointer",
                        boxShadow: "0 8px 20px -4px rgba(47, 128, 237, 0.5)",
                        transition: "all 0.15s ease",
                        textAlign: "center"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-1px)";
                        e.currentTarget.style.boxShadow = "0 10px 24px -4px rgba(47, 128, 237, 0.7)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "translateY(0)";
                        e.currentTarget.style.boxShadow = "0 8px 20px -4px rgba(47, 128, 237, 0.5)";
                      }}
                    >
                      Ask Question
                    </button>
                  </div>

                  {/* Topic Selector Chips with neon green active state (inspired by Screen 2 & 3) */}
                  <div style={{ marginBottom: "14px" }}>
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#5e6a82",
                        marginBottom: "8px",
                        fontWeight: 600,
                        textAlign: "center"
                      }}
                    >
                      or explore topics
                    </div>

                    <div style={{ display: "flex", gap: "6px", justifyContent: "center", flexWrap: "wrap" }}>
                      {CATEGORIES.map((cat) => {
                        const isActive = activeCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                            type="button"
                            style={{
                              padding: "6px 12px",
                              borderRadius: "9999px",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              backgroundColor: isActive ? "#00f076" : "rgba(255, 255, 255, 0.05)",
                              color: isActive ? "#0a0d1a" : "#8e98ac",
                              border: isActive ? "none" : "1px solid rgba(255, 255, 255, 0.1)"
                            }}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Starter Prompt Cards (styled like the list cards in Screen 3) */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
                    {currentPrompts.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(p.text)}
                        type="button"
                        style={{
                          padding: "10px 14px",
                          backgroundColor: "#161b33",
                          border: "1px solid rgba(255, 255, 255, 0.07)",
                          borderRadius: "14px",
                          color: "#cbd5e1",
                          fontSize: "12px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          textAlign: "left",
                          transition: "all 0.15s ease"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#1d2342";
                          e.currentTarget.style.borderColor = "#2f80ed";
                          e.currentTarget.style.transform = "translateX(2px)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "#161b33";
                          e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.07)";
                          e.currentTarget.style.transform = "translateX(0)";
                        }}
                      >
                        {/* Circular colored avatar ring */}
                        <div
                          style={{
                            width: "22px",
                            height: "22px",
                            borderRadius: "50%",
                            border: `2px solid ${p.dotColor}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0
                          }}
                        >
                          <div
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              backgroundColor: p.dotColor
                            }}
                          />
                        </div>
                        <span style={{ flex: 1, fontWeight: 600, color: "#e2e8f0" }}>{p.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Bottom Signature 3 Concentric Indicator Rings (matching the reference screen) */}
                  <div style={{ marginTop: "auto", paddingTop: "18px", textAlign: "center" }}>
                    <div style={{ display: "inline-flex", gap: "14px", alignItems: "center" }}>
                      {/* Blue Ring */}
                      <button
                        onClick={() => setActiveCategory("dsa")}
                        title="DSA & Coding"
                        type="button"
                        style={{
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          border: "2px solid #2f80ed",
                          backgroundColor: "transparent",
                          cursor: "pointer",
                          padding: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#2f80ed" }} />
                      </button>

                      {/* Neon Green Ring */}
                      <button
                        onClick={() => setActiveCategory("rank")}
                        title="Leaderboard & Points"
                        type="button"
                        style={{
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          border: "2px solid #00f076",
                          backgroundColor: "transparent",
                          cursor: "pointer",
                          padding: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#00f076" }} />
                      </button>

                      {/* Gold Ring */}
                      <button
                        onClick={() => setActiveCategory("interview")}
                        title="Interview & Complexity"
                        type="button"
                        style={{
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          border: "2px solid #ffb703",
                          backgroundColor: "transparent",
                          cursor: "pointer",
                          padding: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#ffb703" }} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* ACTIVE CHAT CONVERSATION MESSAGES                              */}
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
                    alignItems: "flex-start"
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
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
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
                  fontSize: "12px"
                }}
              >
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input Area (styled like the bottom bar in Screens 2 & 3) */}
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "#15182e",
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
              zIndex: 2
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
