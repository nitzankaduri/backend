import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setUnauthorizedHandler } from './api/client';
import { logout, setAuthSuccess } from './store/authSlice';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';

export default function App() {
  const dispatch = useDispatch();
  const authenticated = useSelector((s) => s.auth.authenticated);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      dispatch(logout());
    });
  }, [dispatch]);

  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={(user) => dispatch(setAuthSuccess({ user }))}
      />
    );
  }

  return <DashboardPage onLogout={() => dispatch(logout())} />;
}
