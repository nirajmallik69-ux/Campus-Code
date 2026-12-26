import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowsLeftRight, LinkSimple, X } from "@phosphor-icons/react";
import { leaderboardApi, studentApi } from "../lib/api";
import { formatNumber } from "../lib/utils";
import { PlatformIcon } from "../components/PlatformIcons";
import Avatar from "../components/Avatar";
import "./Compare.css";

const platforms = ["LeetCode", "Codeforces", "HackerRank", "CodeChef", "GeeksforGeeks"];
const normalize = id => id?.trim().toUpperCase();
const yearLabel = year => Number(year) === 5 ? "IMCA Final" : "Year " + year;

function useProfile(id) {
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!id) return;
    let active = true;
    studentApi.comparisonProfile(id).then(data => {
      if (active) setResult(data?.sicId ? { id, data } : { id, error: "Profile not found" });
    }).catch(err => {
      if (active) setResult({ id, error: err.status === 404 ? "Profile not found" : "Profile unavailable" });
    });
    return () => { active = false; };
  }, [id, attempt]);
  return {
    ...(id && result.id === id ? result : {}),
    retry: () => { setResult({}); setAttempt(n => n + 1); }
  };
}

function Picker({ exclude, select }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState(null);
  const [retry, setRetry] = useState(0);
  const term = query.trim();
  useEffect(() => {
    let active = true;
    setMatches(null);
    const timer = setTimeout(() => {
      leaderboardApi.campus({ search: term, limit: 8 }).then(response => {
        if (active) setMatches(response.leaderboard.filter(row => normalize(row.sicId) !== normalize(exclude)));
      }).catch(() => { if (active) setMatches(false); });
    }, term ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [term, exclude, retry]);

  return (
    <section className="card duel-picker">
      <label htmlFor="find-student">{exclude ? "Choose another student" : "Choose your first student"}</label>
      <input id="find-student" type="search" className="input" autoComplete="off"
        placeholder="Search by name, SIC ID or username" value={query}
        onChange={e => setQuery(e.target.value)} />
      <p role="status">{matches === null ? "Loading students…" : matches === false ?
        <button className="btn btn-secondary btn-sm" onClick={() => setRetry(n => n + 1)}>Retry search</button> :
        !matches.length ? "No other students found. Try a different name or SIC ID." :
        term ? "Matching students" : "Campus leaders"}</p>
      {matches && matches.map(row => (
        <button key={row.sicId} className="duel-result" onClick={() => select(row.sicId)}>
          <Avatar name={row.name} src={row.profilePicture} size={36} />
          <span><strong>{row.name}</strong><small>{row.sicId} · {yearLabel(row.year)}</small></span>
          <b>{formatNumber(row.totalPoints)} pts</b>
        </button>
      ))}
    </section>
  );
}

function Player({ id, profile, remove, side }) {
  const { data, error, retry } = profile;
  if (!id) return <div className="duel-empty">Choose a student below</div>;
  return (
    <div className={'duel-player ' + side}>
      <button className="duel-remove" aria-label={'Remove ' + (data?.name || id)} onClick={remove}><X size={16} /></button>
      {data ? <>
        <Avatar name={data.name} src={data.profilePicture} size={52} />
        <Link to={'/student/' + encodeURIComponent(data.sicId)}>{data.name}</Link>
        <small>{data.sicId} · {yearLabel(data.year)}</small>
        <b>{formatNumber(data.totalPoints)} <small>pts</small></b>
      </> : error ? <><strong>{error}</strong><button className="btn btn-secondary btn-sm" onClick={retry}>Retry</button></> : "Loading…"}
    </div>
  );
}

function Metric({ label, a, b, rank = false, icon }) {
  const comparable = Number.isFinite(a) && Number.isFinite(b);
  const max = Math.max(a || 0, b || 0, 1);
  const cell = (value, other, side) => {
    const better = comparable && (rank ? value < other : value > other);
    return (
      <div className={'duel-value ' + side}>
        <strong className={better ? "duel-better" : ""}>{value == null ? "—" : (rank ? "#" : "") + formatNumber(value)}</strong>
        {!rank && <div className="duel-track"><i style={{ width: ((value || 0) / max * 100) + "%" }} /></div>}
      </div>
    );
  };
  return (
    <div className="duel-row">
      {cell(a, b, "left")}
      <span>{icon && <PlatformIcon platform={label} />}{label}</span>
      {cell(b, a, "right")}
    </div>
  );
}

function Results({ left, right, metric, setMetric }) {
  const gap = left.totalPoints - right.totalPoints;
  const sameYear = left.year === right.year;
  const value = (profile, key) => profile[key + "Username"] ? profile[key]?.[metric] : null;
  return (
    <>
      <p className="duel-lead">{gap === 0 ? "Tied on campus points" :
        (gap > 0 ? left.name : right.name) + " leads by " + formatNumber(Math.abs(gap)) + (Math.abs(gap) === 1 ? " point" : " points")}</p>
      <section className="card duel-stats">
        <Metric label="Campus rank" rank a={left.ranking?.campusRank} b={right.ranking?.campusRank} />
        {sameYear && <Metric label="Year rank" rank a={left.ranking?.yearRank} b={right.ranking?.yearRank} />}
        <Metric label="Total solved" a={left.totalSolved} b={right.totalSolved} />
      </section>
      <div className="duel-heading">
        <h2>By platform</h2>
        <div className="duel-tabs" role="group" aria-label="Platform metric">
          {["points", "totalSolved"].map(key => (
            <button key={key} aria-pressed={key === metric} onClick={() => setMetric(key)}>
              {key === "points" ? "Points" : "Solved"}
            </button>
          ))}
        </div>
      </div>
      <section className="card duel-stats">
        {platforms.map(label => {
          const key = label.toLowerCase();
          return <Metric key={key} label={label} icon a={value(left, key)} b={value(right, key)} />;
        })}
      </section>
      <p className="duel-note">Each bar compares the two students on that row. A dash means no linked profile or available data.
        {!sameYear && " Year ranks are only compared within the same year."}</p>
    </>
  );
}

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState("");
  const a = params.get("left")?.trim();
  const b = params.get("right")?.trim();
  const duplicate = a && normalize(a) === normalize(b);
  // Keep each request attached to the same student when the two sides swap.
  const reversed = a && b && !duplicate && a > b;
  const first = useProfile(reversed ? b : a);
  const second = useProfile(duplicate ? null : reversed ? a : b);
  const [left, right] = reversed ? [second, first] : [first, second];
  const complete = left.data && right.data;
  function update(values) {
    setNotice("");
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice("Link copied");
    } catch {
      setNotice("Copy the URL from your address bar to share this comparison.");
    }
  }
  return (
    <div className="container page duel">
      <div className="duel-actions">
        <Link to="/#leaderboard"><ArrowLeft size={16} /> Leaderboard</Link>
        {complete && <button className="btn btn-secondary btn-sm" onClick={copy}><LinkSimple size={16} /> Copy link</button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      <h1>Head-to-head</h1>
      <div className="duel-pair">
        <Player id={a} profile={left} side="left" remove={() => update({ left: null })} />
        {complete ? <button title="Swap students" aria-label="Swap students" className="duel-vs" onClick={() => update({ left: b, right: a })}><ArrowsLeftRight size={19} /></button> : <span className="duel-vs">VS</span>}
        <Player id={duplicate ? null : b} profile={right} side="right" remove={() => update({ right: null })} />
      </div>
      {duplicate && <p role="alert">Choose two different students.</p>}
      {complete ? <Results left={left.data} right={right.data}
        metric={params.get("metric") === "solved" ? "totalSolved" : "points"}
        setMetric={key => update({ metric: key === "totalSolved" ? "solved" : null })} /> :
        (!a || !b || duplicate) && <Picker key={a || b || "first"} exclude={a || b}
          select={id => update(!a ? { left: id } : { right: id })} />}
    </div>
  );
}
