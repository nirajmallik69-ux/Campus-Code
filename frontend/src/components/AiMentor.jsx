import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  ArrowUp, ArrowDown, ArrowsInSimple, ArrowsOutSimple, ArrowClockwise, ChatsCircle,
  Check, Copy, PencilSimple, Plus, Robot, Stop, ThumbsDown, ThumbsUp, Trash, X
} from "@phosphor-icons/react";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useMentorThreads } from "./useMentorThreads";
import "./AiMentor.css";

const MentorStudio = lazy(() => import("./MentorStudio"));
const MentorMarkdown = lazy(() => import("./MentorMarkdown"));

function Tool({ label, children, ...props }) {
  return <button type="button" className="mb-tool" aria-label={label} title={label} {...props}>{children}</button>;
}

function relative(time, now) {
  if (!time) return "";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (!minutes) return "Just now";
  if (minutes < 60) return minutes + "m ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
  return new Date(time).toLocaleDateString();
}

function Credits({ credits, now }) {
  if (credits.isAdmin) return <small>Admin access</small>;
  const { remainingCredits, dailyLimit, resetsAt } = credits;
  if (remainingCredits == null) return <small>Campus stats are free</small>;
  const minutes = Math.max(0, Math.ceil((Date.parse(resetsAt) - now) / 60000));
  return <div className="mb-credits">
    <progress value={remainingCredits} max={dailyLimit} aria-label="AI credits remaining" />
    {remainingCredits}/{dailyLimit} AI credits
    {Number.isFinite(minutes) && <span> · Reset in {Math.floor(minutes / 60)}h {minutes % 60}m</span>}
  </div>;
}

function History({ manager, openChat, now }) {
  const [edit, setEdit] = useState(null);
  return <div className="mb-history">
    <h3>Conversations</h3>
    <p>Saved in this tab until logout. Up to 12 chats, each with the latest 20 exchanges.</p>
    {manager.threads.map(t => (
      <div className="mb-row" key={t.id}>
        {edit?.id === t.id ? (
          <form onSubmit={e => {
            e.preventDefault();
            if (edit.remove) manager.remove(t.id);
            else manager.edit(t.id, { title: edit.title.trim() });
            setEdit(null);
          }}>
            {edit.remove ? <span>Delete “{t.title || "New chat"}”?</span> :
              <input autoFocus aria-label="Chat title" maxLength={60} value={edit.title}
                onChange={e => setEdit({ ...edit, title: e.target.value })} />}
            <button type="submit" disabled={!edit.remove && !edit.title.trim()}>{edit.remove ? "Delete" : "Save"}</button>
            <Tool label="Cancel" onClick={() => setEdit(null)}><X /></Tool>
          </form>
        ) : <>
          <button className="mb-select" aria-current={manager.chat.id === t.id} onClick={() => openChat(t.id)}>
            {t.title || "New chat"}<small>{relative(t.updated, now)}</small>
          </button>
          <Tool label="Rename chat" onClick={() => setEdit({ id: t.id, title: t.title })}><PencilSimple /></Tool>
          <Tool label="Delete chat" onClick={() => setEdit({ id: t.id, remove: true })}><Trash /></Tool>
        </>}
      </div>
    ))}
  </div>;
}

function CopyMessage({ text }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Copy failed");
    }
    setTimeout(() => setStatus(""), 1800);
  }
  return <Tool label="Copy message" onClick={copy}>
    {status === "Copied" ? <Check /> : <Copy />}
    {status && <small role="status">{status}</small>}
  </Tool>;
}

function suggestions(messages, location) {
  const last = messages.at(-1);
  if (last?.target && last.actions?.includes("compare")) return ["How far behind am I?", "My progress this week"];
  if (last?.local) return ["Who is above me?", "How do I reach the top 10?", "My progress this week"].filter(q => q !== messages.at(-2)?.text);
  if (last) return ["Give me an example", "Explain it step by step"];
  if (location.pathname === "/compare") {
    const id = new URLSearchParams(location.search).get("right")?.slice(0, 64);
    if (id) return ["Compare me with " + id, "Who is above me?", "My branch rank"];
  }
  return ["My branch rank", "Who is above me?", "My progress this week", "Which platform should I focus on?"];
}

