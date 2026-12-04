// One place for every call to the PHP API.
// In dev, Vite's proxy forwards /api/... to XAMPP. credentials: 'include' keeps the login session.
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, params } = {}) {
  let url = '/api/' + path;
  if (params) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v != null) q.append(k, v);
    });
    const s = q.toString();
    if (s) url += (url.includes('?') ? '&' : '?') + s;
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is Apache running?');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }

  if (!res.ok) {
    // Session expired or logged out: tell App to show the login page.
    if (res.status === 401 && !path.startsWith('auth.php')) {
      window.dispatchEvent(new Event('unauthorized'));
    }
    throw new ApiError(res.status, data?.error || `Something went wrong (${res.status}).`);
  }
  return data;
}