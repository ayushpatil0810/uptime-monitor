import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/axiosClient';
import * as monitorApi from '../api/monitorApi';

export function useMonitors() {
  const [monitors, setMonitors] = useState<monitorApi.Monitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const refetch = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const items = await monitorApi.getMonitors();
      if (id === requestId.current) setMonitors(items);
    } catch (failure) {
      if (id === requestId.current) {
        setError(failure instanceof ApiError ? failure.message : 'Unable to load monitors');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
    return () => { requestId.current += 1; };
  }, [refetch]);

  async function createMonitor(input: monitorApi.MonitorInput) {
    const monitor = await monitorApi.createMonitor(input);
    setMonitors((current) => [monitor, ...current]);
  }

  async function updateMonitor(id: string, input: Partial<monitorApi.MonitorInput>) {
    const monitor = await monitorApi.updateMonitor(id, input);
    setMonitors((current) => current.map((item) => item.id === id ? monitor : item));
  }

  async function deleteMonitor(id: string) {
    await monitorApi.deleteMonitor(id);
    setMonitors((current) => current.filter((item) => item.id !== id));
  }

  return { monitors, loading, error, refetch, createMonitor, updateMonitor, deleteMonitor };
}