function AppleHello() {
  return (
    <div
      style={{
        display: "inline-block",
        position: "relative",
        userSelect: "none"
      }}
    >
      <svg
        className="apple-hello-svg"
        viewBox="-109.06069946289062 -9 2504.0606994628906 746.156005859375"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          width: "175px",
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
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="60%" stopColor="var(--accent-2)" />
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
            strokeWidth="70"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="apple-hello-p2"
            pathLength="1000"
            d="M78.21453094482422,37.160953521728516 C100.22924041748047,230.68260192871094 184,372 291,372 C355,372 395.6745910644531,321 384.1253967285156,248 C377.6238098144531,205 370.0873107910156,161 361.3063049316406,110 C351.0714111328125,46 380.3254089355469,-4 468.96173095703125,-4 C598.2246704101562,-4 739.2435302734375,67.83381652832031 811.4124145507812,179.0941619873047 C836,217 846,251 847,284 C848,344 814,389 754,389 C678,389 620,303 620,193 C620,75 684,-8 819.9180908203125,-8 C1004.7244873046875,-8 1209.4246826171875,213.84754943847656 1303.4808349609375,461.42327880859375 C1330.037353515625,531.3258056640625 1340,596.2349243164062 1340,641.593994140625 C1340,695.3764038085938 1323,736.673583984375 1275,736.673583984375 C1228,736.673583984375 1197,700.1784057617188 1169,642.5543823242188 C1136.1939697265625,575.7216186523438 1111.927734375,479.32598876953125 1102,370.3599853515625 C1077,96.94000244140625 1133,-4 1266.152099609375,-4 C1427.6083984375,-4 1607.1151123046875,220.92921447753906 1698.771728515625,462.18878173828125 C1725.037353515625,531.3258056640625 1735,596.2349243164062 1735,641.593994140625 C1735,695.3764038085938 1718,736.673583984375 1670,736.673583984375 C1623,736.673583984375 1592,700.1784057617188 1564,642.5543823242188 C1531.1939697265625,575.7216186523438 1506.927734375,479.32598876953125 1497,370.3599853515625 C1472,96.94000244140625 1528,-4 1646.906005859375,-4 C1765.623779296875,-4 1830.114990234375,99.48485565185547 1868.77880859375,209.3712158203125 C1907,318 1954,385 2052,385 C2133,385 2197,325 2197,212 C2197,87 2115.90087890625,-7 2013.41845703125,-8 C1923.234130859375,-9 1864,64 1870,174 C1877,296 1951,385 2048,385 C2104,385 2151.03564453125,360.1071472167969 2188,333 C2288.21435546875,259.8928527832031 2365.4287109375,305.0714416503906 2395,377.3571472167969"
            fill="none"
            stroke="url(#appleHelloGradient)"
            strokeWidth="70"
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
  const manager = useMentorThreads(storageKey);
  const { chat, storageError } = manager;
  const { messages } = chat;
  const [page, setPage] = useState("Chat");
  const [round, setRound] = useState(null);
  const reportCache = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(null);
  const [partial, setPartial] = useState("");
  const [failure, setFailure] = useState(null);
  const [credits, setCredits] = useState({});
  const [following, setFollowing] = useState(true);
  const active = useRef(null);
  const creditRequest = useRef(null);
  const scroller = useRef(null);
  const input = useRef(null);
  const dialog = useRef(null);
  const follow = useRef(true);
  const busy = Boolean(pending);
  const hasMessages = messages.length > 0 || busy;
  const modal = compact || expanded;
  const close = () => setIsOpen(false);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!compact || !isOpen || !viewport) return;
    const resize = () => {
      dialog.current?.style.setProperty("--mb-height", viewport.height + "px");
      dialog.current?.style.setProperty("--mb-top", viewport.offsetTop + "px");
      if (follow.current) bottom();
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [compact, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const previous = document.activeElement;
    const keydown = e => {
      if (e.key === "Escape") setIsOpen(false);
      if (!modal || e.key !== "Tab" || !dialog.current) return;
      const controls = Array.from(dialog.current.querySelectorAll("a[href],button:not(:disabled),textarea,select,summary,input,[tabindex='0']"))
        .filter(el => el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    const overflow = document.body.style.overflow;
    if (modal) document.body.style.overflow = "hidden";
    dialog.current?.focus({ preventScroll: true });
    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", keydown);
      if (modal) document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [isOpen, modal, setIsOpen]);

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

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  function track(value) {
    follow.current = value;
    setFollowing(value);
  }

  function bottom() {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }

  useLayoutEffect(() => {
    if (historyOpen || !isOpen || page !== "Chat") return;
    track(true);
    bottom();
    const observer = new ResizeObserver(() => { if (follow.current) bottom(); });
    if (scroller.current) observer.observe(scroller.current);
    if (scroller.current?.firstElementChild) observer.observe(scroller.current.firstElementChild);
    return () => observer.disconnect();
  }, [isOpen, chat.id, historyOpen, page]);

  useLayoutEffect(() => {
    const el = input.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(132, el.scrollHeight) + "px";
    }
  }, [draft, isOpen, historyOpen, page]);

  function openChat(id) {
    if (busy) return;
    if (id) manager.select(id);
    else if (manager.full) { setHistoryOpen(true); return; }
    else manager.create();
    setFailure(null);
    if (id !== chat.id) setDraft("");
    setHistoryOpen(false);
  }

  async function send(prompt = draft, regenerate = false) {
    const query = prompt.trim();
    if (!isAuthenticated || !query || active.current) return;
    if (!regenerate && query.length < 100) {
      const destination = /\b(daily challenge|personal goals?|set (a |my )?goal|weekly report|sync health)\b/i.test(query) ? "Coach"
        : /\b(mock interview|start (a )?quiz|quiz me|practice quiz)\b/i.test(query) ? "Practice" : null;
      if (destination) {
        setPage(destination);
        setDraft("");
        setFailure(null);
        return;
      }
    }
    const controller = new AbortController();
    creditRequest.current?.abort();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);
    const base = regenerate ? messages.slice(0, -2) : messages;
    const question = regenerate ? messages.at(-2) : { role: "user", text: query, time: Date.now() };
    setFailure(null);
    if (!regenerate && prompt === draft) setDraft("");
    setPending({ question, regenerate });
    setPartial("");
    track(true);
    try {
      const history = base.slice(-8).map(({ role, text, target, local }) => ({
        role, target, local, text: text.slice(0, role === "model" ? 2400 : 1500)
      }));
      const res = await aiApi.chat({
        message: query, history, regenerate, signal: controller.signal,
        onDelta: value => { if (active.current === controller) setPartial(value); }
      });
      if (active.current !== controller) return;
      if (!res?.reply) throw new Error("No reply received. Please try again.");
      const { reply, local, cached, target, actions } = res;
      manager.save([...base, question, { role: "model", text: reply, local, cached, target, actions, time: Date.now() }]);
      if (typeof res.remainingCredits === "number") {
        const { dailyLimit, remainingCredits, isAdmin, resetsAt } = res;
        setCredits({ dailyLimit, remainingCredits, isAdmin, resetsAt });
      }
      setNow(Date.now());
    } catch (err) {
      if (active.current !== controller) return;
      if (!regenerate) setDraft(value => value || query);
      if (err.data?.code === "DAILY_LIMIT") setCredits(err.data);
      else setFailure({ query, regenerate, message: controller.signal.aborted ? "The request timed out." : err.message });
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setPending(null);
        setPartial("");
      }
    }
  }

  function stop() {
    active.current?.abort();
    active.current = null;
    if (!pending.regenerate) setDraft(value => value || pending.question.text);
    setPending(null);
    setPartial("");
  }

  function rate(index, vote) {
    const updated = messages.map((m, i) => i === index ? { ...m, vote: m.vote === vote ? null : vote } : m);
    manager.edit(chat.id, { messages: updated });
  }

  const displayed = pending ? (pending.regenerate ? messages.slice(0, -1) : [...messages, pending.question]) : messages;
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
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.pause();
      else video.play().catch(() => {});
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", updateVideo);
    document.addEventListener("visibilitychange", updateVideo);
    updateVideo();
    return () => {
      motion.removeEventListener("change", updateVideo);
      document.removeEventListener("visibilitychange", updateVideo);
    };
  }, [isOpen, isAuthOrOnboarding, compact]);

  if (isAuthOrOnboarding) {
    return null;
  }

  return (
    <>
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

      {isOpen && <>
        {modal && <div className="mb-backdrop" onClick={close} />}
        <section ref={dialog} role="dialog" tabIndex={-1} aria-modal={modal} aria-label="Campus Bot"
          className={"mb-panel" + (expanded ? " mb-expanded" : "")}>
          <div className="mb-header">
            <div className="mb-avatar"><Robot size={22} weight="duotone" /></div>
            <div className="mb-heading"><strong>Campus Bot</strong>
              {isAuthenticated ? <Credits credits={credits} now={now} /> : <small>Code mentor</small>}
            </div>
            {isAuthenticated && page === "Chat" && <>
              <Tool label="New chat" onClick={() => openChat()} disabled={busy}><Plus /></Tool>
              <Tool label="Chat history" aria-pressed={historyOpen} disabled={busy}
                onClick={() => setHistoryOpen(v => !v)}><ChatsCircle /></Tool>
            </>}
            {!compact && <Tool label={expanded ? "Collapse" : "Expand"} onClick={() => setExpanded(v => !v)}>
              {expanded ? <ArrowsInSimple /> : <ArrowsOutSimple />}
            </Tool>}
            <Tool label="Close" onClick={close}><X /></Tool>
          </div>
          {isAuthenticated && <nav className="mb-pages" aria-label="Campus Bot sections">
            {["Chat", "Coach", "Practice"].map(name =>
              <button type="button" key={name} aria-pressed={page === name}
                onClick={() => { setHistoryOpen(false); setPage(name); }}>{name}</button>)}
          </nav>}
          {page !== "Chat" && isAuthenticated ?
            <Suspense fallback={<p className="mb-note" role="status">Opening {page}…</p>}>
              <MentorStudio page={page} account={storageKey} now={now} cache={reportCache} round={round} setRound={setRound} />
            </Suspense> : historyOpen ? <>
            {manager.full && <p className="mb-note">Delete a conversation to start another.</p>}
            <History manager={manager} openChat={openChat} now={now} />
            <button className="mb-back" onClick={() => setHistoryOpen(false)}>Back to chat</button>
          </> : <>
            <div className="mb-scroll" ref={scroller} onScroll={e => {
              const el = e.currentTarget;
              track(el.scrollHeight - el.scrollTop - el.clientHeight < 36);
            }}>
              <div className="mb-content">
                {!hasMessages && <div className="mb-start">
                  <AppleHello />
                  <h3>{isAuthenticated ? "What are you working on?" : "Meet your coding mentor"}</h3>
                  <p>{isAuthenticated ? "Check your progress for free, or use an AI credit for coding help." :
                    "Sign in for coding hints, personal rankings and practice plans."}</p>
                  {!isAuthenticated && <NavLink to="/auth" className="mb-login" onClick={close}>Student login</NavLink>}
                </div>}
                {displayed.map((m, i) => {
                  const mine = m.role === "user";
                  const last = i === messages.length - 1;
                  return <article key={i} className={mine ? "mb-mine" : "mb-reply"}>
                    {!mine && <div className="mb-source">
                      <Robot size={16} weight="fill" /> {m.local ? "Campus · Free" : m.cached ? "AI · Cached · Free" : "AI mentor"}
                    </div>}
                    {mine ? <div className="mb-bubble">{m.text}</div> :
                      <Suspense fallback={<div className="mb-plain">{m.text}</div>}>
                        <MentorMarkdown text={m.text} />
                      </Suspense>}
                    {!mine && <CampusActions message={m} viewer={user?.sicId} ask={send} loading={busy} onClose={close} />}
                    <div className="mb-tools">
                      <time title={m.time ? new Date(m.time).toLocaleString() : ""}>{relative(m.time, now)}</time>
                      <CopyMessage text={m.text} />
                      {!mine && <>
                        <Tool label="Helpful" aria-pressed={m.vote === 1} onClick={() => rate(i, 1)}><ThumbsUp /></Tool>
                        <Tool label="Not helpful" aria-pressed={m.vote === -1} onClick={() => rate(i, -1)}><ThumbsDown /></Tool>
                        {last && !busy && !m.local && <button type="button" className="mb-regen"
                          disabled={credits.remainingCredits === 0} onClick={() => send(messages[i - 1].text, true)}>
                          <ArrowClockwise /> Regenerate{!credits.isAdmin && " · 1 credit"}
                        </button>}
                      </>}
                    </div>
                    {!!m.vote && <small>Feedback saved in this tab</small>}
                  </article>;
                })}
                {busy && (partial ? <div className="mb-plain mb-stream" aria-label="Generating reply">{partial}</div> :
                  <div className="mb-thinking" role="status">Thinking<i /><i /><i /></div>)}
                {failure && <div className="mb-error" role="alert">
                  <span>{failure.message}</span>
                  <button onClick={() => send(failure.query, failure.regenerate)}>Retry</button>
                </div>}
                {isAuthenticated && !busy && !failure && <div className="mentor-shortcuts">
                  {suggestions(messages, location).map(q =>
                    <button type="button" key={q} onClick={() => send(q)}>{q}</button>)}
                </div>}
              </div>
            </div>
            {isAuthenticated && <div className="mb-footer">
              {!following && <Tool label="Jump to latest" onClick={() => { track(true); bottom(); }}><ArrowDown /></Tool>}
              {storageError && <small>Storage unavailable. Chats will be lost on refresh.</small>}
              {credits.remainingCredits === 0 && <small>AI credits reset at midnight IST. Campus stats are still free.</small>}
              <div className="mb-input">
                <textarea ref={input} rows={1} aria-label="Message Campus Bot" value={draft} maxLength={1500}
                  placeholder={credits.remainingCredits === 0 ? "Ask about ranks or progress..." : "Ask a question..."}
                  onChange={e => { setDraft(e.target.value); setFailure(null); }}
                  onKeyDown={e => {
                    if (!compact && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }} />
                {busy ? <Tool label="Stop" onClick={stop}><Stop weight="fill" /></Tool> :
                  <Tool label="Send" disabled={!draft.trim()} onClick={() => send()}><ArrowUp weight="bold" /></Tool>}
              </div>
              <div className="mb-hint"><span>{compact ? "Enter for a new line" : "Shift + Enter for a new line"}</span>
                <span>{draft.length}/1500</span></div>
            </div>}
          </>}
        </section>
      </>}
    </>
  );
}
