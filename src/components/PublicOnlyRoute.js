import { Navigate } from "react-router-dom";
import useAuthToken from "../hooks/useAuthToken";

// Inverse of ProtectedRoute: signed-in staff are redirected to the
// workspace instead of seeing the public marketing pages.
export default function PublicOnlyRoute({ children }) {
  const token = useAuthToken();
  if (token) return <Navigate to="/report" replace />;
  return children;
}
