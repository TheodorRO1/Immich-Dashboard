import type { ServiceStatus } from '../types';

export function formatBytes(bytes: number | null | undefined, decimals = 1): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : decimals)} ${units[unit]}`;
}

export function formatRate(bytesPerSecond: number | null | undefined): string {
  if (bytesPerSecond === null || bytesPerSecond === undefined || !Number.isFinite(bytesPerSecond)) return '—';
  return `${formatBytes(Math.max(0, bytesPerSecond))}/s`;
}

export function formatUptime(seconds: number | null | undefined): string {
  if (!seconds || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const delta = Math.max(0, Date.now() - new Date(iso).getTime());
  if (delta < 5000) return 'just now';
  if (delta < 60_000) return `${Math.floor(delta / 1000)}s ago`;
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)}m ago`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)}h ago`;
  return `${Math.floor(delta / 86_400_000)}d ago`;
}

export function statusTone(
  status: ServiceStatus | 'connected' | 'disconnected' | 'online' | 'offline' | 'healthy' | 'unavailable',
) {
  if (['running', 'healthy', 'connected', 'online'].includes(status)) return 'good' as const;
  if (['unhealthy', 'offline'].includes(status)) return 'bad' as const;
  if (status === 'stopped' || status === 'disconnected') return 'warn' as const;
  return 'neutral' as const;
}

export function statusLabel(status: ServiceStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function percentLabel(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${Math.round(value)}%`;
}
