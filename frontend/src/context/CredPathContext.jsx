import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { credpathApi } from '../api/credpathApi';

const CredPathContext = createContext(null);

export function CredPathProvider({ children }) {
  const [health, setHealth] = useState({ status: 'checking', message: '' });
  const [dashboard, setDashboard] = useState(null);
  const [meta, setMeta] = useState({
    is_demo: false,
    disclaimer:
      'Self-reported educational analysis only. CredPath does not access live CIBIL or credit bureau data and does not promise specific score increases.',
  });
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [hasProfile, setHasProfile] = useState(false);
  const [demoExited, setDemoExited] = useState(false);

  const showToast = useCallback((message, tone = 'good') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await credpathApi.health();
      setHealth({
        status: res?.data?.status === 'ok' ? 'ok' : 'error',
        database: res?.data?.database || 'unknown',
        version: res?.data?.version || '',
      });
      return true;
    } catch (err) {
      setHealth({ status: 'offline', message: err.message });
      return false;
    }
  }, []);

  const refreshDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await credpathApi.getDashboard();
      setDashboard(res.data);
      if (res.meta) setMeta(res.meta);
      setHasProfile(true);
      setHealth((prev) => (prev.status === 'offline' ? { status: 'ok', database: 'connected' } : prev));
      return res.data;
    } catch (err) {
      if (err.status === 404 && err.code === 'PROFILE_NOT_FOUND') {
        setDashboard(null);
        setHasProfile(false);
        setError(null);
        setHealth((prev) => (prev.status === 'offline' ? { status: 'ok', database: 'connected' } : prev));
        return null;
      }
      if (err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT') {
        setHealth({ status: 'offline', message: err.message });
      }
      setError(err.message);
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await checkHealth();
      await refreshDashboard();
    })();
  }, [checkHealth, refreshDashboard]);

  const loadDemo = useCallback(
    async (persona = 'aarav') => {
      setMutating(true);
      setError(null);
      try {
        const res = await credpathApi.loadDemoProfile(persona);
        if (res.meta) setMeta(res.meta);
        setDemoExited(false);
        await refreshDashboard({ silent: true });
        showToast(`Switched to sample profile: ${res.data.profile.display_name}`, 'info');
        return res.data;
      } catch (err) {
        setError(err.message);
        showToast(err.message, 'risk');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshDashboard, showToast]
  );

  const saveProfile = useCallback(
    async (payload) => {
      setMutating(true);
      setError(null);
      try {
        const res = await credpathApi.saveProfile(payload);
        if (res.meta) setMeta(res.meta);
        setDemoExited(false);
        await refreshDashboard({ silent: true });
        showToast('Credit profile saved and analysed.', 'good');
        return res.data;
      } catch (err) {
        if (err.status !== 400) {
          setError(err.message);
        }
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshDashboard, showToast]
  );

  const reanalyze = useCallback(async () => {
    setMutating(true);
    setError(null);
    try {
      const res = await credpathApi.runAnalysis();
      if (res.meta) setMeta(res.meta);
      await refreshDashboard({ silent: true });
      showToast('Analysis refreshed and snapshot recorded.', 'good');
      return res.data;
    } catch (err) {
      showToast(err.message, 'risk');
      throw err;
    } finally {
      setMutating(false);
    }
  }, [refreshDashboard, showToast]);

  const updateTask = useCallback(
    async (taskId, payload) => {
      setMutating(true);
      try {
        const res = await credpathApi.updateAction(taskId, payload);
        await refreshDashboard({ silent: true });
        const msg =
          payload.status === 'completed'
            ? 'Task marked completed. Progress updated.'
            : payload.status
              ? 'Task status updated.'
              : 'Note saved.';
        showToast(msg, 'good');
        return res.data;
      } catch (err) {
        showToast(err.message, 'risk');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshDashboard, showToast]
  );

  const exitDemo = useCallback(() => {
    // Non-destructive: returns UI to first-visit choice without deleting any SQLite rows.
    setDemoExited(true);
    showToast('Exited demo view. Saved data was not deleted.', 'info');
  }, [showToast]);

  return (
    <CredPathContext.Provider
      value={{
        health,
        dashboard,
        profile: dashboard?.profile || null,
        metrics: dashboard?.metrics || null,
        tasksSummary: dashboard?.tasks_summary || null,
        topRecommendations: dashboard?.top_recommendations || [],
        recentProgress: dashboard?.recent_progress || [],
        meta,
        isDemo: Boolean(dashboard?.profile?.is_demo),
        demoExited,
        hasProfile,
        loading,
        mutating,
        error,
        toast,
        dismissToast: () => setToast(null),
        checkHealth,
        refreshDashboard,
        loadDemo,
        exitDemo,
        saveProfile,
        reanalyze,
        updateTask,
        showToast,
      }}
    >
      {children}
    </CredPathContext.Provider>
  );
}

export function useCredPath() {
  const ctx = useContext(CredPathContext);
  if (!ctx) throw new Error('useCredPath must be used inside CredPathProvider.');
  return ctx;
}

