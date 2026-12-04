import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";

export default function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const token = localStorage.getItem("token"); //check if user is logged in
  const [navOpen, setNavOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login"); //redirect to login after logout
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
        {[
          { path: "/", label: "Home" },
          { path: "/fixed-deposit", label: "Fixed Deposit" },
          { path: "/loan", label: "Loan" },
          { path: "/chit", label: "Chit" },
          { path: "/report", label: "Report" },
        ].map(({ path, label }) => (
          <Link key={path} to={path} className={pathname === path ? "active" : ""} onClick={closeNav}>
            {label}
          </Link>
        ))}
          {!token && (
          <>
            <Link to="/register" className={pathname === "/register" ? "active" : ""} onClick={closeNav}>Register</Link>
            <Link to="/login" className={pathname === "/login" ? "active" : ""} onClick={closeNav}>Login</Link>
          </>
        )}
        {token && (
          <button onClick={handleLogout} style={{ cursor: "pointer", marginTop : 0 }}>Logout</button>
        )}
      </nav>
    </header>
  );
}
