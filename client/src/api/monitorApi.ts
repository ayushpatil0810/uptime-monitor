import { axiosClient, type ApiSuccess } from './axiosClient';

export interface MonitorInput {
  name: string;
  url: string;
  intervalMinutes: 1 | 5 | 10 | 30;
  isActive?: boolean;
}

export interface Monitor extends Required<MonitorInput> {
  id: string;
  lastStatus: 'up' | 'down' | 'pending';
  lastCheckedAt: string | null;
  uptimePercentage24h: number | null;
  avgResponseTimeMs24h: number | null;
  createdAt: string;
  updatedAt: string;
  activity?: MonitorActivity;
}

export interface ActivityBucket {
  index: number;
  checks: number;
  failures: number;
  avgSuccessfulResponseMs: number | null;
  sample: Pick<CheckResult, 'checkedAt' | 'statusCode' | 'errorMessage'>;
}

export interface MonitorActivity {
  startAt: string;
  bucketMinutes: number;
  buckets: ActivityBucket[];
}

export interface CheckResult {
  id: string;
  monitor: string;
  status: 'up' | 'down';
  statusCode: number | null;
  responseTimeMs: number;
  errorMessage: string | null;
  checkedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface CheckHistory {
  items: CheckResult[];
  pagination: Pagination;
}

interface CheckNowResult {
  checkResult: CheckResult;
  monitor: Monitor;
}

export async function getMonitors(): Promise<Monitor[]> {
  const { data } = await axiosClient.get<ApiSuccess<{ monitors: Monitor[] }>>('/monitors');
  return data.data.monitors;
}

export async function getMonitorById(id: string): Promise<Monitor> {
  const { data } = await axiosClient.get<ApiSuccess<{ monitor: Monitor }>>(`/monitors/${id}`);
  return data.data.monitor;
}

export async function createMonitor(input: MonitorInput): Promise<Monitor> {
  const { data } = await axiosClient.post<ApiSuccess<{ monitor: Monitor }>>('/monitors', input);
  return data.data.monitor;
}

export async function updateMonitor(id: string, input: Partial<MonitorInput>): Promise<Monitor> {
  const { data } = await axiosClient.patch<ApiSuccess<{ monitor: Monitor }>>(`/monitors/${id}`, input);
  return data.data.monitor;
}

export async function deleteMonitor(id: string): Promise<string> {
  const { data } = await axiosClient.delete<ApiSuccess<{ deletedId: string }>>(`/monitors/${id}`);
  return data.data.deletedId;
}

export async function getMonitorChecks(
  id: string,
  options: Partial<Pick<Pagination, 'page' | 'limit'>> = {}
): Promise<CheckHistory> {
  const { data } = await axiosClient.get<ApiSuccess<CheckHistory>>(`/monitors/${id}/checks`, {
    params: options,
  });
  return data.data;
}

export async function checkMonitorNow(id: string): Promise<CheckNowResult> {
  const { data } = await axiosClient.post<ApiSuccess<CheckNowResult>>(`/monitors/${id}/check-now`);
  return data.data;
}
