import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Ensures the browser scrolls to the top of the page on route changes.
 * React Router does not automatically reset scroll position upon navigation.
 */
export default function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant"
    });
  }, [pathname, search]);

  return null;
}
