import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Preferences {
  autoRefresh: boolean;
  intervalMs: number;
  reducedMotion: boolean;
  compact: boolean;
}

const defaults: Preferences = {
  autoRefresh: true,
  intervalMs: 15000,
  reducedMotion: false,
  compact: false,
};

const STORAGE_KEY = 'immich-dashboard.preferences';

function read(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<Preferences>;
    return {
      autoRefresh: typeof stored.autoRefresh === 'boolean' ? stored.autoRefresh : defaults.autoRefresh,
      intervalMs: [10000, 15000, 30000, 60000].includes(stored.intervalMs || 0)
        ? (stored.intervalMs as number)
        : defaults.intervalMs,
      reducedMotion: stored.reducedMotion === true,
      compact: stored.compact === true,
    };
  } catch {
    return defaults;
  }
}

interface PreferencesContextValue {
  preferences: Preferences;
  update: (patch: Partial<Preferences>) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(read);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    const root = document.documentElement;
    root.classList.toggle('reduced-motion', preferences.reducedMotion);
    root.classList.toggle('compact', preferences.compact);
  }, [preferences]);

  const value = useMemo(
    () => ({ preferences, update: (patch: Partial<Preferences>) => setPreferences((prev) => ({ ...prev, ...patch })) }),
    [preferences],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside PreferencesProvider');
  return value;
}
