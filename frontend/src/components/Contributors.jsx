import { useEffect, useRef, useState } from "react";
import { GithubLogo, ArrowUpRight } from "@phosphor-icons/react";
import Avatar from "./Avatar";
import "./Contributors.css";

const owner = "nirajmallik69-ux";
const repo = owner + "/Campus-Code";
const github = "https://github.com/" + repo;
const refreshMs = 30 * 60 * 1000;
let cached;
let pending;

async function getJSON(path) {
  const response = await fetch("https://api.github.com" + path, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("GitHub unavailable");
  return response.status === 204 ? [] : response.json();
}

async function loadContributors() {
  const users = new Map();
  for (let page = 1; ; page++) {
    const rows = await getJSON(`/repos/${repo}/contributors?per_page=100&page=${page}`);
    for (const user of rows) {
      if (user.type === "User" && user.login.toLowerCase() !== owner) {
        users.set(user.id, user);
      }
    }
    if (rows.length < 100) break;
  }
  return [...users.values()];
}

function getContributors() {
  if (cached && Date.now() < cached.expires) return Promise.resolve(cached.users);
  pending ??= loadContributors()
    .then(users => {
      cached = { users, expires: Date.now() + refreshMs };
      return users;
    })
    .finally(() => { pending = null; });
  return pending;
}

function Contributor({ user }) {
  const card = useRef(null);
  const [name, setName] = useState("");
  const [failed, setFailed] = useState(false);

  // The contributors endpoint only returns handles. Look up names as cards enter view.
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      getJSON("/users/" + encodeURIComponent(user.login))
        .then(profile => setName(profile.name?.trim() || ""))
        .catch(() => {});
    });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [user.login]);

  return (
    <li>
      <a ref={card} className="card contributor-card" href={user.html_url} target="_blank" rel="noreferrer">
        {failed ? <Avatar name={name || user.login} size={48} /> : (
          <img className="avatar" src={user.avatar_url} width="48" height="48" loading="lazy"
            alt="" onError={() => setFailed(true)} />
        )}
        <span>
          <strong>{name || "@" + user.login}</strong>
          <small><GithubLogo size={15} /> {name ? "@" + user.login : "GitHub profile"}</small>
        </span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
    </li>
  );
}

export default function Contributors() {
  const [users, setUsers] = useState(cached?.users);
  useEffect(() => {
    let active = true;
    function refresh() {
      getContributors()
        .then(list => { if (active) setUsers(list); })
        .catch(() => { if (active) setUsers(cached?.users ?? null); });
    }
    refresh();
    const timer = setInterval(refresh, refreshMs);
    return () => { active = false; clearInterval(timer); };
  }, []);

  return (
    <section aria-labelledby="contributors-title">
      <h2 id="contributors-title" className="section-title">Meet our cool contributors</h2>
      <p className="section-subtitle">
        Thanks to everyone who helps build Campus Code.{" "}
        <a href={github + "/blob/main/.github/CONTRIBUTING.md"} target="_blank" rel="noreferrer">Join them on GitHub</a>
      </p>
      {users?.length ? (
        <ul className="contributor-strip" aria-label="GitHub contributors">
          {users.map(user => <Contributor key={user.id} user={user} />)}
        </ul>
      ) : (
        <p role="status" className="text-secondary">
          {users === undefined ? "Loading contributors…" : users === null ? (
            <a href={github + "/graphs/contributors"} target="_blank" rel="noreferrer">View contributors on GitHub ↗</a>
          ) : "Be the first to contribute."}
        </p>
      )}
    </section>
  );
}
