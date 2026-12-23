import { useEffect, useState } from 'react';
import { getToken, setToken, setUnauthorizedHandler } from './api/client';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';

export default function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(getToken()));

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthenticated(false);
    });
  }, []);

  function handleLogout() {
    setToken(null);
    setAuthenticated(false);
  }

  if (!authenticated) {
    return <AuthPage onAuthenticated={() => setAuthenticated(true)} />;
  }

  return <DashboardPage onLogout={handleLogout} />;
}
