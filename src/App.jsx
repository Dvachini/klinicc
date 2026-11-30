import { useEffect, useState } from 'react';

import AdminPage from './AdminPage';
import ClinicPage from './ClinicPage';
import DashboardPage from './DashboardPage';
import EmrPage from './EmrPage';
import HomePage from './HomePage';
import LoginPage from './LoginPage';
import ModulesPage from './ModulesPage';
import OpsPage from './OpsPage';
import { appHost } from './domain';


export default function App() {
  const [user, setUser] = useState(undefined);
  const path = location.pathname;

  useEffect(() => {
    fetch('/api/auth/session').then((response) => response.ok ? response.json() : { user: null }).then(({ user: sessionUser }) => setUser(sessionUser)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <main className='grid min-h-screen place-items-center bg-[#f7f5ef] font-serif text-2xl text-[#153c35]'>KLINI.CC</main>;
  if (!appHost) return <HomePage />;
  if (user?.role === 'admin') return <AdminPage user={user} />;
  if (path === '/login') return user ? <ModulesPage user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard') return user ? <ModulesPage user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard/website') return user ? <DashboardPage user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard/locum') return user ? <ClinicPage module='locum' user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard/appointment') return user ? <ClinicPage module='appointment' user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard/emr') return user ? <EmrPage user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard/ops') return user ? <OpsPage user={user} /> : <LoginPage onLogin={setUser} />;
  return <HomePage user={user} />;
}
