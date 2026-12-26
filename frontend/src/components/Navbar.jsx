import { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { List as Menu, X, SignOut as LogOut } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import ThemeToggle from "./ThemeToggle";

const publicLinks = [
  { to: "/", label: "Home", end: true },
  { to: "/about", label: "About" }
];

export default function Navbar({ onOpenMentor }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, isAdmin, isProfileComplete, user, logout, isCheckingSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === "/auth";

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/");
  };

  const closeMenu = () => setOpen(false);

  return (
    <header className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
      <div className="navbar-inner">
        <NavLink to="/" className="brand" onClick={closeMenu} aria-label="Campus Code Home">
          <img
            src="/campus-code-logo.png"
            alt="Campus Code"
            className="brand-logo-img"
          />
        </NavLink>

        <nav className="nav-links">
          {publicLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={(e) => {
                closeMenu();
                if (link.to === "/" && window.location.pathname === "/") {
                  const el = document.getElementById("leaderboard");
                  if (el) {
                    e.preventDefault();
                    el.scrollIntoView({ behavior: "smooth" });
                  }
                }
              }}
            >
              {link.label}
            </NavLink>
          ))}
          {isAuthenticated && (
            <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              Dashboard
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <NavLink to="/profile" className="nav-link" title="My profile" style={{ display: "flex" }}>
                <Avatar src={user?.profilePicture} name={user?.name} size={32} />
              </NavLink>
              <button className="btn btn-ghost btn-sm nav-logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : !isAuthPage && !isCheckingSession ? (
            <NavLink to="/auth" className="btn btn-primary btn-sm nav-login-btn">
              Student Login
            </NavLink>
          ) : null}

          <button
            className="nav-toggle"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="mobile-menu" style={{ maxHeight: "calc(100dvh - var(--nav-height))", overflowY: "auto" }}>
          {publicLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className="nav-link"
              onClick={(e) => {
                closeMenu();
                if (link.to === "/" && window.location.pathname === "/") {
                  const el = document.getElementById("leaderboard");
                  if (el) {
                    e.preventDefault();
                    el.scrollIntoView({ behavior: "smooth" });
                  }
                }
              }}
            >
              {link.label}
            </NavLink>
          ))}
          {!isAuthPage && location.pathname !== "/onboarding" && (!isAuthenticated || isProfileComplete) && (
            <button type="button" className="nav-link" style={{ textAlign: "left", background: "none", border: 0 }}
              onClick={() => { closeMenu(); onOpenMentor(); }}>
              Campus Bot
            </button>
          )}
          {isAuthenticated && (
            <NavLink to="/dashboard" className="nav-link" onClick={closeMenu}>
              Dashboard
            </NavLink>
          )}
          {isAuthenticated && (
            <NavLink to="/profile" className="nav-link" onClick={closeMenu}>
              My Profile
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className="nav-link" onClick={closeMenu}>
              Admin
            </NavLink>
          )}
          {isAuthenticated && (
            <button
              type="button"
              className="mobile-logout-btn"
              onClick={() => {
                closeMenu();
                handleLogout();
              }}
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          )}
          {!isAuthenticated && !isAuthPage && !isCheckingSession && (
            <NavLink to="/auth" className="nav-link" onClick={closeMenu}>
              Student Login
            </NavLink>
          )}
        </div>
      )}
      </header>
  );
}
