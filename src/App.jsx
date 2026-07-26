import { useEffect, useState } from 'react';

import AdminPage from './AdminPage';
import DashboardPage from './DashboardPage';
import HomePage from './HomePage';
import LoginPage from './LoginPage';


export default function App() {
  const [user, setUser] = useState(undefined);
  const path = location.pathname;

  useEffect(() => {
    fetch('/api/auth/session').then((response) => response.ok ? response.json() : { user: null }).then(({ user: sessionUser }) => setUser(sessionUser)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <main className='grid min-h-screen place-items-center bg-[#f7f5ef] font-serif text-2xl text-[#153c35]'>KLINI.CC</main>;
  if (user?.role === 'admin') return <AdminPage user={user} />;
  if (path === '/login') return user ? <DashboardPage user={user} /> : <LoginPage onLogin={setUser} />;
  if (path === '/dashboard') return user ? <DashboardPage user={user} /> : <LoginPage onLogin={setUser} />;
  return <HomePage user={user} />;
}
