import { Link, useLocation } from "react-router-dom";

const FOOTER_COLUMNS = [
  {
    heading: "Campus Code",
    links: [
      { to: "/", label: "Leaderboard" },
      { to: "/about", label: "About" },
      { to: "/terms", label: "Terms & Conditions" },
      { to: "/spotlight", label: "Spotlight Cards" }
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

  const handleLinkClick = (to) => {
    const isReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    if (location.pathname === to) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: isReducedMotion ? "auto" : "smooth"
      });
    } else {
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
                onClick={() => handleLinkClick(link.to)}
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
