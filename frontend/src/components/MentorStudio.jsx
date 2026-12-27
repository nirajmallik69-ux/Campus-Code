import { useEffect, useRef, useState } from "react";
import { ArrowSquareOut, CheckCircle, ArrowClockwise, Target, Lightning } from "@phosphor-icons/react";
import { aiApi } from "../lib/api";
import { dailyChallenge, goalProgress, levels, questions, topics, pool, practiceKey, progress, recordAnswer } from "./mentorPractice";
import "./MentorStudio.css";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit"
});
const time = date => dateFormat.format(new Date(date)) + " IST";
const dayInIndia = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
const goalKinds = { points: "Total points", rank: "Campus top N", monthly: "Points gained this month" };

function Goal({ report, account }) {
  const key = "campuscode_goal:" + account;
  const [goal, setGoal] = useState(() => {
    try {
      const g = JSON.parse(localStorage.getItem(key));
      if (g && Object.hasOwn(goalKinds, g.kind) && Number.isInteger(g.target) && Number.isFinite(g.base)) return g;
    } catch {}
    return null;
  });
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState(goal?.kind || "points");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const progress = goal && goalProgress(goal, report);

  function persist(next) {
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      setError("");
    } catch {
      setError("Browser storage is unavailable. Changes only apply while Coach is open.");
    }
    setGoal(next);
    setEditing(false);
  }
  function save(e) {
    e.preventDefault();
    const base = kind === "rank" ? report.campusRank : kind === "monthly" ? report.monthlyStart ?? report.points : report.points;
    const target = Number(value);
    if (kind === "rank" && !base) return setError("Wait for your first campus rank.");
    if (kind === "rank" && target >= base) return setError("Choose a rank above your current position.");
    if (kind === "points" && target <= base) return setError("Choose a target above your current score.");
    persist({ kind, base, target, month: report.day.slice(0, 7),
      since: kind === "monthly" && report.monthlyStart != null ? report.day.slice(0, 8) + "01" : report.day });
  }
  return <section className="ms-card">
    <div className="ms-line"><h3><Target /> Personal goal</h3>
      {!editing && <button onClick={() => { setValue(goal?.target || ""); setEditing(true); setError(""); }}>
        {goal ? "Edit goal" : "Set goal"}</button>}</div>
    {editing ? <form onSubmit={save}>
      <label>Goal type<select value={kind} onChange={e => { setKind(e.target.value); setValue(""); setError(""); }}>
        {Object.entries(goalKinds).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <label>{kind === "rank" ? "Target campus rank" : "Target points"}
        <input required type="number" min="1" max="9999999" step="1" value={value} onChange={e => setValue(e.target.value)} />
      </label>
      <div className="ms-line">
        <button className="ms-primary" type="submit">Save goal</button>
        <button type="button" onClick={() => { setEditing(false); setError(""); }}>Cancel</button>
        {goal && <button type="button" onClick={() => persist(null)}>Remove goal</button>}
      </div>
    </form> : goal ? <>
      <p>{goalKinds[goal.kind]} · <b>{goal.target}</b> · From {goal.since}</p>
      {progress ? <>
        <progress aria-label="Goal progress" max="100" value={progress.percent} />
        <p>{progress.remaining ? progress.remaining + (goal.kind === "rank" ? " places to climb" : " points remaining") : "Goal reached!"}</p>
      </> : <p>{goal.kind === "monthly" ? "Month finished. Set a new goal." : "Rank pending."}</p>}
    </> : <p>Track a points target or a campus rank on this device.</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

function Challenge({ report }) {
  const [choice, setChoice] = useState("");
  const level = choice || report.difficulty;
  const challenge = dailyChallenge(report.day, level);
  return <section className="ms-card ms-feature">
    <div className="ms-line"><h3><Lightning weight="fill" /> Daily challenge</h3>
      <select aria-label="Challenge difficulty" value={level} onChange={e => setChoice(e.target.value)}>
        {levels.map(l => <option key={l}>{l}</option>)}
      </select></div>
    <h2>{challenge.name}</h2>
    <p>{report.difficulty} recommended from your synced solve count. Changes daily at midnight IST.</p>
    <a className="ms-primary" href={challenge.url} target="_blank" rel="noopener noreferrer">Solve on LeetCode <ArrowSquareOut /></a>
    <div key={challenge.name}>
      <details><summary>Hint</summary><p>{challenge.hint}</p></details>
      {challenge.solution ? <details><summary>Solution outline</summary><p>{challenge.solution}</p></details> :
        <a href={challenge.url + "solutions/"} target="_blank" rel="noopener noreferrer">Explore solutions on LeetCode <ArrowSquareOut /></a>}
    </div>
  </section>;
}

function Report({ report }) {
  const { week, points, campusRank, yearRank, stats } = report;
  const delta = n => n == null ? "No baseline" : (n > 0 ? "+" : "") + n;
  const synced = stats.filter(s => s.updated && s.status !== "failed" && Number.isFinite(s.points)).sort((a, b) => a.points - b.points);
  const focus = synced[0];
  return <>
    <section className="ms-card">
      <h3>Weekly report</h3>
      <p>Since the first snapshot on {report.start} IST</p>
      <div className="ms-grid">
        {[["Points", points, week.gain], ["Campus", campusRank && "#" + campusRank, week.campus], ["Year", yearRank && "#" + yearRank, week.year]].map(([label, current, change]) =>
          <div key={label}><small>{label}</small><strong>{current ?? "—"}</strong>
            <small className={change > 0 ? "ms-up" : ""}>{delta(change)}</small></div>)}
      </div>
      <p>{week.active == null ? "Daily gains need eight consecutive snapshots." : "Points increased on " + week.active + " of 7 days."}</p>
      <p><b>Next week</b> · Aim for {week.target} more points.
        {focus && " Try " + (focus.solved < 40 ? "an easy array exercise" : "a two-pointer problem") + " on " + focus.name + "."}</p>
    </section>
    <section className="ms-card">
      <h3>Sync health</h3>
      <p>Next scheduled run · {time(report.nextSync)}</p>
      {!stats.length && <p>Link a coding profile to start tracking solves.</p>}
      {stats.map(row => <div className="ms-status" key={row.name}>
        <div className="ms-line"><b>{row.name}</b><span>{row.status || "Pending"}</span></div>
        <small>{row.updated ? "Last success · " + time(row.updated) : "No successful sync yet"}</small>
        {row.advice && <p>{row.advice}</p>}
      </div>)}
      <details><summary>Why are my points unchanged?</summary>
        <p>Check that the solve was accepted on the linked profile. CodeChef counts complete groups at lower ratings. GeeksforGeeks School and Basic solves earn no points. Allow the next two-hour sync to finish.</p>
      </details>
    </section>
  </>;
}

function Coach({ account, now, cache }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [revision, reload] = useState(0);
  const [loading, setLoading] = useState(true);
  const day = dayInIndia.format(now);
  useEffect(() => {
    if (!revision && cache.current?.report.day === day && Date.now() < cache.current.until) {
      setReport(cache.current.report);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let mounted = true;
    setLoading(true);
    setError("");
    aiApi.coach(controller.signal).then(data => {
      if (!data?.week || !Array.isArray(data.stats)) throw new Error();
      if (mounted) {
        cache.current = { report: data, until: Math.min(Date.now() + 120000, Date.parse(data.nextSync)) };
        setReport(data);
      }
    }).catch(() => {
      if (mounted) setError("Could not load your latest stats. Please retry.");
    }).finally(() => {
      clearTimeout(timer);
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; clearTimeout(timer); controller.abort(); };
  }, [day, revision, cache]);

  // Refresh once after the scheduled run if the report stays open.
  useEffect(() => {
    if (!report) return;
    const delay = Date.parse(report.nextSync) + 60000 - Date.now();
    if (!Number.isFinite(delay) || delay <= 0) return;
    const id = setTimeout(() => reload(n => n + 1), delay);
    return () => clearTimeout(id);
  }, [report]);
  return <>
    <div className="ms-line"><small>Free · Two-hour sync</small>
      <button disabled={loading} onClick={() => reload(n => n + 1)}><ArrowClockwise /> Refresh report</button></div>
    {loading && <p role="status">Loading your report…</p>}
    {error && <p role="alert">{error}</p>}
    {report && <>
      <Challenge report={report} />
      <Goal report={report} account={account} />
      <Report report={report} />
    </>}
  </>;
}

function Practice({ account, round, setRound }) {
  const [topic, setTopic] = useState(round?.topic || topics[0]);
  const [level, setLevel] = useState(round?.level || levels[0]);
  const [mode, setMode] = useState(round?.mode || "Quiz");
  const key = practiceKey(account, topic, level, mode);
  const title = useRef(null);
  const step = round?.results.length;
  const current = round?.items[step];
  const interview = round?.mode === "Mock interview";
  const update = changes => setRound(prev => ({ ...prev, ...changes }));
  useEffect(() => {
    if (round) title.current?.focus({ preventScroll: true });
    title.current?.closest(".mentor-studio")?.scrollTo(0, 0);
  }, [step, round?.checked, round?.answered]);

  function start() {
    setRound({ topic, level, mode, items: questions(topic, level, mode, progress(key)), results: [], draft: "", answered: false, checked: "" });
  }
  function answer(option) {
    recordAnswer(key, current, option);
    update({ checked: option });
  }

  if (!round) {
    const history = progress(key);
    const counts = topics.map(t => progress(practiceKey(account, t, level, mode)).missed.length);
    const focus = topics[counts.indexOf(Math.max(...counts))];
    return <section className="ms-card">
      <small>3 questions · No AI credits</small>
      <h2>Practice a skill</h2>
      <div className="ms-line">{["Quiz", "Mock interview"].map(m =>
        <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div>
      <p>{mode === "Quiz" ? "Choose an answer and get an explanation after each question." :
        "Explain your reasoning first, then answer a knowledge check. Only the choices are scored. Your notes stay in memory for self-review."}</p>
      <label>Subject<select value={topic} onChange={e => setTopic(e.target.value)}>
        {topics.map(t => <option key={t}>{t}</option>)}
      </select></label>
      <label>Difficulty<select value={level} onChange={e => setLevel(e.target.value)}>
        {levels.map(l => <option key={l}>{l}</option>)}
      </select></label>
      <p>{history.seen.length} of {pool(topic, level, mode).length} attempted on this device · {history.missed.length} to review</p>
      {Math.max(...counts) > 0 && <p>Suggested revision · {focus}. Missed questions return in later rounds.</p>}
      <button className="ms-primary" onClick={start}>Start {mode.toLowerCase()}</button>
    </section>;
  }

  const score = round.results.filter((r, i) => r.choice === round.items[i].correct).length;
  if (!current) return <section className="ms-card">
    <small>{round.topic} · {round.level} · {round.mode}</small>
    <h2 tabIndex={-1} ref={title}>Score · {score} / {round.items.length}</h2>
    <p>{score === round.items.length ? "All checks passed. Try another subject or difficulty." : "Review the missed concepts before your next round."}</p>
    {interview && <p>Compare your original explanations with the reference answers. Your score covers the knowledge checks only.</p>}
    {round.results.map((result, i) => {
      const item = round.items[i];
      return <details key={item.prompt}>
        <summary>{result.choice === item.correct ? "Correct" : "Review"} · {item.prompt.split("\n\n")[0]}</summary>
        {item.prompt.includes("\n\n") && <pre>{item.prompt.split("\n\n")[1]}</pre>}
        {interview && <p>Your explanation · {result.draft}</p>}
        <p>You chose {result.choice}. <b>Answer · {item.correct}</b></p>
        <p>{item.explanation}</p>
      </details>;
    })}
    <button className="ms-primary" onClick={() => setRound(null)}>New round</button>
  </section>;

  const advance = () => update({
    results: [...round.results, { choice: round.checked, draft: round.draft }],
    draft: "", answered: false, checked: ""
  });
  return <section className="ms-card">
    <div className="ms-line"><small>{round.topic} · {round.level}</small>
      <button onClick={() => update({ quitting: true })}>End round</button></div>
    {round.quitting && <div className="ms-line">
      <p>Discard this round?</p>
      <button onClick={() => setRound(null)}>Discard</button>
      <button onClick={() => update({ quitting: false })}>Keep going</button>
    </div>}
    <progress aria-label="Question progress" max={round.items.length} value={step + 1} />
    <small>{round.mode} · Question {step + 1} of {round.items.length}{current.review && " · Review"}</small>
    <h2 ref={title} tabIndex={-1}>{current.prompt.split("\n\n")[0]}</h2>
    {current.prompt.includes("\n\n") && <pre>{current.prompt.split("\n\n")[1]}</pre>}
    {interview && !round.answered ? <>
      <label>Explain your reasoning and give an example.
        <textarea rows={5} maxLength={1500} value={round.draft} onChange={e => update({ draft: e.target.value })} />
      </label>
      <button className="ms-primary" disabled={!round.draft.trim()} onClick={() => update({ answered: true })}>Continue to knowledge check</button>
    </> : <>
      {interview && <p>Your explanation · {round.draft}</p>}
      {!round.checked ? current.options.map(option =>
        <button className="ms-option" key={option} onClick={() => answer(option)}>{option}</button>) :
        <div role="status">
          <h3>{round.checked === current.correct ? <><CheckCircle /> Correct</> : "Review this answer"}</h3>
          <p>Your choice · {round.checked}</p>
          <b>Answer · {current.correct}</b><p>{current.explanation}</p>
          <button className="ms-primary" onClick={advance}>{step + 1 === round.items.length ? "View summary" : "Next question"}</button>
        </div>}
    </>}
  </section>;
}

export default function MentorStudio({ page, account, now, cache, round, setRound }) {
  return <div className="mentor-studio" key={page} role="region" aria-label={page} tabIndex={0}>
    <div className="ms-wrap">
      {page === "Coach" ? <Coach account={account} now={now} cache={cache} /> : <Practice account={account} round={round} setRound={setRound} />}
    </div>
  </div>;
}
