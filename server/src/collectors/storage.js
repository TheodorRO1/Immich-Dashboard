import { statfsSync } from 'node:fs';
import si from 'systeminformation';
import { config } from '../config.js';

function normalize(mount, data) {
  const total = Number(data.total) || 0;
  const available = Number(data.available) || 0;
  const used = Number(data.used) || Math.max(0, total - available);
  return {
    available: true,
    timestamp: new Date().toISOString(),
    mount,
    device: data.device || null,
    filesystem: data.filesystem || null,
    total,
    used,
    free: available,
    percent: total > 0 ? Math.round((used / total) * 1000) / 10 : 0,
  };
}

export async function collectStorage(mount = config.immichMount) {
  try {
    const sizes = await si.fsSize();
    const list = Array.isArray(sizes) ? sizes : [sizes];
    const match =
      list.find((item) => item.mount === mount) ||
      list.find((item) => item.mount?.toLowerCase() === mount.toLowerCase());

    if (match) {
      return normalize(match.mount, {
        total: match.size,
        used: match.used,
        available: match.available,
        filesystem: match.type,
        device: match.fs,
      });
    }
  } catch {
    // Fall through to the Node.js statfs implementation.
  }

  try {
    const stats = statfsSync(mount);
    const total = stats.blocks * stats.bsize;
    const free = stats.bavail * stats.bsize;
    return normalize(mount, {
      total,
      used: total - free,
      available: free,
      filesystem: null,
      device: null,
    });
  } catch (error) {
    return {
      available: false,
      timestamp: new Date().toISOString(),
      mount,
      reason: error?.code === 'ENOENT' ? 'Mount point not found' : 'Unable to read filesystem statistics',
      total: null,
      used: null,
      free: null,
      percent: null,
      filesystem: null,
      device: null,
    };
  }
}
