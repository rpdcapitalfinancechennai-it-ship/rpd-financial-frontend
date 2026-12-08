import { Navigate } from "react-router-dom";
import useAuthToken from "../hooks/useAuthToken";

export default function ProtectedRoute({ children }) {
  const token = useAuthToken();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}
