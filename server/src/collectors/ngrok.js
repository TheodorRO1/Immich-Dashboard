import { config } from '../config.js';
import { describeError, fetchWithTimeout } from '../lib/http.js';

function sameOrigin(a, b) {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

function tunnelSummary(tunnels) {
  return tunnels
    .filter((tunnel) => tunnel?.public_url && tunnel?.proto === 'https')
    .map((tunnel) => ({ publicUrl: tunnel.public_url, running: Boolean(tunnel.metrics) }));
}

export async function collectNgrok() {
  const timestamp = new Date().toISOString();
  const configuredUrl = config.ngrokPublicUrl || null;

  try {
    const response = await fetchWithTimeout(`${config.ngrokMetricsUrl}/api/tunnels`, {
      timeout: config.requestTimeoutMs,
    });
    if (!response.ok) throw new Error(`Metrics API returned ${response.status}`);
    const body = await response.json();
    const tunnels = Array.isArray(body?.tunnels) ? body.tunnels : [];
    const httpsTunnels = tunnelSummary(tunnels);
    const matching = configuredUrl
      ? httpsTunnels.filter((tunnel) => sameOrigin(tunnel.publicUrl, configuredUrl))
      : httpsTunnels;

    return {
      available: true,
      timestamp,
      status: matching.length > 0 ? 'connected' : 'disconnected',
      publicUrl: matching[0]?.publicUrl || configuredUrl,
      tunnelCount: httpsTunnels.length,
      reason: matching.length > 0 ? null : 'No active HTTPS tunnel for the configured URL',
      source: 'local metrics API',
    };
  } catch (metricsError) {
    // The metrics API is optional: fall back to a light reachability check.
    if (!configuredUrl) {
      return {
        available: false,
        timestamp,
        status: 'unknown',
        publicUrl: null,
        tunnelCount: 0,
        reason: `Metrics API unavailable: ${describeError(metricsError)}`,
        source: 'local metrics API',
      };
    }

    try {
      const response = await fetchWithTimeout(configuredUrl, {
        timeout: config.requestTimeoutMs,
        method: 'GET',
      });
      const reachable = response.status < 500;
      return {
        available: true,
        timestamp,
        status: reachable ? 'connected' : 'disconnected',
        publicUrl: configuredUrl,
        tunnelCount: null,
        reason: reachable ? null : `Public endpoint returned ${response.status}`,
        source: 'public URL check',
      };
    } catch (error) {
      return {
        available: true,
        timestamp,
        status: 'disconnected',
        publicUrl: configuredUrl,
        tunnelCount: 0,
        reason: `Tunnel unreachable: ${describeError(error)}`,
        source: 'public URL check',
      };
    }
  }
}
