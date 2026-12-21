export type ServiceStatus = 'running' | 'healthy' | 'stopped' | 'unhealthy' | 'unknown';

export interface CpuInfo {
  usage: number;
  idle: number;
  threads: number;
  cores: number;
  model: string;
  speedGHz: number;
  perCore: number[];
}

export interface MemoryInfo {
  total: number;
  used: number;
  available: number;
  free: number;
  cached: number;
  percent: number;
  swapTotal: number;
  swapUsed: number;
}

export interface NetworkInfo {
  rxBytes: number;
  txBytes: number;
  rxRate: number;
  txRate: number;
  interfaceCount: number;
}

export interface StorageInfo {
  available: boolean;
  timestamp: string;
  mount: string;
  device: string | null;
  filesystem: string | null;
  total: number | null;
  used: number | null;
  free: number | null;
  percent: number | null;
  reason?: string | null;
}

export interface ServiceSummary {
  id: string;
  name: string;
  status: ServiceStatus;
}

export interface ServiceDetail extends ServiceSummary {
  kind: 'docker' | 'backend' | 'tunnel';
  detail: string;
  container: string | null;
  lastUpdate: string;
}

export interface ImmichInfo {
  available: boolean;
  timestamp: string;
  status: 'healthy' | 'unhealthy' | 'unavailable';
  version: string | null;
  publicUrl: string | null;
  reason: string | null;
}

export interface SystemInfo {
  available: boolean;
  timestamp: string;
  cpu: CpuInfo;
  memory: MemoryInfo;
  network: NetworkInfo;
  system: {
    hostname: string;
    platform: string;
    os: string;
    kernel: string;
    arch: string;
    uptimeSeconds: number;
    processUptimeSeconds: number;
  };
  node?: string;
  dashboardUptimeSeconds?: number;
}

export interface MetaInfo {
  name: string;
  version: string;
  node: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface Snapshot {
  timestamp: string;
  server: {
    status: 'online' | 'offline';
    hostname: string;
    uptimeSeconds: number;
    os: string;
  };
  cpu: CpuInfo;
  memory: MemoryInfo;
  storage: StorageInfo;
  network: NetworkInfo;
  services: {
    running: number;
    total: number;
    items: ServiceSummary[];
  };
  immich: {
    available: boolean;
    status: ImmichInfo['status'];
    version: string | null;
    publicUrl: string | null;
  };
  ngrok: { status: 'connected' | 'disconnected' | 'unknown'; publicUrl: string | null };
  system: SystemInfo;
  servicesDetail: {
    timestamp: string;
    available: boolean;
    reason: string | null;
    services: ServiceDetail[];
  };
  immichDetail: ImmichInfo;
  meta: MetaInfo;
}

export interface SessionResponse {
  authenticated: boolean;
  expiresAt: number | null;
}
