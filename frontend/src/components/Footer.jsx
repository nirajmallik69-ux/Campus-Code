import { Link, useLocation, useNavigate } from "react-router-dom";
import { useNavigationSplash } from "../context/NavigationSplashContext";

const FOOTER_COLUMNS = [
  {
    heading: "Campus Code",
    links: [
      { to: "/#leaderboard", label: "Leaderboard" },
      { to: "/about", label: "About" },
      { to: "/terms", label: "Terms & Conditions" }
    ]
  },
  {
    heading: "Account",
    links: [
      { to: "/dashboard", label: "Dashboard" },
      { to: "/profile", label: "My Profile" }
    ]
  }
];

export default function Footer() {
  const location = useLocation();
  const navigate = useNavigate();
  const { triggerSplash } = useNavigationSplash() || {};

  const handleLinkClick = (e, link) => {
    e.preventDefault();
    const { to, label } = link;

    if (to === "/#leaderboard") {
      if (location.pathname === "/") {
        document.getElementById("leaderboard")?.scrollIntoView({ block: "start" });
      } else {
        navigate(to);
      }
      return;
    }

    const isReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    // Trigger splash screen with typewriter animation for the link's title
    if (triggerSplash && !isReducedMotion) {
      triggerSplash(label, 2000);
    }

    if (location.pathname === to) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: isReducedMotion ? "auto" : "smooth"
      });
    } else {
      navigate(to);
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "instant"
      });
    }
  };

  return (
    <footer className="footer">
      <div className="container footer-grid">
        {FOOTER_COLUMNS.map((col) => (
          <div key={col.heading} className="footer-col">
            <h4>{col.heading}</h4>
            {col.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={(e) => handleLinkClick(e, link)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        ))}
        <div className="footer-col">
          <h4>About</h4>
          <p className="footer-note">Silicon University's competitive coding leaderboard.</p>
          <p className="footer-note footer-powered">
            <a
              href="https://switchclub.netlify.app"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "inherit",
                textDecoration: "none"
              }}
            >
              Powered by <span style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>SWITCH</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
