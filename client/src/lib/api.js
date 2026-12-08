const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export async function b5Fetch(input, options = {}) {
  const token = localStorage.getItem('token')
    || localStorage.getItem('admin_token')
    || sessionStorage.getItem('token')
    || sessionStorage.getItem('admin_token')
    || sessionStorage.getItem('b8-token')
    || sessionStorage.getItem('b8-teacher-token');
  const inputUrl = input instanceof Request ? input.url : input;
  const requestUrl = new URL(inputUrl, window.location.origin);
  const headers = new Headers(input instanceof Request ? input.headers : undefined);

  new Headers(options.headers).forEach((value, key) => headers.set(key, value));

  if (requestUrl.pathname.includes('/api/v1/b5/') && token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(input, { ...options, headers });
}

export async function apiFetch(path, options = {}) {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('admin_token') ||
    sessionStorage.getItem('token') ||
    sessionStorage.getItem('admin_token') ||
    sessionStorage.getItem('b8-token') ||
    sessionStorage.getItem('b8-teacher-token');

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Server mengirim respons yang tidak valid (HTTP ${response.status}).`);
  }

  if (response.status === 401 && !path.includes('/auth/login')) {
    // Sesi berakhir / token kadaluwarsa
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('b8-auth-v1');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('admin_token');
    sessionStorage.removeItem('admin_user');
    sessionStorage.removeItem('b8-token');
    sessionStorage.removeItem('b8-teacher-token');
    sessionStorage.removeItem('b8-auth-v1');
    if (window.location.pathname.startsWith('/admin')) {
      window.location.href = '/login';
    }
  }

  if (!response.ok || result.success === false) {
    const errorMsg = result.error
      ? `${result.message || 'Permintaan gagal'}: ${result.error}`
      : result.details
        ? `${result.message || 'Permintaan gagal'}: ${result.details}`
        : (result.message || `Permintaan gagal (HTTP ${response.status}).`);
    const error = new Error(errorMsg);
    error.status = response.status;
    error.code = result.code || null;
    error.conflict = result.conflict || null;
    error.errors = Array.isArray(result.errors) ? result.errors : [];
    error.data = result.data;
    throw error;
  }

  return result.data;
}
