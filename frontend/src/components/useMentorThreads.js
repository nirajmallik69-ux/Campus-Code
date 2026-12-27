import { useEffect, useState } from "react";

const MAX_THREADS = 12;
const MAX_MESSAGES = 40;
const blank = () => ({ id: crypto.randomUUID?.() ?? String(Date.now()), title: "", messages: [] });

function validThread(t) {
  return typeof t?.id === "string" && typeof t.title === "string" && Array.isArray(t.messages)
    && t.messages.length % 2 === 0 && t.messages.every((m, i) =>
      m?.role === (i % 2 ? "model" : "user") && typeof m.text === "string");
}

function restore(key) {
  const empty = blank();
  try {
    sessionStorage.removeItem("campuscode_ai_messages");
    const data = key && JSON.parse(sessionStorage.getItem(key));
    // Keep conversations created by the previous single-chat version.
    const saved = Array.isArray(data)
      ? [{ ...empty, title: String(data[0]?.text || "").slice(0, 44), messages: data }]
      : data?.threads;
    const threads = Array.isArray(saved) ? saved.filter(validThread).slice(0, MAX_THREADS) : [];
    if (threads.length) return { threads, id: threads.find(t => t.id === data.id)?.id || threads[0].id };
  } catch {}
  return { threads: [empty], id: empty.id };
}

export function useMentorThreads(key) {
  const [state, set] = useState(() => restore(key));
  const [storageError, setStorageError] = useState(false);
  const { threads, id } = state;
  const chat = threads.find(t => t.id === id);
  useEffect(() => {
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(state));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [key, state]);

  function create() {
    const empty = threads.find(t => !t.messages.length);
    if (empty) return select(empty.id);
    if (threads.length >= MAX_THREADS) return;
    const next = blank();
    set({ id: next.id, threads: [next, ...threads] });
  }
  function select(id) {
    set(prev => ({ ...prev, id }));
  }
  function remove(id) {
    const rest = threads.filter(t => t.id !== id);
    if (!rest.length) rest.push(blank());
    set({ threads: rest, id: id === chat.id ? rest[0].id : chat.id });
  }
  function edit(id, changes) {
    set(prev => ({ ...prev, threads: prev.threads.map(t => t.id === id ? { ...t, ...changes } : t) }));
  }
  function save(messages) {
    const next = {
      ...chat, messages: messages.slice(-MAX_MESSAGES), updated: Date.now(),
      title: chat.title || messages[0].text.replace(/\s+/g, " ").slice(0, 44)
    };
    set(prev => ({ ...prev, threads: [next, ...prev.threads.filter(t => t.id !== next.id)] }));
  }
  return { threads, chat, create, select, remove, edit, save, storageError,
    full: threads.length >= MAX_THREADS && threads.every(t => t.messages.length) };
}
