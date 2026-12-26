import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Ensures the browser scrolls to the top of the page on route changes.
// React Router does not automatically reset scroll position upon navigation.
export default function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  const previous = useRef(null);

  useEffect(() => {
    const changedPage = previous.current !== pathname;
    previous.current = pathname;
    const anchor = hash === "#leaderboard";
    // Applying filters must not pull the user away from the table.
    if (!changedPage && !anchor) return;
    if (pathname === "/") {
      const params = new URLSearchParams(search);
      const filtered = ["page", "year", "platform", "branch", "q"].some(key => params.has(key));
      const board = document.getElementById("leaderboard");
      if (board && (anchor || filtered)) {
        board.scrollIntoView({ behavior: "instant", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash, search]);

  return null;
}
