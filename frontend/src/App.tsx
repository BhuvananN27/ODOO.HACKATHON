import { useEffect, useState } from 'react';
import { api, clearSession, getSavedUser, getToken } from './api';
import type { MetaData, User } from './types';
import { Layout, type NavPage } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { LoginPage } from './pages/LoginPage';
import { ShowcasePage } from './pages/ShowcasePage';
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
import { FarmerConfirmPage } from './pages/FarmerConfirmPage';

export function App() {
  const path = window.location.pathname;
  if (path.startsWith('/f/bill/')) {
    const billId = path.replace('/f/bill/', '').split('/')[0];
    const token = new URLSearchParams(window.location.search).get('token') || '';
    return <FarmerLinkPage billId={billId} token={token} />;
  }
  if (path.startsWith('/f/confirm/')) {
    const jobId = path.replace('/f/confirm/', '').split('/')[0];
    const token = new URLSearchParams(window.location.search).get('token') || '';
    return <FarmerConfirmPage jobId={jobId} token={token} />;
  }
  return (
    <ToastProvider>
      <AuthenticatedApp />
    </ToastProvider>
  );
}

function AuthenticatedApp() {
  const [user, setUser] = useState<User | null>(() => (getToken() ? getSavedUser() : null));
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [page, setPage] = useState<NavPage>('showcase');
  const [mobileFrame, setMobileFrame] = useState(false);
  const [preselectedReq, setPreselectedReq] = useState<string | undefined>();

  useEffect(() => {
    if (!user) return;
    if (user.role === 'OPERATOR') {
      setPage('operator');
      setMobileFrame(true);
    } else if (user.role === 'MECHANIC') {
      setPage('fleet');
      setMobileFrame(false);
    } else {
      setPage('showcase');
      setMobileFrame(false);
    }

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
    return <div className="min-h-screen flex items-center justify-center blueprint-grid text-sm font-bold text-[#141619]">Loading DHARTI Agri Rentals...</div>;
  }

  return (
    <Layout
      user={user}
      page={page}
      mobileFrame={mobileFrame}
      onToggleMobileFrame={() => setMobileFrame((v) => !v)}
      onNavigate={(p) => setPage(p)}
      onLogout={() => {
        clearSession();
        setUser(null);
        setMeta(null);
      }}
    >
      {page === 'showcase' && <ShowcasePage meta={meta} onNavigate={setPage} />}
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
