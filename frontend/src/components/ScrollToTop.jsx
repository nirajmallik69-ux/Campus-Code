import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Ensures the browser scrolls to the top of the page on route changes.
 * React Router does not automatically reset scroll position upon navigation.
 */
export default function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    // If returning to the home page with active leaderboard query params (e.g. Back from a student profile),
    // scroll straight to the leaderboard section instead of jumping to the top of the hero.
    if (pathname === "/" && search) {
      const params = new URLSearchParams(search);
      if (params.has("page") || params.has("year") || params.has("platform") || params.has("branch") || params.has("q")) {
        const el = document.getElementById("leaderboard");
        if (el) {
          el.scrollIntoView({ behavior: "instant", block: "start" });
          return;
        }
      }
    }

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant"
    });
  }, [pathname]);

  return null;
}
