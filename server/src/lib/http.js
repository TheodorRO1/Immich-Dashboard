/** Small fetch wrapper with a hard timeout. Used only for fixed, configured URLs. */
export async function fetchWithTimeout(url, { timeout = 2500, method = 'GET', headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      method,
      headers,
      signal: controller.signal,
      redirect: 'manual',
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export function describeError(error) {
  if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') return 'Request timed out';
  if (error?.code === 'ECONNREFUSED') return 'Connection refused';
  if (error?.code === 'ENOTFOUND' || error?.code === 'EAI_AGAIN') return 'Host not found';
  return error?.message ? String(error.message).slice(0, 160) : 'Unknown error';
}
