import { config } from '../config.js';
import { describeError, fetchWithTimeout } from '../lib/http.js';

function versionString(body) {
  if (!body || typeof body !== 'object') return null;
  if (typeof body.version === 'string') return body.version;
  if (body.major !== undefined && body.minor !== undefined && body.patch !== undefined) {
    return `v${body.major}.${body.minor}.${body.patch}`;
  }
  return null;
}

export async function collectImmich() {
  const base = `http://${config.immichHost}:${config.immichPort}`;
  const timestamp = new Date().toISOString();

  try {
    const health = await fetchWithTimeout(`${base}/api/server/health`, {
      timeout: config.requestTimeoutMs,
    });
    const healthy = health.ok;

    let version = null;
    try {
      const versionResponse = await fetchWithTimeout(`${base}/api/server-info/version`, {
        timeout: config.requestTimeoutMs,
      });
      if (versionResponse.ok) version = versionString(await versionResponse.json());
    } catch {
      // Version is optional; availability is reported from the health endpoint.
    }

    return {
      available: true,
      timestamp,
      status: healthy ? 'healthy' : 'unhealthy',
      version,
      publicUrl: config.immichPublicUrl,
      reason: healthy ? null : `Health endpoint returned ${health.status}`,
    };
  } catch (error) {
    return {
      available: true,
      timestamp,
      status: 'unavailable',
      version: null,
      publicUrl: config.immichPublicUrl,
      reason: describeError(error),
    };
  }
}
