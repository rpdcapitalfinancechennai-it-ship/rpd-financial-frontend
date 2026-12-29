import { useState, useEffect } from "react";

// Reads the JWT payload's exp claim without verifying the signature.
// This is only a UI convenience so the header/guards don't treat an
// expired-but-still-stored token as "signed in" — it is NOT a security
// check. The server verifies a token's signature and expiry itself, and it
// requires sign-in to issue, edit or delete a No Due Certificate (viewing and
// downloading one stay open). The other financial API routes (/api/loan,
// /api/fd, /api/chit, /api/report) have no auth middleware, so this hook has
// no bearing on whether those endpoints are protected.
function decodeExpMs(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

// The one place that decides whether the stored token still counts. Route guards and API calls both use it.
export function getValidToken() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  // Fail closed: an unreadable token and one with no expiry claim are
  // both treated as signed-out, not passed through as valid.
  const expMs = decodeExpMs(token);
  if (expMs === null || Date.now() >= expMs) {
    localStorage.removeItem("token");
    return null;
  }
  return token;
}

// Ends the session: forgets the token and tells every listener below (the route guards and the header), which then
// send the user to the sign-in page. Logout uses it, and so does a certificate call that the server answers with 401.
export function endSession() {
  localStorage.removeItem("token");
  window.dispatchEvent(new Event("auth-changed"));
}

export default function useAuthToken() {
  const [token, setToken] = useState(getValidToken());

  // Cross-tab (storage) and same-tab (auth-changed) login/logout events.
  useEffect(() => {
    const sync = () => setToken(getValidToken());
    window.addEventListener("storage", sync);
    window.addEventListener("auth-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("auth-changed", sync);
    };
  }, []);

  // A tab left open through its token's own expiry needs its own timer —
  // nothing else re-checks until some other event happens to fire.
  // Reschedules whenever the token itself changes (login/logout/expiry).
  useEffect(() => {
    if (!token) return;
    const expMs = decodeExpMs(token);
    if (expMs === null) return;

    const delay = expMs - Date.now();
    if (delay <= 0) {
      setToken(getValidToken());
      return;
    }
    const timer = setTimeout(() => setToken(getValidToken()), delay);
    return () => clearTimeout(timer);
  }, [token]);

  return token;
}
