import { useEffect, useState } from "react";
import { GithubLogo } from "@phosphor-icons/react";
import { adminApi } from "../lib/api";
import Avatar from "./Avatar";
import Button from "./Button";
import Modal from "./Modal";

function ContributorList({ close }) {
  const [users, setUsers] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    adminApi.contributors().then(setUsers).catch(err => setError(err.message));
  }, []);

  async function toggle(user) {
    setBusy(user.id);
    setMessage("");
    setError("");
    try {
      const { id, hidden } = await adminApi.setContributorHidden(user.id, !user.hidden);
      setUsers(list => list.map(item => item.id === id ? { ...item, hidden } : item));
      setMessage(`@${user.login} is now ${hidden ? "hidden from" : "visible on"} the About page.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <h3>Manage contributors</h3>
      <p className="text-secondary" style={{ margin: "8px 0 16px", fontSize: 14 }}>
        Choose who appears on the About page. Hiding a profile leaves GitHub credit unchanged.
      </p>
      {error && <p role="alert">{error}</p>}
      <p role="status" style={{ fontSize: 14 }}>
        {message || (!users && !error ? "Loading contributors…" : "")}
      </p>
      {users?.length === 0 && <p>No contributors yet.</p>}
      <ul style={{ listStyle: "none", maxHeight: "45vh", overflowY: "auto", padding: 0 }}>
        {users?.map(user => (
          <li key={user.id} style={{
            display: "flex", alignItems: "center", gap: 12, padding: "14px 0",
            flexWrap: "wrap", borderBottom: "1px solid var(--border)"
          }}>
            <Avatar src={user.avatar_url} name={user.login} size={38} />
            <div style={{ flex: 1, minWidth: 90, overflowWrap: "anywhere" }}>
              <strong>@{user.login}</strong>
              <div className="text-secondary" style={{ fontSize: 13 }}>
                {user.isAuthor && "DEV/AUTHOR · "}{user.hidden ? "Hidden" : "Visible"}
              </div>
            </div>
            <Button variant="secondary" size="sm" disabled={busy !== null}
              loading={busy === user.id} onClick={() => toggle(user)}
              aria-label={`${user.hidden ? "Restore" : "Hide"} @${user.login}`}>
              {user.hidden ? "Restore" : "Hide"}
            </Button>
          </li>
        ))}
      </ul>
      <div className="modal-actions">
        <Button onClick={close} disabled={busy !== null}>Done</Button>
      </div>
    </>
  );
}

export default function ContributorManager() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <GithubLogo size={16} /> Contributors
      </Button>
      <Modal open={open} onClose={close}>
        <ContributorList close={close} />
      </Modal>
    </>
  );
}
