import { useEffect, useRef, useState } from "react";
import { GithubLogo, ArrowUpRight } from "@phosphor-icons/react";
import Avatar from "./Avatar";
import "./Contributors.css";

import { request } from "../lib/api";

const github = "https://github.com/nirajmallik69-ux/Campus-Code";

async function getJSON(path) {
  const response = await fetch("https://api.github.com" + path, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("GitHub unavailable");
  return response.status === 204 ? [] : response.json();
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
          {user.isAuthor && <span className="contributor-author">DEV/AUTHOR</span>}
          <strong>{name || "@" + user.login}</strong>
          <small><GithubLogo size={15} /> {name ? "@" + user.login : "GitHub profile"}</small>
        </span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
    </li>
  );
}

export default function Contributors() {
  const [users, setUsers] = useState();
  useEffect(() => {
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const list = await request("/contributors", { auth: false });
        if (active) setUsers(list);
      } catch {
        if (active) setUsers(null);
      } finally {
        loading = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (users?.length === 0) return null;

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
          {users === undefined ? "Loading contributors…" : (
            <a href={github + "/graphs/contributors"} target="_blank" rel="noreferrer">View contributors on GitHub ↗</a>
          )}
        </p>
      )}
    </section>
  );
}
