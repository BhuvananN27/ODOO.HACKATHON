import { useEffect, useState } from 'react';
import { api, clearSession, getSavedUser, getToken } from './api';
import type { MetaData, User } from './types';
import { Layout, type NavPage } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { IntakePage } from './pages/IntakePage';
import { QueuePage } from './pages/QueuePage';
import { SchedulePage } from './pages/SchedulePage';
import { FarmersPage } from './pages/FarmersPage';
import { BillingPage } from './pages/BillingPage';
import { FleetPage } from './pages/FleetPage';
import { ToolsPage } from './pages/ToolsPage';
import { OperatorPage } from './pages/OperatorPage';
import { AdminPage } from './pages/AdminPage';
import { FarmerLinkPage } from './pages/FarmerLinkPage';

export function App() {
  const path = window.location.pathname;
  if (path.startsWith('/f/bill/')) {
    const billId = path.replace('/f/bill/', '').split('/')[0];
    const token = new URLSearchParams(window.location.search).get('token') || '';
    return <FarmerLinkPage billId={billId} token={token} />;
  }
  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const [user, setUser] = useState<User | null>(() => (getToken() ? getSavedUser() : null));
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [page, setPage] = useState<NavPage>('dashboard');
  const [preselectedReq, setPreselectedReq] = useState<string | undefined>();

  useEffect(() => {
    if (!user) return;
    if (user.role === 'OPERATOR') setPage('operator');
    else if (user.role === 'MECHANIC') setPage('fleet');
    else setPage('dashboard');

    api<MetaData>('/api/meta')
      .then(setMeta)
      .catch(() => {
        clearSession();
        setUser(null);
      });
  }, [user?.id]);

  if (!user) {
    return <LoginPage onLogin={(u) => setUser(u)} />;
  }
  if (!meta) {
    return <div className="min-h-screen flex items-center justify-center bg-[#faf8f4] text-sm text-stone-600">Loading Dharti Agri Rentals...</div>;
  }

  return (
    <Layout
      user={user}
      page={page}
      onNavigate={(p) => setPage(p)}
      onLogout={() => {
        clearSession();
        setUser(null);
        setMeta(null);
      }}
    >
      {page === 'dashboard' && <DashboardPage />}
      {page === 'inbox' && <IntakePage meta={meta} />}
      {page === 'queue' && (
        <QueuePage
          onGoSchedule={(reqId) => {
            setPreselectedReq(reqId);
            setPage('schedule');
          }}
        />
      )}
      {page === 'schedule' && <SchedulePage meta={meta} preselectedRequestId={preselectedReq} />}
      {page === 'farmers' && <FarmersPage meta={meta} />}
      {page === 'billing' && <BillingPage />}
      {page === 'fleet' && <FleetPage />}
      {page === 'tools' && <ToolsPage />}
      {page === 'operator' && <OperatorPage />}
      {page === 'admin' && <AdminPage />}
    </Layout>
  );
}

export default App;
