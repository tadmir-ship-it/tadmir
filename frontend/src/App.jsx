import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { homePath, useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import t from './i18n/en.js';
import ClaimDetail from './pages/ClaimDetail.jsx';
import ClaimForm from './pages/ClaimForm.jsx';
import ClaimList from './pages/ClaimList.jsx';
import ClaimSubmitted from './pages/ClaimSubmitted.jsx';
import Login from './pages/Login.jsx';
import MyClaims from './pages/MyClaims.jsx';

// Placeholder for screens built in later phases (Phases 2–5).
function ComingSoon({ title }) {
  return (
    <section>
      <h1 className="text-[22px] font-bold">{title}</h1>
      <p className="mt-1 text-sm text-gray-600">{t.comingSoon}</p>
    </section>
  );
}

function RequireUser({ role }) {
  const { user, checking } = useAuth();
  if (checking) return <p className="p-6 text-sm text-gray-600">{t.loading}</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homePath(user)} replace />;
  return <Outlet />;
}

function Home() {
  const { user } = useAuth();
  return <Navigate to={homePath(user)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/claim" element={<ClaimForm />} />
      <Route path="/claim/submitted" element={<ClaimSubmitted />} />
      <Route element={<RequireUser />}>
        <Route path="/" element={<Home />} />
        {/* Both roles: staff get 404 from the API for claims not assigned to them. */}
        <Route element={<Layout crumb={t.menu.claims} />}><Route path="/claims/:id" element={<ClaimDetail />} /></Route>
        <Route element={<RequireUser role="manager" />}>
          <Route element={<Layout crumb={t.menu.dashboard} />}><Route path="/dashboard" element={<ComingSoon title={t.menu.dashboard} />} /></Route>
          <Route element={<Layout crumb={t.menu.claims} />}><Route path="/claims" element={<ClaimList />} /></Route>
          <Route element={<Layout crumb={t.menu.settings} />}><Route path="/settings" element={<ComingSoon title={t.menu.settings} />} /></Route>
          <Route element={<Layout crumb={t.menu.modifiedLog} />}><Route path="/modified-log" element={<ComingSoon title={t.menu.modifiedLog} />} /></Route>
        </Route>
        <Route element={<RequireUser role="staff" />}>
          <Route element={<Layout crumb={t.menu.myClaims} />}><Route path="/my-claims" element={<MyClaims />} /></Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
