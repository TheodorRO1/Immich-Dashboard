import os from 'node:os';
import si from 'systeminformation';

function round(value, digits = 1) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function networkInterfaces(stats) {
  const list = Array.isArray(stats) ? stats : [stats];
  return list.filter((iface) => {
    if (!iface || typeof iface.iface !== 'string') return false;
    if (/^lo|^veth|^br-|^docker|^virbr|^tailscale|^wireguard/i.test(iface.iface)) return false;
    return Number(iface.rx_bytes || 0) + Number(iface.tx_bytes || 0) > 0;
  });
}

export async function collectSystem() {
  const [load, memory, osInfo, cpu, network] = await Promise.all([
    si.currentLoad(),
    si.mem(),
    si.osInfo(),
    si.cpu(),
    si.networkStats().catch(() => []),
  ]);

  const interfaces = networkInterfaces(network);
  const rxBytes = interfaces.reduce((sum, item) => sum + Number(item.rx_bytes || 0), 0);
  const txBytes = interfaces.reduce((sum, item) => sum + Number(item.tx_bytes || 0), 0);
  const rxRate = interfaces.reduce((sum, item) => sum + Math.max(0, Number(item.rx_sec || 0)), 0);
  const txRate = interfaces.reduce((sum, item) => sum + Math.max(0, Number(item.tx_sec || 0)), 0);
  const cpuCount = Array.isArray(load.cpus) ? load.cpus.length : Number(os.cpus().length) || 1;
  const memoryTotal = Number(memory.total) || 1;
  const reportedAvailable = Number(memory.available);
  const memoryAvailable = Number.isFinite(reportedAvailable)
    ? Math.min(memoryTotal, Math.max(0, reportedAvailable))
    : Math.max(0, memoryTotal - (Number(memory.used) || 0));
  const memoryUsed = Math.max(0, memoryTotal - memoryAvailable);

  return {
    available: true,
    timestamp: new Date().toISOString(),
    cpu: {
      usage: round(Number(load.currentLoad) || 0),
      idle: round(Number(load.currentLoadIdle) || 0),
      threads: cpuCount,
      cores: Number(cpu.physicalCores) || Number(cpu.cores) || cpuCount,
      model: [cpu.manufacturer, cpu.brand].filter(Boolean).join(' ').trim() || 'Unknown CPU',
      speedGHz: round(Number(cpu.speed) || 0, 2),
      perCore: (Array.isArray(load.cpus) ? load.cpus : [])
        .slice(0, 64)
        .map((core) => round(Number(core.load) || 0)),
    },
    memory: {
      total: memoryTotal,
      used: memoryUsed,
      available: memoryAvailable,
      free: Number(memory.free) || 0,
      cached: Number(memory.buffcache) || 0,
      percent: round((memoryUsed / memoryTotal) * 100),
      swapTotal: Number(memory.swtotal) || 0,
      swapUsed: Number(memory.swused) || 0,
    },
    network: {
      rxBytes,
      txBytes,
      rxRate,
      txRate,
      interfaceCount: interfaces.length,
    },
    system: {
      hostname: os.hostname(),
      platform: os.platform(),
      os: [osInfo.distro, osInfo.release].filter(Boolean).join(' ').trim() || os.type(),
      kernel: osInfo.kernel || os.release(),
      arch: osInfo.arch || os.arch(),
      uptimeSeconds: Math.max(0, Math.floor(os.uptime())),
      processUptimeSeconds: Math.max(0, Math.floor(process.uptime())),
    },
  };
}
