import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { api } from './api';
import { DashboardProvider } from './context/DashboardContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { ToastProvider } from './components/Toast';
import { Login } from './pages/Login';
import { AppShell } from './components/AppShell';

type AuthState = 'checking' | 'in' | 'out';

function BootScreen() {
  return (
    <div className="boot-screen">
      <div className="boot-screen__spinner" />
      <span>Loading Immich-Dashboard…</span>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState<AuthState>('checking');

  useEffect(() => {
    let active = true;
    api
      .session()
      .then((session) => active && setAuth(session.authenticated ? 'in' : 'out'))
      .catch(() => active && setAuth('out'));
    return () => {
      active = false;
    };
  }, []);

  const onUnauthorized = useCallback(() => setAuth('out'), []);

  if (auth === 'checking') return <BootScreen />;

  if (auth === 'out') {
    return (
      <PreferencesProvider>
        <Login onSuccess={() => setAuth('in')} />
      </PreferencesProvider>
    );
  }

  return (
    <PreferencesProvider>
      <ToastProvider>
        <DashboardProvider onUnauthorized={onUnauthorized}>
          <BrowserRouter basename="/dashboard">
            <AppShell />
          </BrowserRouter>
        </DashboardProvider>
      </ToastProvider>
    </PreferencesProvider>
  );
}
