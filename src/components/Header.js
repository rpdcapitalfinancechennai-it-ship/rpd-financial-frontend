import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import useAuthToken from "../hooks/useAuthToken";

const PUBLIC_LINKS = [
  { path: "/", label: "Home" },
  { path: "/business-loans", label: "Loans" },
  { path: "/insurance-plan", label: "Insurance" },
  { path: "/travel-zone", label: "Travel" },
  { path: "/enterprises", label: "Enterprises" },
];

const STAFF_LINKS = [
  { path: "/fixed-deposit", label: "Fixed Deposit" },
  { path: "/loan", label: "Loan" },
  { path: "/chit", label: "Chit" },
  { path: "/report", label: "Report" },
];

export default function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const token = useAuthToken();
  const [navOpen, setNavOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event("auth-changed"));
    navigate("/login");
    setNavOpen(false);
  };

  const closeNav = () => setNavOpen(false);

  return (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <img
          src={logo}
          alt="RPD Logo"
          style={{
            width: 80,
            height: "auto",
            objectFit: "contain",
          }}
        />
      </div>

      <button
        className="nav-toggle"
        onClick={() => setNavOpen(!navOpen)}
        aria-label={navOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={navOpen}
      >
        {navOpen ? "✕" : "☰"}
      </button>

      <nav className={navOpen ? "nav-open" : "nav-closed"}>
        {!token && (
          <>
            {PUBLIC_LINKS.map(({ path, label }) => (
              <Link key={path} to={path} className={pathname === path ? "active" : ""} onClick={closeNav}>
                {label}
              </Link>
            ))}
            <a href="/#contact" onClick={closeNav}>Contact</a>
            <Link to="/login" className="nav-staff-link" onClick={closeNav}>Staff sign-in</Link>
          </>
        )}

        {token && (
          <>
            {STAFF_LINKS.map(({ path, label }) => (
              <Link key={path} to={path} className={pathname === path ? "active" : ""} onClick={closeNav}>
                {label}
              </Link>
            ))}
            <button onClick={handleLogout} className="nav-staff-link" style={{ cursor: "pointer", marginTop: 0 }}>
              Logout
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
