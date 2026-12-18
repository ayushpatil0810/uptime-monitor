import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/axiosClient';
import * as monitorApi from '../api/monitorApi';

const PAGE_SIZE = 20;

export function useMonitorDetail(id: string) {
  const [monitor, setMonitor] = useState<monitorApi.Monitor | null>(null);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof monitorApi.getMonitorChecks>>>({
    items: [],
    pagination: { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [checkingNow, setCheckingNow] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [historyError, setHistoryError] = useState<{ message: string; page: number } | null>(null);
  const requestId = useRef(0);

  const refetch = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const [item, checks] = await Promise.all([
        monitorApi.getMonitorById(id),
        monitorApi.getMonitorChecks(id, { page: 1, limit: PAGE_SIZE }),
      ]);
      if (request === requestId.current) {
        setMonitor(item);
        setHistory(checks);
        setHistoryError(null);
      }
    } catch (failure) {
      if (request === requestId.current) {
        setError(failure instanceof ApiError ? failure : new ApiError('Unable to load monitor'));
      }
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void refetch();
    return () => { requestId.current += 1; };
  }, [refetch]);

  async function setPage(page: number) {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      setHistory(await monitorApi.getMonitorChecks(id, { page, limit: PAGE_SIZE }));
    } catch (failure) {
      setHistoryError({
        message: failure instanceof ApiError ? failure.message : 'Unable to load check history',
        page,
      });
    } finally {
      setLoadingHistory(false);
    }
  }

  async function triggerCheckNow() {
    setCheckingNow(true);
    try {
      const result = await monitorApi.checkMonitorNow(id);
      setMonitor(result.monitor);
      await setPage(1);
    } finally {
      setCheckingNow(false);
    }
  }

  async function updateMonitor(input: monitorApi.MonitorInput) {
    setMonitor(await monitorApi.updateMonitor(id, input));
  }

  async function deleteMonitor() {
    await monitorApi.deleteMonitor(id);
  }

  return {
    monitor,
    checks: history.items,
    pagination: history.pagination,
    loading,
    loadingHistory,
    checkingNow,
    error,
    historyError,
    refetch,
    setPage,
    triggerCheckNow,
    updateMonitor,
    deleteMonitor,
  };
}
