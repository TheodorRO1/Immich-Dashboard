import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from '../config.js';
import { describeError } from '../lib/http.js';

const execFileAsync = promisify(execFile);

function friendlyName(key) {
  const names = {
    'immich-server': 'Immich Server',
    'immich-database': 'PostgreSQL',
    'immich-redis': 'Valkey',
    'immich-machine-learning': 'Immich Machine Learning',
    ngrok: 'ngrok',
    dashboard: 'Dashboard Backend',
  };
  return names[key] || key;
}

function normalizeStatus(container) {
  const state = String(container.State || '').toLowerCase();
  const status = String(container.Status || '');
  if (status.includes('(unhealthy)')) return 'unhealthy';
  if (state === 'running' && status.includes('(healthy)')) return 'healthy';
  if (state === 'running') return 'running';
  if (['exited', 'dead', 'stopped'].includes(state)) return 'stopped';
  return 'unknown';
}

function uptimeText(status) {
  const match = /^Up\s+(.+?)(?:\s+\(.*\))?$/.exec(String(status || ''));
  return match ? match[1] : null;
}

function parseContainers(stdout) {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/**
 * Runs only one fixed Docker command. Container names come from server-side
 * configuration and are validated at startup; HTTP requests cannot influence it.
 */
export async function collectDockerServices() {
  const timestamp = new Date().toISOString();
  const services = config.dockerServices.map((key) => ({
    id: key,
    name: friendlyName(key),
    status: 'unknown',
    detail: null,
    container: null,
  }));

  try {
    const { stdout } = await execFileAsync(
      'docker',
      ['ps', '-a', '--format', '{{json .}}'],
      { timeout: config.requestTimeoutMs, maxBuffer: 1024 * 1024 },
    );
    const containers = parseContainers(stdout);

    for (const service of services) {
      const candidates = [service.id];
      if (config.dockerContainerPrefix) candidates.push(`${config.dockerContainerPrefix}${service.id}`);
      const names = config.dockerContainerPrefix
        ? candidates
        : [service.id, `${service.id}-1`, `${service.id}_1`];

      const match = containers.find((container) => {
        const containerNames = String(container.Names || '')
          .split(',')
          .map((name) => name.replace(/^\//, '').trim());
        return containerNames.some((name) => names.includes(name));
      });

      if (!match) {
        service.status = 'stopped';
        service.detail = 'Container not found';
        continue;
      }

      service.status = normalizeStatus(match);
      service.container = String(match.Names || '').replace(/^\//, '').split(',')[0].trim() || null;
      service.detail = uptimeText(match.Status) || String(match.Status || '') || null;
    }

    return { available: true, timestamp, services };
  } catch (error) {
    const reason = error?.code === 'ENOENT' ? 'Docker CLI not available' : describeError(error);
    return {
      available: false,
      timestamp,
      reason,
      services: services.map((service) => ({ ...service, detail: 'Docker unavailable' })),
    };
  }
}
