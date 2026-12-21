import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError } from '../api';
import type { Snapshot } from '../types';
import { usePreferences } from './PreferencesContext';

export interface History {
  cpu: number[];
  memory: number[];
  rx: number[];
  tx: number[];
}

interface DashboardContextValue {
  snapshot: Snapshot | null;
  history: History;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  lastUpdated: number | null;
  refresh: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);
const MAX_POINTS = 48;

export function DashboardProvider({
  children,
  onUnauthorized,
}: {
  children: ReactNode;
  onUnauthorized: () => void;
}) {
  const { preferences } = usePreferences();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [history, setHistory] = useState<History>({ cpu: [], memory: [], rx: [], tx: [] });
  const lastStamp = useRef<string | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await api.snapshot();
      if (!mounted.current) return;
      setSnapshot(data);
      setError(null);
      setLastUpdated(Date.now());
      if (data.timestamp !== lastStamp.current) {
        lastStamp.current = data.timestamp;
        setHistory((prev) => ({
          cpu: [...prev.cpu, data.cpu.usage].slice(-MAX_POINTS),
          memory: [...prev.memory, data.memory.percent].slice(-MAX_POINTS),
          rx: [...prev.rx, data.network.rxRate].slice(-MAX_POINTS),
          tx: [...prev.tx, data.network.txRate].slice(-MAX_POINTS),
        }));
      }
    } catch (caught) {
      if (!mounted.current) return;
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }
      setError(caught instanceof Error ? caught.message : 'Unable to load server statistics');
    } finally {
      if (mounted.current) {
        setRefreshing(false);
        setLoading(false);
      }
    }
  }, [onUnauthorized]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  useEffect(() => {
    if (!preferences.autoRefresh) return;
    const timer = window.setInterval(() => void refresh(), preferences.intervalMs);
    return () => window.clearInterval(timer);
  }, [preferences.autoRefresh, preferences.intervalMs, refresh]);

  const value = useMemo(
    () => ({ snapshot, history, loading, refreshing, error, lastUpdated, refresh }),
    [snapshot, history, loading, refreshing, error, lastUpdated, refresh],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error('useDashboard must be used inside DashboardProvider');
  return value;
}
