import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import './App.css';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import PublicOnlyRoute from './components/PublicOnlyRoute';
import Home from './pages/Home';
import FixedDeposit from './pages/FixedDeposit';
import Loan from './pages/Loan';
import Chit from './pages/Chit';
import Report from './pages/Report';
import Register from './pages/Register';
import Login from './pages/Login';
import LoansBusiness from './pages/LoansBusiness';
import Enterprises from './pages/Enterprises';
import TravelZone from './pages/TravelZone';
import Insurance from './pages/Insurance';
import ScrollToTop from "./components/ScrollToTop";

// Pages that use full-width layout (no app-page wrapper)
const FULL_WIDTH_PATHS = ["/", "/business-loans", "/enterprises", "/travel-zone", "/insurance-plan"];

function AppLayout() {
  const location = useLocation();
  const isFullWidth = FULL_WIDTH_PATHS.includes(location.pathname);

  const allRoutes = (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/fixed-deposit" element={<ProtectedRoute><FixedDeposit /></ProtectedRoute>} />
      <Route path="/loan" element={<ProtectedRoute><Loan /></ProtectedRoute>} />
      <Route path="/chit" element={<ProtectedRoute><Chit /></ProtectedRoute>} />
      <Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
      <Route path="/business-loans" element={<PublicOnlyRoute><LoansBusiness /></PublicOnlyRoute>} />
      <Route path="/enterprises" element={<PublicOnlyRoute><Enterprises /></PublicOnlyRoute>} />
      <Route path="/travel-zone" element={<PublicOnlyRoute><TravelZone /></PublicOnlyRoute>} />
      <Route path="/insurance-plan" element={<PublicOnlyRoute><Insurance /></PublicOnlyRoute>} />
    </Routes>
  );

  return (
    <>
      <Header />
      {isFullWidth ? (
        allRoutes
      ) : (
        <div className="app-page">
          {allRoutes}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppLayout />
    </BrowserRouter>
  );
}