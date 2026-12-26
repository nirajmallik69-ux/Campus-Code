import { useEffect, useRef, useState } from "react";
import { BASE_URL } from "./api";

export default function useLeaderboardUpdates(revision) {
  const [refresh, setRefresh] = useState(0);
  const latest = useRef(revision);
  const ready = revision != null;

  useEffect(() => {
    latest.current = revision;
  }, [revision]);

  useEffect(() => {
    if (!ready) return;
    let stream;
    let fallback;
    const reload = () => setRefresh(value => value + 1);
    const disconnect = () => {
      stream?.close();
      clearTimeout(fallback);
    };
    const armFallback = () => {
      // A proxy may buffer or drop the stream without firing an error.
      clearTimeout(fallback);
      fallback = setTimeout(() => {
        reload();
        connect();
      }, 90000);
    };
    const connect = () => {
      disconnect();
      if (document.hidden) return;
      armFallback();
      if (!window.EventSource) return;
      stream = new EventSource(BASE_URL + "/leaderboard/events");
      stream.onmessage = event => {
        armFallback();
        const version = Number(event.data);
        if (Number.isFinite(version) && version !== latest.current) {
          latest.current = version;
          reload();
        }
      };
    };
    connect();
    document.addEventListener("visibilitychange", connect);
    window.addEventListener("online", connect);
    return () => {
      disconnect();
      document.removeEventListener("visibilitychange", connect);
      window.removeEventListener("online", connect);
    };
  }, [ready]);

  return refresh;
}
